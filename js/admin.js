"use strict";
window.V = window.V || {};

const AdminPanel = {
  aba: 'aparelhos',
  deviceChatId: '',
  avisoDeviceId: '',
  dados: null,
  erroLogin: '',
  carregando: false,
  timerPoll: null,

  getToken() {
    try { return sessionStorage.getItem('meu_org_admin_token') || ''; } catch (e) { return ''; }
  },

  setToken(t) {
    try {
      if (t) sessionStorage.setItem('meu_org_admin_token', t);
      else sessionStorage.removeItem('meu_org_admin_token');
    } catch (e) {}
  },

  fmtDataHora(ms) {
    if (!ms) return '-';
    const d = new Date(ms);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) + ' ' +
      d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  },

  async api(rota, metodo = 'GET', body = null) {
    const opt = {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + this.getToken()
      }
    };
    if (body) opt.body = JSON.stringify(body);
    const res = await fetch('/api/' + rota, opt);
    const data = await res.json();
    if (res.status === 401) {
      this.setToken('');
      this.dados = null;
      render();
      throw new Error('Sessão expirada. Entre novamente.');
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.erro || 'Erro na operação.');
    }
    return data;
  },

  async carregarDashboard(silencioso = false) {
    if (!this.getToken() || this.carregando) return;
    this.carregando = true;
    try {
      const novo = await this.api('admin/dashboard');
      const mudou = JSON.stringify(novo) !== JSON.stringify(this.dados);
      this.dados = novo;
      if (!this.deviceChatId && this.dados.devices.length) {
        const comNaoLida = this.dados.devices.find(d => d.nao_lidas > 0);
        this.deviceChatId = (comNaoLida || this.dados.devices[0]).id;
      }
      if ((!silencioso || mudou) && location.hash.slice(2) === 'admin') {
        const ativo = document.activeElement;
        const digitando = ativo && (ativo.tagName === 'TEXTAREA' || ativo.tagName === 'INPUT');
        if (!silencioso || !digitando) render();
      }
    } catch (e) {
      if (!silencioso) {
        this.erroLogin = e.message;
        if (location.hash.slice(2) === 'admin') render();
      }
    } finally {
      this.carregando = false;
    }
  },

  iniciarAutoAtualizacao() {
    if (this.timerPoll) clearInterval(this.timerPoll);
    this.timerPoll = setInterval(() => {
      if (location.hash.slice(2) !== 'admin' || !this.getToken()) {
        clearInterval(this.timerPoll);
        this.timerPoll = null;
        return;
      }
      if (document.visibilityState === 'visible') {
        this.carregarDashboard(true);
      }
    }, 5000);
  },

  async sair() {
    try { await this.api('admin/logout', 'POST'); } catch (e) {}
    this.setToken('');
    this.dados = null;
    render();
  }
};

function ligarEventosAdmin() {
  const fLogin = $('#f-admin-login');
  if (fLogin) {
    fLogin.onsubmit = async e => {
      e.preventDefault();
      const fd_ = new FormData(fLogin);
      const btn = fLogin.querySelector('button');
      btn.disabled = true;
      AdminPanel.erroLogin = '';
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            usuario: fd_.get('usuario'),
            senha: fd_.get('senha'),
            pin: fd_.get('pin'),
            device_id: Rede.getDeviceId()
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          AdminPanel.erroLogin = data.erro || 'Acesso negado.';
          render();
          return;
        }
        AdminPanel.setToken(data.token);
        await AdminPanel.carregarDashboard(false);
      } catch (err) {
        AdminPanel.erroLogin = 'Erro de conexão com o servidor.';
        render();
      } finally {
        btn.disabled = false;
      }
    };
    return;
  }

  AdminPanel.iniciarAutoAtualizacao();

  if (!AdminPanel.dados && !AdminPanel.carregando) {
    AdminPanel.carregarDashboard(false);
  }

  const fResp = $('#f-admin-resp');
  if (fResp) {
    fResp.onsubmit = async e => {
      e.preventDefault();
      const texto = fResp.querySelector('textarea').value.trim();
      if (!texto || !AdminPanel.deviceChatId) return;
      const btn = fResp.querySelector('button');
      btn.disabled = true;
      try {
        await AdminPanel.api('admin/responder', 'POST', {
          device_id: AdminPanel.deviceChatId,
          texto
        });
        fResp.querySelector('textarea').value = '';
        await AdminPanel.carregarDashboard(false);
      } catch (err) {
        aviso(err.message);
      } finally {
        btn.disabled = false;
      }
    };
  }

  const fAviso = $('#f-admin-aviso');
  if (fAviso) {
    fAviso.onsubmit = async e => {
      e.preventDefault();
      const fd_ = new FormData(fAviso);
      const deviceId = String(fd_.get('device_id') || '');
      const btn = fAviso.querySelector('button');
      btn.disabled = true;
      try {
        await AdminPanel.api('admin/aviso', 'POST', {
          device_id: deviceId,
          titulo: fd_.get('titulo'),
          mensagem: fd_.get('mensagem')
        });
        AdminPanel.avisoDeviceId = '';
        fAviso.reset();
        await AdminPanel.carregarDashboard(false);
        aviso(deviceId
          ? 'Aviso individual publicado! Ele aparecerá uma única vez para o aparelho selecionado.'
          : 'Aviso geral publicado! Ele aparecerá uma única vez para cada usuário ao abrir o sistema.');
      } catch (err) {
        aviso(err.message);
      } finally {
        btn.disabled = false;
      }
    };
  }
}

