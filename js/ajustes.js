"use strict";
window.V = window.V || {};

/* ==========================================================================
   TELA: AJUSTES (MODO DE EXIBIÇÃO, COR, MODO DESKTOP, AVISOS, BACKUP E SAIR)
   ========================================================================== */
V.config = function () {
  const temaAtual = document.documentElement.dataset.theme || 'dark';
  const dark = temaAtual === 'dark';
  const desktopAtivo = modoDesktopAtivo();
  let corAtual = 'azul';
  try { corAtual = localStorage.getItem('cor_tema') || 'azul'; } catch (e) {}

  const sup = 'Notification' in window;
  const perm = sup ? Notification.permission : 'denied';
  const ativo = notifLigada();
  const descNotif = !sup
    ? 'Seu navegador não oferece avisos neste aparelho.'
    : perm === 'denied'
      ? 'Os avisos estão bloqueados nas configurações do navegador.'
      : ativo
        ? 'Ativados para tarefas e contas que vencem em até 3 dias.'
        : 'Desativados. Ligue quando quiser receber avisos no aparelho.';

  return `<div class="c">
    <div class="row" style="flex-wrap:wrap">
      <div class="grow">
        <div class="t">Modo de exibição</div>
        <div class="m">Tema ${TEMAS[temaAtual].nome.toLowerCase()} ativado</div>
      </div>
      <div class="chips">
        ${Object.entries(TEMAS).map(([k, v]) =>
          `<button class="chip ${temaAtual === k ? 'on' : ''}" data-a="tema" data-v="${k}">${ico(v.ico, 15)} ${v.nome}</button>`
        ).join('')}
      </div>
    </div>
    <div class="row" style="flex-wrap:wrap">
      <div class="grow">
        <div class="t">Cor do sistema</div>
        <div class="m">Escolha a cor de destaque dos botões e detalhes</div>
      </div>
      <div class="swatches">
        ${Object.entries(CORES).map(([k, v]) => {
          const hex = v[dark ? 'd' : 'l'][0];
          return `<button class="swatch ${corAtual === k ? 'on' : ''}" style="background:${hex}" data-a="cor" data-v="${k}" title="${v.nome}" aria-label="${v.nome}">${corAtual === k ? ico('check', 14) : ''}</button>`;
        }).join('')}
      </div>
    </div>
    <div class="row">
      <div class="grow">
        <div class="t">Modo desktop</div>
        <div class="m">${desktopAtivo ? 'Ativado. Mantém o menu lateral e o visual padrão de computador mesmo ao reduzir a janela.' : 'Desativado. Adapta automaticamente para o layout de celular em janelas estreitas.'}</div>
      </div>
      <label class="sw" title="Ativar ou desativar modo desktop"><input type="checkbox" data-a="toggleDesktop" ${desktopAtivo ? 'checked' : ''}><span></span></label>
    </div>
    <div class="row">
      <div class="grow"><div class="t">Avisos no aparelho</div><div class="m">${descNotif}</div></div>
      ${sup && perm !== 'denied' ? `<label class="sw" title="Ligar ou desligar avisos"><input type="checkbox" data-a="toggleNotif" ${ativo ? 'checked' : ''}><span></span></label>` : ''}
    </div>
    <div class="row">
      <div class="grow"><div class="t">Cópia de segurança</div><div class="m">Salve ou restaure seus dados em arquivo.</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn s" data-a="export">${ico('download', 16)} Baixar</button>
        <button class="btn s" data-a="import">${ico('upload', 16)} Restaurar</button>
      </div>
    </div>
    <div class="row">
      <div class="grow"><div class="t">Sair do organizador</div><div class="m">Fecha a tela atual mantendo tudo salvo no aparelho.</div></div>
      <button class="btn s d" data-a="sair">${ico('logout', 16)} Sair</button>
    </div>
    <div class="c">
      <div class="row" style="border:0;padding:0">
        <div class="grow">
          <div class="t">Aplicativo (PWA)</div>
          <div class="m">${appJaInstalado() ? 'Aplicativo instalado neste aparelho.' : 'Instale na tela inicial para abrir em tela cheia e usar offline.'}</div>
        </div>
        <button type="button" class="btn ${appJaInstalado() ? 's' : 'p s'}" data-a="instalarApp" ${appJaInstalado() ? 'disabled' : ''}>
          ${appJaInstalado() ? 'Instalado ✓' : 'Baixar aplicativo'}
        </button>
      </div>
    </div>
    <div class="c">
      <div class="row" style="border:0;padding:0">
        <div class="grow">
          <div class="t">Identificação do Aparelho</div>
          <div class="m">Nome exibido: <b>${esc(Rede.getNome() || 'Não definido')}</b></div>
        </div>
        <button type="button" class="btn s" data-a="editarNomeUsuario">Editar nome</button>
      </div>
    </div>
  </div>`;
};