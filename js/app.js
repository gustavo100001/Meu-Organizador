"use strict";

/* ==========================================================================
   1. CONFIGURAÇÃO DO MENU DE NAVEGAÇÃO E TÍTULOS
   ========================================================================== */
var NAV = [
  ['ambiente', 'Ambiente'],
  ['financas', 'Finanças'],
  ['config', 'Ajustes']
];

var TITULOS = {
  projetos: 'Meus Projetos',
  ambiente: 'Ambiente',
  financas: 'Finanças',
  mensagens: 'Dúvidas e Suporte',
  avisos: 'Avisos e Notificações',
  config: 'Ajustes',
  admin: 'Painel Administrador'
};

let eventoInstalacaoPwa = null;
const appJaInstalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  eventoInstalacaoPwa = e;
  if (location.hash.slice(2) === 'config' && typeof render === 'function') render();
});

window.addEventListener('appinstalled', () => {
  eventoInstalacaoPwa = null;
  if (location.hash.slice(2) === 'config' && typeof render === 'function') render();
});

/* ==========================================================================
   2. INTEGRAÇÃO DAS MENSAGENS DO SUPORTE NOS LEMBRETES E TELA DE AVISOS
   ========================================================================== */
if (typeof lembretes === 'function' && !lembretes._comSuporte) {
  const _lembretesBase = lembretes;
  window.lembretes = function () {
    const lista = _lembretesBase() || [];
    const naoLidas = typeof Rede !== 'undefined' ? Number(Rede.naoLidas || 0) : 0;
    if (naoLidas > 0) {
      lista.unshift({
        id: 'suporte-nao-lidas',
        grupo: 'suporte',
        tipo: 'suporte',
        tipoLbl: 'Suporte',
        titulo: naoLidas === 1
          ? '1 nova mensagem do suporte'
          : `${naoLidas} novas mensagens do suporte`,
        sub: 'Clique em Abrir para ler e responder no chat de suporte.',
        data: hoje(),
        d: 0
      });
    }
    return lista;
  };
  window.lembretes._comSuporte = true;
}

V.avisos = function () {
  const L = lembretes();
  if (!L.length) {
    return vazio('Nenhum aviso pendente. Suas tarefas, contas e parcelas estão em dia!', 'bell');
  }

  const suporte = L.filter(x => x.grupo === 'suporte');
  const atrasados = L.filter(x => x.grupo === 'atrasados');
  const deHoje = L.filter(x => x.grupo === 'hoje');
  const porPrioridade = L.filter(x => x.grupo === 'prioridade');
  const proximos = L.filter(x => x.grupo === 'proximos');

  const renderCard = item => {
    const mesItem = (item.data || '').slice(0, 7);
    const acaoPrincipal = item.tipo === 'suporte'
      ? ''
      : item.tipo === 'tarefa'
        ? `<button class="btn s" data-a="tog" data-id="${item.id}">Concluir</button>`
        : item.tipo === 'conta'
          ? `<button class="btn s" data-a="pagar" data-id="${item.id}">Pagar</button>`
          : `<button class="btn s" data-a="pagarp" data-id="${item.id}" data-x="${item.parcelaN}">Pagar</button>`;

    const priSelectHtml = item.tipo === 'tarefa'
      ? `<span class="pri-badge ${item.pri}" title="Alterar prioridade"><i></i><select data-a="priTarefa" data-id="${item.id}" aria-label="Alterar prioridade">${PRI.map(([k, l]) => `<option value="${k}" ${item.pri === k ? 'selected' : ''}>Prioridade ${l}</option>`).join('')}</select></span>`
      : '';

    const cardPriCls = item.tipo === 'tarefa' ? `pri-${item.pri}` : '';
    const tagsHtml = item.tipo === 'suporte'
      ? `<span class="tag late">Nova</span>
         <span class="tag mut">Suporte</span>`
      : item.grupo === 'prioridade'
        ? `${priSelectHtml}
           <span class="tag mut">Tarefa</span>
           <span>Criada ${tempoDecorrido(item.criadoMs)}</span>`
        : `<span class="tag ${cls(item.d)}">${quando(item.d)}</span>
           ${priSelectHtml}
           <span class="tag mut">${esc(item.tipoLbl)}</span>
           <span>Data: ${fd(item.data)}</span>`;

    return `<div class="dcard ${cardPriCls}">
      <div class="dcard-top">
        <div class="dcard-meta">${tagsHtml}</div>
        <div class="dcard-acts">
          ${acaoPrincipal}
          <button class="btn s p" data-a="irAviso" data-tipo="${item.tipo}" data-proj="${esc(item.projId || '')}" data-ft="${esc(item.ft || '')}" data-mes="${esc(mesItem)}">Abrir →</button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-top:6px">
        <div>
          <div class="dcard-title" style="margin-bottom:2px">${esc(item.titulo)}</div>
          <div class="m">${esc(item.sub)}</div>
        </div>
        ${item.valor ? `<b style="font-size:16px">${item.valor}</b>` : ''}
      </div>
    </div>`;
  };

  const blocoGrupo = (titulo, lista) => lista.length
    ? `<h2>${titulo} (${lista.length})</h2>${lista.map(renderCard).join('')}`
    : '';

  return blocoGrupo('Mensagens do suporte', suporte) +
    blocoGrupo('Atrasados', atrasados) +
    blocoGrupo('Vencem hoje', deHoje) +
    blocoGrupo('Tarefas de alta prioridade', porPrioridade) +
    blocoGrupo('Próximos 3 dias', proximos);
};

