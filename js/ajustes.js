"use strict";
window.V = window.V || {};

V.config = function () {
  let temaAtual = 'azul';
  let corAtual = 'azul';
  try {
    temaAtual = localStorage.getItem('tema') || 'azul';
    corAtual = localStorage.getItem('cor_tema') || 'azul';
  } catch (e) {}

  if (corAtual === 'verde') corAtual = 'esmeralda';
  if (corAtual === 'laranja') corAtual = 'ambar';

  const isDesktop = typeof modoDesktopAtivo === 'function'
    ? modoDesktopAtivo()
    : (() => { try { return localStorage.getItem('modo_desktop') === '1'; } catch (e) { return false; } })();

  const isNotif = typeof notifLigada === 'function'
    ? notifLigada()
    : (() => { try { return localStorage.getItem('notif_on') === '1'; } catch (e) { return false; } })();

  const instalado = typeof appJaInstalado === 'function' ? appJaInstalado() : false;
  const nomeUsuario = typeof Rede !== 'undefined' ? (Rede.getNome() || 'Não definido') : 'Não definido';
  const plataforma = typeof Rede !== 'undefined' ? Rede.detectarPlataforma() : '';
  const naoLidas = typeof Rede !== 'undefined' ? Number(Rede.naoLidas || 0) : 0;
  const qtdAnexos = (S.anexos_meta || []).length;

  return `
    <!-- 1. CONTA E PERFIL -->
    <div class="cfg-sec">Conta e Perfil</div>
    <div class="c">
      <div class="row" style="border:0;padding:0">
        <div class="grow">
          <div class="t">Nome do Usuário ${plataforma ? `<span class="tag mut">${esc(plataforma)}</span>` : ''}</div>
          <div class="m">Exibido como <b>${esc(nomeUsuario)}</b></div>
        </div>
        <button type="button" class="btn s" data-a="editarNomeUsuario">Editar nome</button>
      </div>
    </div>

    <!-- 2. APARÊNCIA -->
    <div class="cfg-sec">Aparência</div>
    <div class="c">
      <div class="row" style="padding-top:0;flex-wrap:wrap;gap:10px">
        <div class="grow">
          <div class="t">Tema</div>
          <div class="m">Escolha o estilo de fundo da interface</div>
        </div>
        <div class="chips">
          ${Object.entries(TEMAS).map(([k, v]) => `
            <button type="button" class="chip ${temaAtual === k ? 'on' : ''}" data-a="tema" data-v="${k}">${v.nome}</button>
          `).join('')}
        </div>
      </div>

      <div class="row" style="flex-wrap:wrap;gap:10px">
        <div class="grow">
          <div class="t">Cor de destaque</div>
          <div class="m">Cor principal de botões, abas e seleções</div>
        </div>
        <div class="swatches" role="radiogroup" aria-label="Cor de destaque">
          ${Object.entries(CORES).map(([k, v]) => {
            const hex = temaAtual === 'dark' ? v.d[0] : v.l[0];
            return `<button type="button" class="swatch ${corAtual === k ? 'on' : ''}" data-a="cor" data-v="${k}" title="${v.nome}" aria-label="${v.nome}" style="background:${hex}">${corAtual === k ? ico('check', 14) : ''}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="row" style="border:0;padding-bottom:0">
        <div class="grow">
          <div class="t">Layout de computador</div>
          <div class="m">Mantém menu lateral fixo e visualização expandida</div>
        </div>
        <label class="cfg-sw" aria-label="Alternar layout de computador">
          <input type="checkbox" data-a="toggleDesktop" ${isDesktop ? 'checked' : ''}>
          <span></span>
        </label>
      </div>
    </div>

    <!-- 3. NOTIFICAÇÕES -->
    <div class="cfg-sec">Notificações</div>
    <div class="c">
      <div class="row" style="border:0;padding:0">
        <div class="grow">
          <div class="t">Alertas de prazos e contas</div>
          <div class="m">Notifica sobre tarefas atrasadas, vencimentos do dia e parcelas</div>
        </div>
        <label class="cfg-sw" aria-label="Alternar notificações">
          <input type="checkbox" data-a="toggleNotif" ${isNotif ? 'checked' : ''}>
          <span></span>
        </label>
      </div>
    </div>

    <!-- 4. APLICATIVO E DADOS -->
    <div class="cfg-sec">Aplicativo e Dados</div>
    <div class="c">
      <div class="row" style="padding-top:0">
        <div class="grow">
          <div class="t">Aplicativo (PWA)</div>
          <div class="m">${instalado ? 'Instalado neste aparelho.' : 'Instale na tela inicial para acesso rápido e uso offline.'}</div>
        </div>
        <button type="button" class="btn ${instalado ? 's' : 'p s'}" data-a="instalarApp" ${instalado ? 'disabled' : ''}>
          ${instalado ? 'Instalado ✓' : 'Baixar aplicativo'}
        </button>
      </div>

      <div class="row">
        <div class="grow">
          <div class="t">Exportar backup</div>
          <div class="m">Salva uma cópia (.json)${qtdAnexos ? ` · ${qtdAnexos} documento(s) salvo(s)` : ' de projetos e finanças'}</div>
        </div>
        <button type="button" class="btn s" data-a="exportarBackup">Baixar</button>
      </div>

      <div class="row" style="border:0;padding-bottom:0">
        <div class="grow">
          <div class="t">Restaurar backup</div>
          <div class="m">Importa um arquivo .json (com ou sem documentos anexados)</div>
        </div>
        <button type="button" class="btn s" data-a="importarBackup">Restaurar</button>
      </div>
    </div>

    <!-- 5. AJUDA E SUPORTE -->
    <div class="cfg-sec">Ajuda e Suporte</div>
    <div class="c">
      <div class="row" style="border:0;padding:0">
        <div class="grow">
          <div class="t">Dúvidas e Suporte ${naoLidas > 0 ? `<span class="tag late">${naoLidas} nova(s)</span>` : ''}</div>
          <div class="m">Envie dúvidas, sugestões ou fale diretamente com o suporte</div>
        </div>
        <a href="#/mensagens" class="btn ${naoLidas > 0 ? 'p s' : 's'}">Abrir suporte</a>
      </div>
    </div>

    <!-- 6. SESSÃO -->
    <div class="cfg-sec">Sessão</div>
    <div class="c">
      <div class="row" style="border:0;padding:0">
        <div class="grow">
          <div class="t">Bloquear tela</div>
          <div class="m">Oculta seus projetos e finanças até você entrar novamente</div>
        </div>
        <button type="button" class="btn d s" data-a="sair">Sair</button>
      </div>
    </div>
  `;
};

/* ==========================================================================
   BACKUP COM OPÇÃO DE INCLUIR DOCUMENTOS ANEXADOS
   ========================================================================== */
async function executarExportacaoBackup(incluirDocumentos) {
  const payload = {
    versao: 2,
    exportado_em: new Date().toISOString(),
    com_documentos: Boolean(incluirDocumentos),
    projetos: S.projetos,
    tarefas: S.tarefas,
    receitas: S.receitas,
    despesas: S.despesas,
    contas: S.contas,
    compras: S.compras
  };

  let docsExportados = 0;

  if (incluirDocumentos) {
    const registros = await IDB.obterTodosArquivos();
    const mapa = new Map(registros.map(r => [r.id, r.blob]));
    const metasOut = [];
    const arqsOut = [];

    for (const meta of (S.anexos_meta || [])) {
      const blob = mapa.get(meta.id);
      if (!blob) continue;
      const base64 = await blobParaBase64(blob);
      metasOut.push(meta);
      arqsOut.push({ id: meta.id, tipo: meta.tipo, base64 });
      docsExportados++;
    }

    payload.anexos_meta = metasOut;
    payload.anexos_arquivos = arqsOut;
  }

  const sufixo = incluirDocumentos ? '-completo' : '';
  const nomeArq = `meu-organizador-backup-${hoje()}${sufixo}.json`;
  const blobJson = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  const url = URL.createObjectURL(blobJson);

  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArq;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  fechar();
  aviso(
    incluirDocumentos
      ? `Backup completo gerado com <b>${docsExportados} documento(s)</b> (${formatarBytes(blobJson.size)}).`
      : `Backup leve gerado com seus dados (${formatarBytes(blobJson.size)}).`
  );
}

function abrirModalExportarBackup() {
  const metas = S.anexos_meta || [];
  if (!metas.length) {
    executarExportacaoBackup(false).catch(() => aviso('Não foi possível gerar o backup agora.'));
    return;
  }

  const bytesOrig = metas.reduce((acc, m) => acc + (Number(m.tamanho) || 0), 0);
  const bytesEstJson = Math.round(bytesOrig * 1.34); // Aumento típico do Base64 no .json
  const avisoGrande = bytesOrig > 30 * 1024 * 1024
    ? `<div class="backup-warn">O arquivo ficará grande no celular; se preferir rapidez, use <b>Só dados</b>.</div>`
    : '';

  const box = $('#box');
  box.classList.remove('box-wide');
  box.innerHTML = `
    <h2 style="margin-top:0">Exportar backup</h2>
    <p style="margin:6px 0 12px">Quer incluir os documentos anexados nas tarefas junto com o backup?</p>
    <div class="backup-info">
      <div><b>${metas.length} documento(s)</b> salvo(s) (${formatarBytes(bytesOrig)})</div>
      <div class="m">Tamanho estimado com documentos: ~${formatarBytes(bytesEstJson)}</div>
    </div>
    ${avisoGrande}
    <div class="acts" style="flex-wrap:wrap">
      <button type="button" class="btn" id="btn-exp-cancel">Cancelar</button>
      <button type="button" class="btn" id="btn-exp-leve">Só dados</button>
      <button type="button" class="btn p" id="btn-exp-completo">Com documentos</button>
    </div>
  `;
  $('#modal').classList.add('on');

  const travar = msg => {
    box.querySelectorAll('button').forEach(b => { b.disabled = true; });
    const info = box.querySelector('.backup-info');
    if (info) info.innerHTML = `<div class="t">${msg}</div>`;
  };

  $('#btn-exp-cancel').onclick = fechar;
  $('#btn-exp-leve').onclick = () => {
    travar('Gerando backup leve...');
    executarExportacaoBackup(false).catch(() => aviso('Não foi possível gerar o backup.'));
  };
  $('#btn-exp-completo').onclick = () => {
    travar('Empacotando documentos no backup...');
    executarExportacaoBackup(true).catch(() => aviso('Não foi possível gerar o backup completo (verifique a memória disponível).'));
  };
}

let inputBackupEl = null;
function escolherArquivoBackup() {
  if (!inputBackupEl) {
    inputBackupEl = document.createElement('input');
    inputBackupEl.type = 'file';
    inputBackupEl.accept = '.json,application/json';
    inputBackupEl.hidden = true;
    document.body.appendChild(inputBackupEl);

    inputBackupEl.addEventListener('change', async () => {
      const file = inputBackupEl.files && inputBackupEl.files[0];
      inputBackupEl.value = '';
      if (!file) return;

      let dados;
      try {
        dados = JSON.parse(await file.text());
      } catch (err) {
        return aviso('O arquivo selecionado não é um backup JSON válido.');
      }

      const chavesValidas = ['projetos', 'tarefas', 'receitas', 'despesas', 'contas', 'compras'];
      if (!dados || typeof dados !== 'object' || !chavesValidas.some(k => Array.isArray(dados[k]))) {
        return aviso('Este arquivo não parece ser um backup gerado pelo Meu Organizador.');
      }

      const temDocs = Array.isArray(dados.anexos_meta) && Array.isArray(dados.anexos_arquivos);
      const qtdDocsAtuais = (S.anexos_meta || []).length;
      const detalheDocs = temDocs
        ? `Este arquivo inclui <b>${dados.anexos_meta.length} documento(s)</b>. Os dados e documentos atuais serão substituídos pelos do arquivo.`
        : qtdDocsAtuais > 0
          ? `Este arquivo contém <b>apenas dados</b> (sem documentos). Os <b>${qtdDocsAtuais} documento(s)</b> já salvos neste aparelho serão mantidos.`
          : `Os dados atuais serão substituídos pelos do arquivo de backup.`;

      const box = $('#box');
      box.classList.remove('box-wide');
      box.innerHTML = `
        <h2 style="margin-top:0">Restaurar backup</h2>
        <p>${detalheDocs}</p>
        <div class="acts">
          <button type="button" class="btn" id="btn-imp-cancel">Cancelar</button>
          <button type="button" class="btn p" id="btn-imp-ok">Sim, restaurar</button>
        </div>
      `;
      $('#modal').classList.add('on');

      $('#btn-imp-cancel').onclick = fechar;
      $('#btn-imp-ok').onclick = async () => {
        box.querySelectorAll('button').forEach(b => { b.disabled = true; });
        box.querySelector('p').innerHTML = 'Restaurando backup, aguarde...';
        try {
          const res = await IDB.restaurarTudo(dados);
          await IDB.carregarTudo();
          fechar();
          render();
          aviso(
            res.comDocumentos
              ? `Backup restaurado com sucesso (${res.anexosRestaurados} documento(s) recuperado(s)).`
              : `Dados restaurados com sucesso${qtdDocsAtuais > 0 ? ' (seus documentos locais foram mantidos).' : '.'}`
          );
        } catch (err) {
          fechar();
          aviso('Não foi possível restaurar o backup. Verifique o espaço disponível no aparelho.');
        }
      };
    });
  }

  inputBackupEl.value = '';
  inputBackupEl.click();
}

if (!window._backupEvtLigado) {
  window._backupEvtLigado = true;
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-a]');
    if (!btn) return;
    if (btn.dataset.a === 'exportarBackup') {
      e.preventDefault();
      abrirModalExportarBackup();
    } else if (btn.dataset.a === 'importarBackup') {
      e.preventDefault();
      escolherArquivoBackup();
    }
  });
}