V.admin = function () {
  /* --- TELA DE LOGIN SEGURO --- */
  if (!AdminPanel.getToken()) {
    return `<div class="c" style="max-width:420px;margin:20px auto">
      <div class="t" style="font-size:18px;margin-bottom:4px">Acesso Restrito · Administrador</div>
      <p class="m" style="margin-bottom:14px">Autenticação em três fatores protegida pelo servidor.</p>
      ${AdminPanel.erroLogin ? `<div style="background:var(--erbg);color:var(--er);padding:10px;border-radius:8px;font-size:13px;margin-bottom:12px">${esc(AdminPanel.erroLogin)}</div>` : ''}
      <form id="f-admin-login">
        <label>Usuário *</label>
        <input name="usuario" required autocomplete="username">
        <label>Senha *</label>
        <input type="password" name="senha" required autocomplete="current-password">
        <label>PIN de segurança (6 dígitos) *</label>
        <input type="password" name="pin" required inputmode="numeric" maxlength="12" placeholder="••••••">
        <div class="acts" style="margin-top:16px">
          <a href="#/projetos" class="btn">Voltar</a>
          <button class="btn p">Entrar no Painel</button>
        </div>
      </form>
    </div>`;
  }

  const d = AdminPanel.dados;
  if (!d) {
    return `<div class="c"><p class="m">Carregando dados do painel administrador...</p></div>`;
  }

  const onlineAgora = d.devices.filter(x => x.online).length;
  const totalNaoLidas = d.devices.reduce((acc, x) => acc + (x.nao_lidas || 0), 0);
  const falhasRecentes = d.logs.filter(x => x.sucesso === 0).length;
  const meuId = Rede.getDeviceId();
  const temTravaAtiva = d.devices.some(x => x.admin_autorizado === 1);

  const kpis = `<div class="g4">
    ${kpi('Online agora', `<span style="color:var(--ok)">${onlineAgora}</span>`)}
    ${kpi('Aparelhos conectados', d.devices.length)}
    ${kpi('Mensagens não lidas', `<span style="color:${totalNaoLidas ? 'var(--wa)' : 'inherit'}">${totalNaoLidas}</span>`)}
    ${kpi('Tentativas negadas', `<span style="color:${falhasRecentes ? 'var(--er)' : 'inherit'}">${falhasRecentes}</span>`)}
  </div>`;

  const navAbas = `<div class="top" style="margin-top:14px">
    <div class="chips">
      <button class="chip ${AdminPanel.aba === 'aparelhos' ? 'on' : ''}" data-a="admAba" data-v="aparelhos">Aparelhos (${d.devices.length})</button>
      <button class="chip ${AdminPanel.aba === 'mensagens' ? 'on' : ''}" data-a="admAba" data-v="mensagens">Suporte ${totalNaoLidas ? `(${totalNaoLidas})` : ''}</button>
      <button class="chip ${AdminPanel.aba === 'avisos' ? 'on' : ''}" data-a="admAba" data-v="avisos">Aviso Único</button>
      <button class="chip ${AdminPanel.aba === 'seguranca' ? 'on' : ''}" data-a="admAba" data-v="seguranca">Segurança (${d.logs.length})</button>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn s" data-a="admAtualizar">Atualizar</button>
      <button class="btn s d" data-a="admSair">Encerrar sessão</button>
    </div>
  </div>`;

  let conteudo = '';

  /* --- ABA 1: APARELHOS CONECTADOS E TRAVA DE SEGURANÇA --- */
  if (AdminPanel.aba === 'aparelhos') {
    conteudo = `<div class="c" style="margin-bottom:12px">
      <div class="t">Trava por Aparelho Autorizado: ${temTravaAtiva ? '<span style="color:var(--ok)">ATIVADA</span>' : '<span style="color:var(--wa)">DESATIVADA</span>'}</div>
      <div class="m">Quando ativada em pelo menos um aparelho seu (PC ou celular), nenhum outro dispositivo consegue entrar no painel admin mesmo que acerte usuário, senha e PIN.</div>
    </div>
    <div class="c">
      ${d.devices.length ? d.devices.map(dev => {
        const ehEste = dev.id === meuId;
        return `<div class="row">
          <div class="grow">
            <div class="t">
              <span class="dot-status ${dev.online ? 'on' : ''}"></span>
              ${esc(dev.nome)} ${ehEste ? '<span class="tag ok">Este aparelho</span>' : ''}
              ${dev.admin_autorizado ? '<span class="tag media">Admin autorizado</span>' : ''}
            </div>
            <div class="m">${esc(dev.plataforma || 'Navegador')} · Entrou em ${AdminPanel.fmtDataHora(dev.criado_em)} · Visto: ${dev.online ? '<b>Online agora</b>' : AdminPanel.fmtDataHora(dev.ultimo_acesso)}</div>
          </div>
          <button class="btn s" data-a="admAvisoDev" data-id="${esc(dev.id)}">Aviso</button>
          <button class="btn s" data-a="admChatDev" data-id="${esc(dev.id)}">Mensagem</button>
          <button class="btn s ${dev.admin_autorizado ? 'd' : ''}" data-a="admLockDev" data-id="${esc(dev.id)}" data-v="${dev.admin_autorizado ? '0' : '1'}">
            ${dev.admin_autorizado ? 'Remover trava' : 'Autorizar Admin'}
          </button>
        </div>`;
      }).join('') : '<p class="m">Nenhum aparelho registrado ainda.</p>'}
    </div>`;
  }

  /* --- ABA 2: MENSAGENS DE SUPORTE E FEEDBACK --- */
  if (AdminPanel.aba === 'mensagens') {
    const devSel = d.devices.find(x => x.id === AdminPanel.deviceChatId);
    const msgsDev = d.mensagens.filter(m => m.device_id === AdminPanel.deviceChatId);

    conteudo = `<div class="ws">
      <div class="ws-nav">
        ${d.devices.map(dev => `<button class="ws-btn ${dev.id === AdminPanel.deviceChatId ? 'on' : ''}" data-a="admChatDev" data-id="${esc(dev.id)}">
          <span>${esc(dev.nome)}</span>
          <span>${dev.nao_lidas ? `<b>${dev.nao_lidas}</b>` : ''}</span>
        </button>`).join('')}
      </div>
      <div class="c">
        ${devSel ? `
          <div class="t" style="margin-bottom:10px">Conversa com ${esc(devSel.nome)} <span class="m">(${esc(devSel.plataforma || '')})</span></div>
          <div class="chat-box" id="admin-chat-box">
            ${msgsDev.length ? msgsDev.map(m => `<div class="chat-msg ${m.remetente === 'admin' ? 'me' : 'sup'}">
              <div class="chat-bubble">
                <div class="chat-author">${m.remetente === 'admin' ? 'Você (Admin)' : esc(devSel.nome)}</div>
                <div style="white-space:pre-line">${esc(m.texto)}</div>
                <div class="chat-time">${AdminPanel.fmtDataHora(m.criado_em)}</div>
              </div>
            </div>`).join('') : '<p class="m">Nenhuma mensagem trocada com este usuário.</p>'}
          </div>
          <form id="f-admin-resp" style="margin-top:12px">
            <textarea rows="2" required maxlength="1500" placeholder="Responder para ${esc(devSel.nome)}..."></textarea>
            <div class="acts" style="margin-top:8px"><button class="btn p">Enviar resposta</button></div>
          </form>
        ` : '<p class="m">Selecione um usuário ao lado para visualizar ou enviar mensagens.</p>'}
      </div>
    </div>`;
  }

  /* --- ABA 3: BLOCO DE MENSAGEM DE VISUALIZAÇÃO ÚNICA (GERAL OU INDIVIDUAL) --- */
  if (AdminPanel.aba === 'avisos') {
    const optsDestinos = d.devices.map(dev =>
      `<option value="${esc(dev.id)}" ${AdminPanel.avisoDeviceId === dev.id ? 'selected' : ''}>${esc(dev.nome)} (${esc(dev.plataforma || 'Navegador')})</option>`
    ).join('');

    conteudo = `<div class="c" style="margin-bottom:14px">
      <div class="t" style="margin-bottom:8px">Novo comunicado de visualização única</div>
      <p class="m" style="margin-bottom:10px">Aparece automaticamente na tela ao abrir o sistema e some definitivamente após clicar em "Entendi".</p>
      <form id="f-admin-aviso">
        <label>Destinatário *</label>
        <select name="device_id">
          <option value="">Todos os aparelhos</option>
          ${optsDestinos}
        </select>
        <label>Título *</label>
        <input name="titulo" required maxlength="100" placeholder="Ex.: Boas-vindas, Feliz Natal, Recado rápido...">
        <label>Mensagem *</label>
        <textarea name="mensagem" rows="3" required maxlength="1000" placeholder="Escreva o comunicado..."></textarea>
        <div class="acts" style="margin-top:10px"><button class="btn p">Publicar aviso único</button></div>
      </form>
    </div>
    <h2>Histórico de comunicados</h2>
    <div class="c">
      ${d.avisos.length ? d.avisos.map(av => {
        const tagDestino = av.device_id
          ? `<span class="tag media">Individual: ${esc(av.destino_nome || 'Aparelho')}</span>`
          : `<span class="tag mut">Todos os aparelhos</span>`;
        return `<div class="row">
          <div class="grow">
            <div class="t">${esc(av.titulo)} <span class="tag ${av.ativo ? 'ok' : 'mut'}">${av.ativo ? 'Ativo' : 'Encerrado'}</span> ${tagDestino}</div>
            <div class="m">${esc(av.mensagem)}</div>
            <div class="m" style="margin-top:4px">Criado em ${AdminPanel.fmtDataHora(av.criado_em)} · Visualizado por <b>${av.total_vistos}</b> aparelho(s)</div>
          </div>
          <button class="btn s" data-a="admToggleAviso" data-id="${esc(av.id)}" data-v="${av.ativo ? '0' : '1'}">${av.ativo ? 'Encerrar' : 'Reativar'}</button>
        </div>`;
      }).join('') : '<p class="m">Nenhum comunicado criado ainda.</p>'}
    </div>`;
  }

  /* --- ABA 4: AUDITORIA DE SEGURANÇA --- */
  if (AdminPanel.aba === 'seguranca') {
    conteudo = `<div class="c">
      <div class="t" style="margin-bottom:10px">Últimos registros de acesso ao painel</div>
      ${d.logs.map(l => `<div class="row">
        <div class="grow">
          <div class="t"><span class="tag ${l.sucesso ? 'ok' : 'late'}">${l.sucesso ? 'Autorizado' : 'Bloqueado'}</span> ${esc(l.motivo)}</div>
          <div class="m">Usuário digitado: <b>${esc(l.usuario_tentado || '-')}</b> · IP: ${esc(l.ip)} · ${AdminPanel.fmtDataHora(l.criado_em)}</div>
        </div>
      </div>`).join('')}
    </div>`;
  }

  return kpis + navAbas + conteudo;
};