/* ==========================================================================
   3. RENDERIZAÇÃO PRINCIPAL E CONTROLE DE ROTAS
   ========================================================================== */
function render() {
  try {
    const saiu = sessionStorage.getItem('saiu') === '1';
    $('#exit-screen').classList.toggle('on', saiu);
    $('#app').style.display = saiu ? 'none' : '';
    $('#bottom').style.display = saiu ? 'none' : '';
    if (saiu) return;

    const raw = location.hash.slice(2) || 'projetos';
    const rota = V[raw] ? raw : 'projetos';
    const isAmb = rota === 'ambiente';
    const naoLidas = typeof Rede !== 'undefined' ? Rede.naoLidas : 0;

    const nav = NAV.map(([k, l]) => {
      const ativo = k === rota || (k === 'config' && rota === 'mensagens');
      const badge = (k === 'config' && naoLidas > 0) ? `<span class="nav-badge">${naoLidas}</span>` : '';
      return `<a class="nv ${ativo ? 'on' : ''}" href="#/${k}">${ico(k, 18)}<span>${l}</span>${badge}</a>`;
    }).join('');

    $('#side').innerHTML = `<a class="logo" href="#/projetos" title="Ver Meus Projetos">Meu Organizador</a>` + nav;
    $('#bottom').innerHTML = nav;

    $('#main-top').style.display = isAmb ? 'none' : 'flex';
    $('#ttl').textContent = TITULOS[rota] || 'Meus Projetos';
    $('#view').innerHTML = V[rota]();

    if (isAmb) {
      const p = obterProjetoAmbiente();
      if (p) {
        renderAmbienteLista(p.id);
        ligarEventosAmbiente(p.id);
      }
    } else if (rota === 'mensagens' && typeof ligarEventosMensagens === 'function') {
      ligarEventosMensagens();
    } else if (rota === 'admin' && typeof ligarEventosAdmin === 'function') {
      ligarEventosAdmin();
      const admBox = $('#admin-chat-box');
      if (admBox) admBox.scrollTop = admBox.scrollHeight;
    }

    const n = lembretes().length;
    $('#cnt').hidden = !n;
    $('#cnt').textContent = n;
  } catch (err) {
    $('#view').innerHTML = `<div class="c"><h2>Ocorreu um erro ao exibir a tela</h2><p class="m">${esc(err.message)}</p></div>`;
  }
}

