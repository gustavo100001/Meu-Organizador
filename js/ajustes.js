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
          <div class="m">Salva uma cópia de segurança (.json) de projetos e finanças</div>
        </div>
        <button type="button" class="btn s" data-a="export">Baixar</button>
      </div>

      <div class="row" style="border:0;padding-bottom:0">
        <div class="grow">
          <div class="t">Restaurar backup</div>
          <div class="m">Importa um arquivo .json gerado anteriormente</div>
        </div>
        <button type="button" class="btn s" data-a="import">Restaurar</button>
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
