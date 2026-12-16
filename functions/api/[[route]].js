const JANELA_ONLINE_MS = 2 * 60 * 1000;       // 2 minutos para considerar Online
const SESSAO_ADMIN_MS = 30 * 60 * 1000;       // 30 minutos de sessão inativa
const BLOQUEIO_LOGIN_MS = 15 * 60 * 1000;     // 15 minutos de bloqueio após 5 erros
const MAX_TENTATIVAS = 5;

let schemaAtualizado = false;

async function garantirColunas(env) {
  if (schemaAtualizado) return;
  try {
    await env.DB.prepare('ALTER TABLE avisos_unicos ADD COLUMN device_id TEXT DEFAULT NULL').run();
  } catch (e) {
    // Coluna já existe
  }
  schemaAtualizado = true;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function sha256Hex(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(texto ?? '')));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function compararSeguro(a, b) {
  const ha = await sha256Hex(a);
  const hb = await sha256Hex(b);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) {
    diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  }
  return diff === 0;
}

function gerarId() {
  return crypto.randomUUID();
}

function obterIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'desconhecido';
}

async function verificarSessaoAdmin(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;

  const hash = await sha256Hex(token);
  const agora = Date.now();
  const sessao = await env.DB.prepare(
    'SELECT token_hash, device_id, expira_em FROM sessoes_admin WHERE token_hash = ?'
  ).bind(hash).first();

  if (!sessao || sessao.expira_em < agora) {
    if (sessao) {
      await env.DB.prepare('DELETE FROM sessoes_admin WHERE token_hash = ?').bind(hash).run();
    }
    return null;
  }

  await env.DB.prepare('UPDATE sessoes_admin SET expira_em = ? WHERE token_hash = ?')
    .bind(agora + SESSAO_ADMIN_MS, hash)
    .run();

  return sessao;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) {
    return json({ ok: false, erro: 'Banco D1 não vinculado ao projeto.' }, 500);
  }

  await garantirColunas(env);

  const url = new URL(request.url);
  const rota = url.pathname.replace(/^\/api\/?/, '');
  const metodo = request.method.toUpperCase();
  const agora = Date.now();
  const ip = obterIp(request);

  try {
    /* ======================================================================
       1. SINCRONIZAÇÃO DO APARELHO (REGISTRO, ONLINE, AVISO ÚNICO E NÃO LIDAS)
       ====================================================================== */
    if (rota === 'device/sync' && metodo === 'POST') {
      const body = await request.json();
      const deviceId = String(body.device_id || '').trim().slice(0, 80);
      const nome = String(body.nome || '').trim().slice(0, 60);
      const plataforma = String(body.plataforma || '').trim().slice(0, 80);

      if (!deviceId || !nome) {
        return json({ ok: false, erro: 'Dados do aparelho incompletos.' }, 400);
      }

      const existente = await env.DB.prepare('SELECT id, nome FROM devices WHERE id = ?')
        .bind(deviceId)
        .first();

      if (existente) {
        await env.DB.prepare(
          'UPDATE devices SET nome = ?, plataforma = ?, ultimo_acesso = ? WHERE id = ?'
        ).bind(nome, plataforma, agora, deviceId).run();
      } else {
        await env.DB.prepare(
          'INSERT INTO devices (id, nome, plataforma, criado_em, ultimo_acesso, admin_autorizado) VALUES (?, ?, ?, ?, ?, 0)'
        ).bind(deviceId, nome, plataforma, agora, agora).run();
      }

      const naoLidasRow = await env.DB.prepare(
        "SELECT COUNT(*) as total FROM mensagens WHERE device_id = ? AND remetente = 'admin' AND lida = 0"
      ).bind(deviceId).first();

      const avisoUnico = await env.DB.prepare(
        `SELECT a.id, a.titulo, a.mensagem, a.device_id, a.criado_em
         FROM avisos_unicos a
         WHERE a.ativo = 1
           AND (a.device_id IS NULL OR a.device_id = '' OR a.device_id = ?)
           AND NOT EXISTS (
             SELECT 1 FROM avisos_vistos v
             WHERE v.aviso_id = a.id AND v.device_id = ?
           )
         ORDER BY a.criado_em DESC
         LIMIT 1`
      ).bind(deviceId, deviceId).first();

      return json({
        ok: true,
        nao_lidas: naoLidasRow ? naoLidasRow.total : 0,
        aviso_unico: avisoUnico || null
      });
    }

    /* ======================================================================
       2. ATUALIZAR NOME DO USUÁRIO EM AJUSTES
       ====================================================================== */
    if (rota === 'device/nome' && metodo === 'POST') {
      const body = await request.json();
      const deviceId = String(body.device_id || '').trim().slice(0, 80);
      const nome = String(body.nome || '').trim().slice(0, 60);
      const plataforma = String(body.plataforma || '').trim().slice(0, 80);

      if (!deviceId || !nome) {
        return json({ ok: false, erro: 'Informe um nome válido.' }, 400);
      }

      await env.DB.prepare(
        `INSERT INTO devices (id, nome, plataforma, criado_em, ultimo_acesso, admin_autorizado)
         VALUES (?, ?, ?, ?, ?, 0)
         ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, ultimo_acesso = excluded.ultimo_acesso`
      ).bind(deviceId, nome, plataforma, agora, agora).run();

      return json({ ok: true });
    }

    /* ======================================================================
       3. MARCAR AVISO DE VISUALIZAÇÃO ÚNICA COMO VISTO
       ====================================================================== */
    if (rota === 'aviso/visto' && metodo === 'POST') {
      const body = await request.json();
      const avisoId = String(body.aviso_id || '').trim();
      const deviceId = String(body.device_id || '').trim();
      if (!avisoId || !deviceId) return json({ ok: false }, 400);

      await env.DB.prepare(
        'INSERT OR IGNORE INTO avisos_vistos (aviso_id, device_id, visto_em) VALUES (?, ?, ?)'
      ).bind(avisoId, deviceId, agora).run();

      return json({ ok: true });
    }

    /* ======================================================================
       4. MENSAGENS DO USUÁRIO (LISTAR CONVERSA E ENVIAR FEEDBACK/SUPORTE)
       ====================================================================== */
    if (rota === 'mensagens' && metodo === 'GET') {
      const deviceId = String(url.searchParams.get('device_id') || '').trim();
      if (!deviceId) return json({ ok: false, erro: 'Aparelho não identificado.' }, 400);

      await env.DB.prepare(
        "UPDATE mensagens SET lida = 1 WHERE device_id = ? AND remetente = 'admin' AND lida = 0"
      ).bind(deviceId).run();

      const { results } = await env.DB.prepare(
        'SELECT id, remetente, texto, criado_em FROM mensagens WHERE device_id = ? ORDER BY criado_em ASC LIMIT 200'
      ).bind(deviceId).all();

      return json({ ok: true, mensagens: results || [] });
    }

    if (rota === 'mensagens' && metodo === 'POST') {
      const body = await request.json();
      const deviceId = String(body.device_id || '').trim().slice(0, 80);
      const nome = String(body.nome || 'Usuário').trim().slice(0, 60);
      const texto = String(body.texto || '').trim().slice(0, 1500);

      if (!deviceId || !texto) {
        return json({ ok: false, erro: 'Escreva uma mensagem antes de enviar.' }, 400);
      }

      await env.DB.prepare(
        `INSERT INTO devices (id, nome, plataforma, criado_em, ultimo_acesso, admin_autorizado)
         VALUES (?, ?, '', ?, ?, 0)
         ON CONFLICT(id) DO UPDATE SET ultimo_acesso = excluded.ultimo_acesso`
      ).bind(deviceId, nome, agora, agora).run();

      const id = gerarId();
      await env.DB.prepare(
        "INSERT INTO mensagens (id, device_id, remetente, texto, criado_em, lida) VALUES (?, ?, 'user', ?, ?, 0)"
      ).bind(id, deviceId, texto, agora).run();

      return json({ ok: true, id });
    }

    /* ======================================================================
       5. LOGIN DO ADMINISTRADOR (3 FATORES + BLOQUEIO FORÇA BRUTA + TRAVA)
       ====================================================================== */
    if (rota === 'admin/login' && metodo === 'POST') {
      const body = await request.json();
      const usuario = String(body.usuario || '').trim();
      const senha = String(body.senha || '');
      const pin = String(body.pin || '').trim();
      const deviceId = String(body.device_id || '').trim().slice(0, 80);

      if (!env.ADMIN_USER || !env.ADMIN_PASS || !env.ADMIN_PIN) {
        return json({ ok: false, erro: 'Credenciais de administrador não configuradas no painel da Cloudflare.' }, 500);
      }

      const limiteTempo = agora - BLOQUEIO_LOGIN_MS;
      const falhas = await env.DB.prepare(
        'SELECT COUNT(*) as total FROM tentativas_login WHERE sucesso = 0 AND criado_em > ? AND (ip = ? OR (device_id != "" AND device_id = ?))'
      ).bind(limiteTempo, ip, deviceId).first();

      if (falhas && falhas.total >= MAX_TENTATIVAS) {
        return json({ ok: false, erro: 'Muitas tentativas incorretas. Acesso bloqueado temporariamente por 15 minutos.' }, 429);
      }

      const userOk = await compararSeguro(usuario, env.ADMIN_USER);
      const passOk = await compararSeguro(senha, env.ADMIN_PASS);
      const pinOk = await compararSeguro(pin, env.ADMIN_PIN);

      if (!userOk || !passOk || !pinOk) {
        await env.DB.prepare(
          'INSERT INTO tentativas_login (ip, device_id, usuario_tentado, sucesso, motivo, criado_em) VALUES (?, ?, ?, 0, ?, ?)'
        ).bind(ip, deviceId, usuario.slice(0, 40), 'Credenciais ou PIN inválidos', agora).run();

        const restantes = Math.max(0, MAX_TENTATIVAS - ((falhas ? falhas.total : 0) + 1));
        return json({ ok: false, erro: `Usuário, senha ou PIN incorretos. (${restantes} tentativa(s) restante(s))` }, 401);
      }

      const travados = await env.DB.prepare(
        'SELECT COUNT(*) as total FROM devices WHERE admin_autorizado = 1'
      ).first();

      if (travados && travados.total > 0) {
        const devAuth = await env.DB.prepare(
          'SELECT admin_autorizado FROM devices WHERE id = ?'
        ).bind(deviceId).first();

        if (!devAuth || devAuth.admin_autorizado !== 1) {
          await env.DB.prepare(
            'INSERT INTO tentativas_login (ip, device_id, usuario_tentado, sucesso, motivo, criado_em) VALUES (?, ?, ?, 0, ?, ?)'
          ).bind(ip, deviceId, usuario.slice(0, 40), 'Aparelho não autorizado pela trava', agora).run();

          return json({ ok: false, erro: 'Este aparelho não está na lista de dispositivos autorizados pelo administrador.' }, 403);
        }
      }

      await env.DB.prepare('DELETE FROM sessoes_admin WHERE expira_em < ?').bind(agora).run();
      const tokenBruto = gerarId() + '-' + gerarId();
      const tokenHash = await sha256Hex(tokenBruto);

      await env.DB.prepare(
        'INSERT INTO sessoes_admin (token_hash, device_id, ip, criado_em, expira_em) VALUES (?, ?, ?, ?, ?)'
      ).bind(tokenHash, deviceId, ip, agora, agora + SESSAO_ADMIN_MS).run();

      await env.DB.prepare(
        'INSERT INTO tentativas_login (ip, device_id, usuario_tentado, sucesso, motivo, criado_em) VALUES (?, ?, ?, 1, ?, ?)'
      ).bind(ip, deviceId, usuario.slice(0, 40), 'Login autorizado', agora).run();

      return json({ ok: true, token: tokenBruto });
    }

    if (rota === 'admin/logout' && metodo === 'POST') {
      const auth = request.headers.get('Authorization') || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      if (token) {
        const hash = await sha256Hex(token);
        await env.DB.prepare('DELETE FROM sessoes_admin WHERE token_hash = ?').bind(hash).run();
      }
      return json({ ok: true });
    }

    /* ======================================================================
       6. ROTAS PROTEGIDAS DO PAINEL ADMINISTRADOR
       ====================================================================== */
    if (rota.startsWith('admin/')) {
      const sessao = await verificarSessaoAdmin(request, env);
      if (!sessao) {
        return json({ ok: false, erro: 'Sessão expirada ou não autorizada.' }, 401);
      }

      if (rota === 'admin/dashboard' && metodo === 'GET') {
        const { results: devices } = await env.DB.prepare(
          `SELECT d.*,
            (SELECT COUNT(*) FROM mensagens m WHERE m.device_id = d.id AND m.remetente = 'user' AND m.lida = 0) as nao_lidas
           FROM devices d
           ORDER BY d.ultimo_acesso DESC`
        ).all();

        const listaDevices = (devices || []).map(d => ({
          ...d,
          online: (agora - d.ultimo_acesso) <= JANELA_ONLINE_MS
        }));

        const { results: msgs } = await env.DB.prepare(
          `SELECT m.*, d.nome as device_nome
           FROM mensagens m
           LEFT JOIN devices d ON d.id = m.device_id
           ORDER BY m.criado_em ASC
           LIMIT 500`
        ).all();

        const { results: avisos } = await env.DB.prepare(
          `SELECT a.*,
            d.nome as destino_nome,
            d.plataforma as destino_plataforma,
            (SELECT COUNT(*) FROM avisos_vistos v WHERE v.aviso_id = a.id) as total_vistos
           FROM avisos_unicos a
           LEFT JOIN devices d ON d.id = a.device_id
           ORDER BY a.criado_em DESC
           LIMIT 40`
        ).all();

        const { results: logs } = await env.DB.prepare(
          'SELECT * FROM tentativas_login ORDER BY criado_em DESC LIMIT 25'
        ).all();

        return json({
          ok: true,
          devices: listaDevices,
          mensagens: msgs || [],
          avisos: avisos || [],
          logs: logs || []
        });
      }

      if (rota === 'admin/mensagens/lida' && metodo === 'POST') {
        const body = await request.json();
        const deviceId = String(body.device_id || '').trim();
        if (deviceId) {
          await env.DB.prepare(
            "UPDATE mensagens SET lida = 1 WHERE device_id = ? AND remetente = 'user' AND lida = 0"
          ).bind(deviceId).run();
        }
        return json({ ok: true });
      }

      if (rota === 'admin/responder' && metodo === 'POST') {
        const body = await request.json();
        const deviceId = String(body.device_id || '').trim();
        const texto = String(body.texto || '').trim().slice(0, 1500);
        if (!deviceId || !texto) {
          return json({ ok: false, erro: 'Destinatário e texto são obrigatórios.' }, 400);
        }

        await env.DB.prepare(
          "UPDATE mensagens SET lida = 1 WHERE device_id = ? AND remetente = 'user' AND lida = 0"
        ).bind(deviceId).run();

        await env.DB.prepare(
          "INSERT INTO mensagens (id, device_id, remetente, texto, criado_em, lida) VALUES (?, ?, 'admin', ?, ?, 0)"
        ).bind(gerarId(), deviceId, texto, agora).run();

        return json({ ok: true });
      }

      if (rota === 'admin/aviso' && metodo === 'POST') {
        const body = await request.json();
        const titulo = String(body.titulo || '').trim().slice(0, 100);
        const mensagem = String(body.mensagem || '').trim().slice(0, 1000);
        const deviceId = String(body.device_id || '').trim().slice(0, 80);

        if (!titulo || !mensagem) {
          return json({ ok: false, erro: 'Preencha o título e a mensagem do aviso.' }, 400);
        }

        await env.DB.prepare(
          'INSERT INTO avisos_unicos (id, titulo, mensagem, device_id, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)'
        ).bind(gerarId(), titulo, mensagem, deviceId || null, agora).run();

        return json({ ok: true });
      }

      if (rota === 'admin/aviso/status' && metodo === 'POST') {
        const body = await request.json();
        const id = String(body.id || '').trim();
        const ativo = body.ativo ? 1 : 0;
        await env.DB.prepare('UPDATE avisos_unicos SET ativo = ? WHERE id = ?').bind(ativo, id).run();
        return json({ ok: true });
      }

      if (rota === 'admin/device/lock' && metodo === 'POST') {
        const body = await request.json();
        const deviceId = String(body.device_id || '').trim();
        const autorizado = body.autorizado ? 1 : 0;
        await env.DB.prepare('UPDATE devices SET admin_autorizado = ? WHERE id = ?')
          .bind(autorizado, deviceId)
          .run();
        return json({ ok: true });
      }
    }

    return json({ ok: false, erro: 'Rota não encontrada.' }, 404);
  } catch (err) {
    return json({ ok: false, erro: 'Erro interno no servidor.' }, 500);
  }
}