/* ==========================================================================
   4. AÇÕES DOS BOTÕES (DICIONÁRIO GLOBAL DE COMANDOS)
   ========================================================================== */
const A = {
  novo: d => { fechar(); ent(d.t); },
  edit: d => { fechar(); ent(d.t, d.id); },
  del: d => { fechar(); apagar(d.t, d.id); },
  fechar: fechar,
  sim: async () => { const f = pend; pend = null; fechar(); if (f) await f(); },
  set: d => { ui[d.k] = d.v; render(); },

  abrirProj: d => {
    setProjAtivoId(d.id);
    ui.wsTab = 'abertas';
    ui.wsForm = false;
    ui.wsBusca = '';
    location.hash = '#/ambiente';
  },
  wsTab: d => { ui.wsTab = d.v; ui.wsForm = false; render(); },
  toggleWsForm: () => { ui.wsForm = !ui.wsForm; render(); },
  tog: async d => {
    const t = S.tarefas.find(x => x.id === d.id);
    const f = t.status === 'concluida';
    t.status = f ? 'a_fazer' : 'concluida';
    t.concluida_em = f ? null : hoje();
    await IDB.salvar('tarefas', t);
    render();
  },

  pagar: async d => {
    const c = S.contas.find(x => x.id === d.id);
    c.pago = c.pago ? null : hoje();
    await IDB.salvar('contas', c);
    render();
  },
  pagarp: async d => {
    const c = S.compras.find(x => x.id === d.id);
    const p = c.parcelas.find(x => x.n === +d.x);
    p.pago = p.pago ? null : hoje();
    await IDB.salvar('compras', c);
    render();
    document.querySelectorAll('#view details').forEach(e => e.open = true);
  },
  mesAnt: () => {
    let [y, m] = ui.fm.split('-').map(Number);
    m -= 1;
    if (m < 1) { m = 12; y -= 1; }
    ui.fm = `${y}-${p2(m)}`;
    render();
  },
  mesProx: () => {
    let [y, m] = ui.fm.split('-').map(Number);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
    ui.fm = `${y}-${p2(m)}`;
    render();
  },
  mesHoje: () => {
    ui.fm = hoje().slice(0, 7);
    render();
  },
  baixarPdfFin: () => {
    if (typeof gerarPdfFinancasMes === 'function') gerarPdfFinancasMes();
  },

  lemb: () => { location.hash = '#/avisos'; },
  irAviso: d => {
    if (d.tipo === 'suporte') {
      location.hash = '#/mensagens';
    } else if (d.tipo === 'tarefa') {
      if (d.proj) setProjAtivoId(d.proj);
      ui.wsTab = 'abertas';
      ui.wsForm = false;
      ui.wsBusca = '';
      location.hash = '#/ambiente';
    } else {
      ui.ft = d.ft || 'resumo';
      if (d.mes) ui.fm = d.mes;
      location.hash = '#/financas';
    }
  },

  editarNomeUsuario: () => {
    if (typeof Rede !== 'undefined') Rede.abrirModalEditarNome();
  },
  instalarApp: async () => {
    if (appJaInstalado()) return aviso('O aplicativo já está instalado neste aparelho.');
    if (eventoInstalacaoPwa) {
      eventoInstalacaoPwa.prompt();
      const escolha = await eventoInstalacaoPwa.userChoice;
      if (escolha && escolha.outcome === 'accepted') {
        eventoInstalacaoPwa = null;
        render();
      }
      return;
    }
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIos) {
      aviso('Para instalar no iPhone/iPad: toque no botão <b>Compartilhar</b> no Safari e escolha <b>Adicionar à Tela de Início</b>.');
    } else {
      aviso('Para instalar: abra o menu do navegador (<b>⋮</b> ou <b>⋯</b>) e selecione <b>Instalar aplicativo</b>.');
    }
  },
  tema: d => {
    const novoTema = d.v || 'light';
    try {
      localStorage.setItem('tema', novoTema);
      if (novoTema === 'rosa') localStorage.setItem('cor_tema', 'rosa_claro');
      else if (novoTema === 'azul') localStorage.setItem('cor_tema', 'azul');
    } catch (e) {}
    aplicarAparencia();
    render();
  },
  cor: d => {
    try { localStorage.setItem('cor_tema', d.v); } catch (e) {}
    aplicarAparencia();
    render();
  },
  toggleDesktop: () => {
    const novoValor = modoDesktopAtivo() ? '0' : '1';
    try { localStorage.setItem('modo_desktop', novoValor); } catch (e) {}
    aplicarAparencia();
    render();
  },
  toggleNotif: async () => {
    const querLigar = !notifLigada();
    if (!querLigar) {
      try { localStorage.setItem('notif_on', '0'); } catch (e) {}
      render();
      return;
    }
    if (Notification.permission === 'granted') {
      try { localStorage.setItem('notif_on', '1'); } catch (e) {}
      render();
      notificar();
      return;
    }
    const res = await Notification.requestPermission();
    try { localStorage.setItem('notif_on', res === 'granted' ? '1' : '0'); } catch (e) {}
    render();
    if (res === 'granted') notificar();
  },
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = 'meu-organizador-' + hoje() + '.json';
    a.click();
  },
  import: () => { $('#impFile').value = ''; $('#impFile').click(); },
  sair: () => { sessionStorage.setItem('saiu', '1'); render(); },
  entrar: () => { sessionStorage.removeItem('saiu'); render(); },

  atualizarChat: () => {
    if (typeof ChatUsuario !== 'undefined') ChatUsuario.carregar(false);
  },
  admAba: d => {
    AdminPanel.aba = d.v;
    render();
  },
  admAtualizar: () => {
    AdminPanel.carregarDashboard(false);
  },
  admSair: () => {
    AdminPanel.sair();
  },
  admAvisoDev: d => {
    AdminPanel.aba = 'avisos';
    AdminPanel.avisoDeviceId = d.id;
    render();
  },
  admChatDev: async d => {
    AdminPanel.aba = 'mensagens';
    AdminPanel.deviceChatId = d.id;
    render();
    try {
      await AdminPanel.api('admin/mensagens/lida', 'POST', { device_id: d.id });
      await AdminPanel.carregarDashboard(false);
    } catch (e) {}
  },
  admLockDev: async d => {
    try {
      await AdminPanel.api('admin/device/lock', 'POST', {
        device_id: d.id,
        autorizado: d.v === '1'
      });
      await AdminPanel.carregarDashboard(false);
    } catch (e) {
      aviso(e.message);
    }
  },
  admToggleAviso: async d => {
    try {
      await AdminPanel.api('admin/aviso/status', 'POST', {
        id: d.id,
        ativo: d.v === '1'
      });
      await AdminPanel.carregarDashboard(false);
    } catch (e) {
      aviso(e.message);
    }
  }
};

/* ==========================================================================
   5. IMPORTAÇÃO DE ARQUIVO DE BACKUP (.JSON)
   ========================================================================== */
$('#impFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const dados = JSON.parse(reader.result);
      if (!dados || typeof dados !== 'object' || !STORES.some(st => Array.isArray(dados[st]))) {
        return aviso('Este arquivo não parece ser um backup válido do Meu Organizador.');
      }
      confirmar('Restaurar este backup vai substituir os dados atuais deste aparelho pelos dados do arquivo. Deseja continuar?', async () => {
        await IDB.restaurarTudo(dados);
        await IDB.carregarTudo();
        render();
        notificar();
        aviso('Backup restaurado com sucesso!');
      }, 'Sim, restaurar');
    } catch (err) {
      aviso('Não foi possível ler o arquivo selecionado.');
    }
  };
  reader.readAsText(file);
});

/* ==========================================================================
   6. OUVINTES DE EVENTOS GLOBAIS
   ========================================================================== */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && b.tagName !== 'INPUT' && b.tagName !== 'SELECT') {
    e.stopPropagation();
    if (A[b.dataset.a]) A[b.dataset.a](b.dataset);
  } else if (e.target.id === 'modal' && !$('#f-primeiro-nome')) {
    fechar();
  }
});

document.addEventListener('change', async e => {
  if (e.target.dataset.a === 'selMes' && e.target.value) {
    const [y] = ui.fm.split('-');
    ui.fm = `${y}-${e.target.value}`;
    render();
  }
  if (e.target.dataset.a === 'selAno' && e.target.value) {
    const [, m] = ui.fm.split('-');
    ui.fm = `${e.target.value}-${m}`;
    render();
  }
  if (e.target.dataset.a === 'toggleDesktop') A.toggleDesktop();
  if (e.target.dataset.a === 'toggleNotif') A.toggleNotif();
  if (e.target.dataset.a === 'priTarefa') {
    const t = S.tarefas.find(x => x.id === e.target.dataset.id);
    if (!t) return;
    const novaPri = e.target.value;
    t.prioridade = novaPri;
    if (novaPri === 'alta' && t.status !== 'concluida') {
      t.criado_em = Date.now();
    }
    await IDB.salvar('tarefas', t);
    render();
  }
  if (e.target.dataset.a === 'stTarefa') {
    const t = S.tarefas.find(x => x.id === e.target.dataset.id);
    if (!t) return;
    t.status = e.target.value;
    t.concluida_em = t.status === 'concluida' ? hoje() : null;
    await IDB.salvar('tarefas', t);
    render();
  }
});

addEventListener('hashchange', () => {
  ui.wsForm = false;
  ui.wsBusca = '';
  render();
});

/* ==========================================================================
   7. MONITORAMENTO DE NOTIFICAÇÕES DO SUPORTE
   ========================================================================== */
let _ultSuporteLido = -1;
function sincronizarNotifSuporte() {
  if (typeof Rede === 'undefined') return;
  const atual = Number(Rede.naoLidas || 0);
  if (atual === _ultSuporteLido) return;

  const anterior = _ultSuporteLido;
  _ultSuporteLido = atual;

  const n = lembretes().length;
  if ($('#cnt')) {
    $('#cnt').hidden = !n;
    $('#cnt').textContent = n;
  }

  const rotaAtual = location.hash.slice(2);
  if (rotaAtual === 'avisos' || rotaAtual === 'config') render();

  if (atual > 0 && atual > anterior && rotaAtual !== 'mensagens') {
    const jaNotificado = Number(sessionStorage.getItem('notif_suporte_qtd') || 0);
    if (atual > jaNotificado) {
      sessionStorage.setItem('notif_suporte_qtd', String(atual));
      if (typeof notifLigada === 'function' && notifLigada() && 'Notification' in window && Notification.permission === 'granted') {
        const notif = new Notification('Meu Organizador — Suporte', {
          body: atual === 1
            ? 'Você recebeu uma nova mensagem do suporte.'
            : `Você recebeu ${atual} novas mensagens do suporte.`
        });
        notif.onclick = () => {
          window.focus();
          location.hash = '#/mensagens';
        };
      }
    }
  } else if (atual === 0) {
    sessionStorage.removeItem('notif_suporte_qtd');
  }
}

setInterval(sincronizarNotifSuporte, 3000);

/* ==========================================================================
   8. INICIALIZAÇÃO DO SISTEMA E PWA
   ========================================================================== */
$('#bell-ico').innerHTML = ico('bell', 16);
$('#exit-ico').innerHTML = ico('logout', 24);
aplicarAparencia();
render();

IDB.carregarTudo().then(() => {
  render();
  notificar();
  sincronizarNotifSuporte();
}).catch(() => {});

if (typeof Rede !== 'undefined') {
  Rede.iniciar();
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
