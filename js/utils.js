"use strict";

/* ==========================================================================
   1. ESTADO DA INTERFACE (UI) E LISTAS DE CATEGORIAS
   ========================================================================== */
window.V = window.V || {};
const ui = {
  pf: 'ativo',
  wsTab: 'abertas',
  wsForm: false,
  wsBusca: '',
  ft: 'resumo',
  fm: null
};

const CAT_P = ['Estudos', 'Trabalho', 'Saúde', 'Finanças', 'Pessoal', 'Compras', 'Viagens', 'Outros'];
const CAT_D = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Compras', 'Assinaturas', 'Outros'];
const CAT_R = ['Salário', 'Renda extra', 'Freelance', 'Venda', 'Outros'];
const PRI = [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']];
const STT = [['a_fazer', 'A fazer'], ['andamento', 'Em andamento'], ['concluida', 'Concluída']];
const LBL = Object.fromEntries([...PRI, ...STT]);
const FORMAS_PARCELADAS = ['Cartão de crédito', 'Boleto'];

const TEMPO_ALTA_PRIORIDADE = 15 * 60 * 1000; // 15 minutos
const ORDEM_PRIORIDADE = { alta: 0, media: 1, baixa: 2 };

/* ==========================================================================
   2. FUNÇÕES AUXILIARES (DATAS, MOEDA E COMPONENTES VISUAIS)
   ========================================================================== */
const $ = s => document.querySelector(s);
const uid = () => crypto.randomUUID
  ? crypto.randomUUID()
  : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const brl = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const p2 = n => String(n).padStart(2, '0');

const hoje = () => {
  const d = new Date();
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
};
const dias = a => Math.round((new Date(a + 'T00:00') - new Date(hoje() + 'T00:00')) / 864e5);
const fd = d => d ? d.split('-').reverse().join('/') : '';
const addM = (d, k) => {
  let [y, m, dd] = d.split('-').map(Number);
  m += k;
  y += Math.floor((m - 1) / 12);
  m = ((m - 1) % 12) + 1;
  return y + '-' + p2(m) + '-' + p2(Math.min(dd, new Date(y, m, 0).getDate()));
};

function tempoDecorrido(ms) {
  const min = Math.max(1, Math.floor((Date.now() - ms) / 60000));
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  if (h < 24) return r ? `há ${h}h ${r}min` : `há ${h}h`;
  const d = Math.floor(h / 24);
  return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
}

const toC = v => {
  v = String(v).trim();
  v = v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v;
  return Math.round(parseFloat(v) * 100) || 0;
};
const fromC = c => (c / 100).toFixed(2).replace('.', ',');

const bar = p => `<div class="bar"><i style="width:${p}%"></i></div>`;
const vazio = (m, ic = 'projetos') => `<div class="empty"><span style="color:var(--mut)">${ico(ic, 26)}</span><div>${m}</div></div>`;
const kpi = (lbl, val, sub = '') => `<div class="kpi"><div class="kpi-lbl">${lbl}</div><div class="kpi-val"><span>${val}</span>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
const btnNovo = (t, l) => `<button class="btn p" data-a="novo" data-t="${t}">${ico('plus', 16)} ${l}</button>`;

ui.fm = hoje().slice(0, 7);

/* ==========================================================================
   3. CONTROLE DO PROJETO ATIVO NO AMBIENTE
   ========================================================================== */
const getProjAtivoId = () => { try { return localStorage.getItem('proj_ativo') || ''; } catch (e) { return ''; } };
const setProjAtivoId = id => { try { if (id) localStorage.setItem('proj_ativo', id); else localStorage.removeItem('proj_ativo'); } catch (e) {} };
const obterProjetoAmbiente = () => {
  const salvo = getProjAtivoId();
  const achado = S.projetos.find(p => p.id === salvo);
  if (achado) return achado;
  const primeiro = S.projetos.find(p => (p.status || 'ativo') === 'ativo') || S.projetos[0] || null;
  if (primeiro) setProjAtivoId(primeiro.id);
  return primeiro;
};

/* ==========================================================================
   4. CÁLCULOS DE PROGRESSO E RESUMO FINANCEIRO
   ========================================================================== */
const tarefasDeProj = pid => S.tarefas.filter(t => t.projeto === pid);
const pctProj = id => {
  const ts = tarefasDeProj(id);
  return ts.length ? Math.round(ts.filter(x => x.status === 'concluida').length / ts.length * 100) : 0;
};
const atrasada = t => t.status !== 'concluida' && t.prazo && dias(t.prazo) < 0;

function fin() {
  const m = ui.fm;
  const rec = S.receitas.filter(r => r.data && r.data.startsWith(m));
  const dd = S.despesas.filter(r => r.data && r.data.startsWith(m)).map(r => ({ id: r.id, d: r.descricao, v: r.valor, c: r.categoria }));
  const cp = S.contas.filter(c => c.pago && c.pago.startsWith(m)).map(c => ({ d: c.nome, v: c.valor, c: c.categoria }));
  const pp = [];
  S.compras.forEach(c => (c.parcelas || []).forEach(p => {
    if (p.pago && p.pago.startsWith(m)) pp.push({ d: `${c.nome} (${p.n}/${c.n})`, v: p.valor, c: c.categoria || 'Parcelamento' });
  }));

  const desp = [...dd, ...cp, ...pp];
  const R = rec.reduce((a, x) => a + x.valor, 0);
  const D = desp.reduce((a, x) => a + x.v, 0);
  const cats = {};
  desp.forEach(x => cats[x.c] = (cats[x.c] || 0) + x.v);
  const pend = S.contas.filter(c => !c.pago && c.venc && c.venc.startsWith(m));

  return {
    R,
    D,
    saldo: R - D,
    cats: Object.entries(cats).sort((a, b) => b[1] - a[1]),
    pend
  };
}

/* ==========================================================================
   5. SISTEMA AUTOMÁTICO DE AVISOS E NOTIFICAÇÕES NO APARELHO
   ========================================================================== */
const getCriadoMs = t => {
  if (typeof t.criado_em === 'number' && !Number.isNaN(t.criado_em)) return t.criado_em;
  if (t.criado) return new Date(t.criado + 'T00:00').getTime();
  return Date.now();
};

function tarefaAltaVenceu(t) {
  if (t.status === 'concluida') return false;
  if ((t.prioridade || 'media') !== 'alta') return false;
  return (Date.now() - getCriadoMs(t)) >= TEMPO_ALTA_PRIORIDADE;
}

function lembretes() {
  const L = [];

  S.tarefas.forEach(t => {
    if (t.status === 'concluida') return;
    const prazoProximo = Boolean(t.prazo && dias(t.prazo) <= 3);
    const altaVencida = tarefaAltaVenceu(t);
    if (!prazoProximo && !altaVencida) return;

    const proj = S.projetos.find(p => p.id === t.projeto);
    const pri = t.prioridade || 'media';
    const d = prazoProximo ? dias(t.prazo) : 999;
    const grupo = prazoProximo ? (d < 0 ? 'atrasados' : d === 0 ? 'hoje' : 'proximos') : 'prioridade';

    L.push({
      id: t.id,
      tipo: 'tarefa',
      tipoLbl: 'Tarefa',
      grupo,
      d,
      pri,
      priOrdem: ORDEM_PRIORIDADE[pri] ?? 1,
      criadoMs: getCriadoMs(t),
      data: t.prazo || '',
      titulo: t.titulo,
      sub: proj ? `Projeto: ${proj.nome}` : 'Sem projeto',
      valor: '',
      projId: t.projeto || ''
    });
  });

  S.contas.forEach(c => {
    if (!c.pago && c.venc && dias(c.venc) <= 3) {
      const d = dias(c.venc);
      L.push({
        id: c.id,
        tipo: 'conta',
        tipoLbl: 'Conta a pagar',
        grupo: d < 0 ? 'atrasados' : d === 0 ? 'hoje' : 'proximos',
        d,
        priOrdem: 1,
        criadoMs: 0,
        data: c.venc,
        titulo: c.nome,
        sub: c.categoria || 'Conta',
        valor: brl(c.valor),
        ft: 'contas'
      });
    }
  });

  S.compras.forEach(c => (c.parcelas || []).forEach(p => {
    if (!p.pago && p.venc && dias(p.venc) <= 3) {
      const d = dias(p.venc);
      L.push({
        id: c.id,
        parcelaN: p.n,
        tipo: 'parcela',
        tipoLbl: `Parcela ${p.n}/${c.n}`,
        grupo: d < 0 ? 'atrasados' : d === 0 ? 'hoje' : 'proximos',
        d,
        priOrdem: 1,
        criadoMs: 0,
        data: p.venc,
        titulo: c.nome,
        sub: [c.forma, c.categoria].filter(Boolean).join(' · ') || 'Parcelamento',
        valor: brl(p.valor),
        ft: 'parcelas'
      });
    }
  }));

  return L.sort((a, b) => a.d - b.d || a.priOrdem - b.priOrdem || a.criadoMs - b.criadoMs);
}

const quando = d => d < 0 ? `Atrasado há ${-d} ${d === -1 ? 'dia' : 'dias'}` : d === 0 ? 'Vence hoje' : d === 1 ? 'Vence amanhã' : `Vence em ${d} dias`;
const cls = d => d < 0 ? 'late' : d <= 3 ? 'soon' : '';
const notifLigada = () => {
  try { return localStorage.getItem('notif_on') === '1' && 'Notification' in window && Notification.permission === 'granted'; } catch (e) { return false; }
};
const modoDesktopAtivo = () => {
  try { return localStorage.getItem('modo_desktop') === '1'; } catch (e) { return false; }
};

function lerTarefasNotificadas() {
  try { return JSON.parse(localStorage.getItem('tarefas_notif_enviadas') || '{}') || {}; } catch (e) { return {}; }
}

function salvarTarefasNotificadas(mapa) {
  try { localStorage.setItem('tarefas_notif_enviadas', JSON.stringify(mapa)); } catch (e) {}
}

function abrirTelaNotificacoes(notif) {
  try { window.focus(); } catch (e) {}
  try { sessionStorage.removeItem('saiu'); } catch (e) {}
  location.hash = '#/avisos';
  if (typeof render === 'function') render();
  if (notif) notif.close();
}

function notificarTarefasAltaPrioridade() {
  if (!notifLigada()) return;
  const enviadas = lerTarefasNotificadas();
  const ativos = new Set();
  let alterou = false;

  S.tarefas.forEach(t => {
    if (t.status === 'concluida' || (t.prioridade || 'media') !== 'alta') return;
    const criadoMs = getCriadoMs(t);
    const chave = `${t.id}:alta:${criadoMs}`;
    ativos.add(chave);

    if (!enviadas[chave] && (Date.now() - criadoMs) >= TEMPO_ALTA_PRIORIDADE) {
      enviadas[chave] = Date.now();
      alterou = true;

      const proj = S.projetos.find(p => p.id === t.projeto);
      const detalhes = [
        t.titulo,
        proj ? `Projeto: ${proj.nome}` : '',
        t.prazo ? `Prazo: ${fd(t.prazo)}` : ''
      ].filter(Boolean).join('\n');

      const notif = new Notification('Tarefa de Alta Prioridade', {
        body: detalhes,
        tag: 'tarefa-alta-' + t.id,
        renotify: true
      });
      notif.onclick = () => abrirTelaNotificacoes(notif);
    }
  });

  Object.keys(enviadas).forEach(k => {
    if (!ativos.has(k)) {
      delete enviadas[k];
      alterou = true;
    }
  });

  if (alterou) salvarTarefasNotificadas(enviadas);
}

function montarNotificacaoAparelho(L) {
  const atrasados = L.filter(x => x.d < 0).length;
  const hojeCnt = L.filter(x => x.d === 0).length;

  let titulo = 'Meu Organizador';
  if (atrasados > 0) {
    titulo += ` · ${atrasados} ${atrasados === 1 ? 'atrasado' : 'atrasados'}`;
  } else if (hojeCnt > 0) {
    titulo += ` · ${hojeCnt} ${hojeCnt === 1 ? 'vence hoje' : 'vencem hoje'}`;
  } else {
    titulo += ` · ${L.length} ${L.length === 1 ? 'aviso próximo' : 'avisos próximos'}`;
  }

  const linhas = L.slice(0, 4).map(item => {
    const prazoCurto = item.d < 0 ? 'Atrasado' : item.d === 0 ? 'Hoje' : item.d === 1 ? 'Amanhã' : `Em ${item.d}d`;
    const valTxt = item.valor ? ` (${item.valor})` : '';
    return `• [${prazoCurto}] ${item.tipoLbl}: ${item.titulo}${valTxt}`;
  });

  if (L.length > 4) {
    linhas.push(`+ ${L.length - 4} outro(s) aviso(s) pendente(s)`);
  }

  return { titulo, corpo: linhas.join('\n') };
}

let ultimoAviso = '';
function notificar() {
  notificarTarefasAltaPrioridade();
  if (!notifLigada()) return;

  const vencimentos = lembretes().filter(x => x.grupo !== 'prioridade');
  if (!vencimentos.length) return;

  const chave = vencimentos.map(x => `${x.tipo}:${x.id}:${x.parcelaN || 0}:${x.d}`).join('|') + '@' + hoje();
  if (chave === ultimoAviso) return;
  ultimoAviso = chave;

  const { titulo, corpo } = montarNotificacaoAparelho(vencimentos);
  const notif = new Notification(titulo, {
    body: corpo,
    tag: 'meu-organizador-vencimentos',
    renotify: true
  });
  notif.onclick = () => abrirTelaNotificacoes(notif);
}

setInterval(() => {
  notificar();
  const n = lembretes().length;
  const cnt = $('#cnt');
  if (cnt) {
    cnt.hidden = !n;
    cnt.textContent = n;
  }
  if (location.hash.slice(2) === 'avisos' && typeof render === 'function') {
    render();
  }
}, 15000);

/* ==========================================================================
   6. CONFIGURAÇÃO DOS FORMULÁRIOS E VALORES PADRÃO
   ========================================================================== */
const sel = a => a.map(x => Array.isArray(x) ? x : [x, x]);
const FORM = {
  projeto: () => [
    ['nome', 'Nome do projeto', 'text', 1],
    ['descricao', 'Descrição (opcional)', 'area'],
    ['categoria', 'Categoria', 'sel', 0, CAT_P],
    ['prazo', 'Prazo (opcional)', 'date'],
    ['status', 'Situação', 'sel', 0, [['ativo', 'Ativo'], ['arquivado', 'Arquivado']]]
  ],
  tarefa: () => [
    ['titulo', 'O que precisa ser feito?', 'text', 1],
    ['descricao', 'Detalhes (opcional)', 'area'],
    ['prioridade', 'Prioridade', 'sel', 0, PRI],
    ['status', 'Situação', 'sel', 0, STT],
    ['prazo', 'Prazo (opcional)', 'date']
  ],
  receita: () => [
    ['descricao', 'Descrição (opcional)', 'text', 0],
    ['valor', 'Valor (R$)', 'money', 1],
    ['categoria', 'Categoria', 'sel', 0, CAT_R],
    ['data', 'Data de recebimento', 'date', 1]
  ],
  despesa: () => [
    ['descricao', 'Descrição (opcional)', 'text', 0],
    ['valor', 'Valor (R$)', 'money', 1],
    ['categoria', 'Categoria', 'sel', 0, CAT_D],
    ['data', 'Data da compra', 'date', 1],
    ['forma', 'Forma de pagamento', 'sel', 0, ['Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito', 'Boleto', 'Outro']],
    ['n', 'Número de parcelas', 'num', 1],
    ['venc', 'Data de vencimento (1ª parcela)', 'date', 1]
  ],
  conta: () => [
    ['nome', 'Nome da conta', 'text', 1],
    ['valor', 'Valor (R$)', 'money', 1],
    ['venc', 'Data de vencimento', 'date', 1],
    ['categoria', 'Categoria', 'sel', 0, CAT_D]
  ],
  compra: () => [
    ['nome', 'O que você comprou?', 'text', 1],
    ['total', 'Valor total (R$)', 'money', 1],
    ['n', 'Número de parcelas', 'num', 1],
    ['primeira', 'Data de vencimento (1ª parcela)', 'date', 1]
  ]
};
const DEF = {
  projeto: { status: 'ativo', categoria: 'Pessoal' },
  tarefa: { prioridade: 'media', status: 'a_fazer' },
  receita: { data: hoje(), categoria: 'Salário' },
  despesa: { data: hoje(), categoria: 'Alimentação', forma: 'Pix', n: '', venc: '' },
  conta: { venc: '', categoria: 'Moradia' },
  compra: { primeira: '', n: 12 }
};

/* ==========================================================================
   7. ABERTURA, SALVAMENTO E EXCLUSÃO NOS MODAIS
   ========================================================================== */
function criarParcelas(total, n, primeiraData) {
  const b = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => ({
    n: i + 1,
    valor: i === n - 1 ? total - b * (n - 1) : b,
    venc: addM(primeiraData, i),
    pago: null
  }));
}

function ent(t, id) {
  const old = id ? S[COL[t]].find(x => x.id === id) : null;
  const v = { ...DEF[t], ...(old || {}) };
  const F = FORM[t]();

  const h = F.map(([k, l, ty, req, op]) => {
    const val = v[k] ?? '';
    const rq = req ? 'required' : '';
    let inp;
    if (ty === 'area') inp = `<textarea name="${k}" rows="2">${esc(val)}</textarea>`;
    else if (ty === 'sel') inp = `<select name="${k}">${sel(op).map(([a, b]) => `<option value="${esc(a)}" ${a === val ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
    else if (ty === 'money') inp = `<input name="${k}" inputmode="decimal" placeholder="0,00" ${rq} value="${old ? fromC(val) : ''}">`;
    else if (ty === 'num') inp = `<input name="${k}" type="number" min="${k === 'n' ? 1 : 0}" max="${k === 'n' ? 120 : 100}" placeholder="${k === 'n' ? 'Ex.: 1, 3, 12...' : ''}" ${rq} value="${val}">`;
    else inp = `<input name="${k}" type="${ty}" ${rq} value="${esc(val)}">`;
    return `<div data-field="${k}"><label>${l}${req ? ' *' : ''}</label>${inp}</div>`;
  }).join('');

  const nomes = { projeto: 'projeto', tarefa: 'tarefa', receita: 'ganho', despesa: 'gasto', conta: 'conta a pagar', compra: 'compra parcelada' };
  $('#box').innerHTML = `<h2 style="margin-top:0">${old ? 'Editar' : 'Novo'} · ${nomes[t]}</h2><form id="f">${h}<div class="acts"><button type="button" class="btn" data-a="fechar">Cancelar</button><button class="btn p">Salvar</button></div></form>`;
  $('#modal').classList.add('on');

  /* Exibe e exige número de parcelas e vencimento apenas para Cartão de crédito ou Boleto */
  if (t === 'despesa') {
    const selForma = $('#f [name="forma"]');
    const wrapParcelas = $('#f [data-field="n"]');
    const inpParcelas = $('#f [name="n"]');
    const wrapVenc = $('#f [data-field="venc"]');
    const inpVenc = $('#f [name="venc"]');

    const atualizarParcelas = () => {
      const exige = FORMAS_PARCELADAS.includes(selForma.value);
      wrapParcelas.style.display = exige ? '' : 'none';
      inpParcelas.required = exige;
      wrapVenc.style.display = exige ? '' : 'none';
      inpVenc.required = exige;
      if (!exige) {
        inpParcelas.value = '';
        inpVenc.value = '';
      }
    };

    selForma.addEventListener('change', atualizarParcelas);
    atualizarParcelas();
  }

  $('#f').onsubmit = async e => {
    e.preventDefault();
    const fd_ = new FormData(e.target);
    const o = {};
    F.forEach(([k, , ty]) => {
      const x = fd_.get(k);
      o[k] = ty === 'money' ? toC(x) : ty === 'num' ? Number(x) : x;
    });

    /* Descrição opcional em ganhos e gastos */
    if (t === 'receita' || t === 'despesa') {
      o.descricao = (o.descricao || '').trim() || o.categoria || (t === 'receita' ? 'Ganho' : 'Gasto');
    }

    /* Gasto no Cartão de crédito ou Boleto cria parcelamento e aparece em Parcelamentos e Gastos */
    if (t === 'despesa' && FORMAS_PARCELADAS.includes(o.forma)) {
      const nParcelas = Math.max(1, o.n || 1);
      const dataVenc = o.venc;
      const compraItem = {
        id: uid(),
        criado: hoje(),
        criado_em: Date.now(),
        nome: o.descricao,
        total: o.valor,
        n: nParcelas,
        primeira: dataVenc,
        categoria: o.categoria,
        forma: o.forma,
        parcelas: criarParcelas(o.valor, nParcelas, dataVenc)
      };

      S.compras.push(compraItem);
      await IDB.salvar('compras', compraItem);

      if (old) {
        S.despesas = S.despesas.filter(x => x.id !== old.id);
        await IDB.remover('despesas', old.id);
      }

      ui.ft = 'parcelas';
      fechar();
      render();
      return;
    }

    if (t === 'tarefa') {
      if (o.status === 'concluida') o.concluida_em = (old && old.concluida_em) || hoje();
      else o.concluida_em = null;
      if (old && old.prioridade !== o.prioridade && o.status !== 'concluida') {
        old.criado_em = Date.now();
      }
    }

    if (t === 'compra') {
      if (old) return;
      o.parcelas = criarParcelas(o.total, o.n, o.primeira);
    }

    const item = old ? Object.assign(old, o) : { id: uid(), criado: hoje(), criado_em: Date.now(), ...o };
    if (!old) S[COL[t]].push(item);
    await IDB.salvar(COL[t], item);
    fechar();

    if (!old && t === 'projeto') {
      setProjAtivoId(item.id);
      location.hash = '#/ambiente';
    } else {
      render();
    }
  };
}

/* ==========================================================================
   8. UTILITÁRIOS DE DOCUMENTOS ANEXADOS (PDF / JPG)
   ========================================================================== */
const LIMITE_ANEXO_BYTES = 10 * 1024 * 1024; // 10 MB
let urlAnexoAtivo = null;

function limparUrlAnexo() {
  if (urlAnexoAtivo) {
    URL.revokeObjectURL(urlAnexoAtivo);
    urlAnexoAtivo = null;
  }
}

function anexosDeTarefa(tarefaId) {
  return (S.anexos_meta || []).filter(a => a.tarefaId === tarefaId);
}

function formatarBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function ehArquivoAnexoValido(file) {
  const mime = (file.type || '').toLowerCase();
  const nome = (file.name || '').toLowerCase();
  const ehPdf = mime === 'application/pdf' || nome.endsWith('.pdf');
  const ehJpg = mime === 'image/jpeg' || mime === 'image/jpg' || nome.endsWith('.jpg') || nome.endsWith('.jpeg');
  if (ehPdf) return { ok: true, tipo: 'application/pdf' };
  if (ehJpg) return { ok: true, tipo: 'image/jpeg' };
  return { ok: false, tipo: '' };
}

/* ==========================================================================
   9. CONTROLE DE MODAIS E EXCLUSÃO COM LIMPEZA DE ANEXOS
   ========================================================================== */
function fechar() {
  limparUrlAnexo();
  const box = $('#box');
  if (box) box.classList.remove('box-wide');
  $('#modal').classList.remove('on');
}

function aviso(m) {
  const box = $('#box');
  if (box) box.classList.remove('box-wide');
  $('#box').innerHTML = `<p style="margin-top:4px">${m}</p><div class="acts"><button class="btn p" data-a="fechar">Entendi</button></div>`;
  $('#modal').classList.add('on');
}

let pend = null;
function confirmar(msg, fn, btnTxt = 'Sim, excluir') {
  pend = fn;
  const box = $('#box');
  if (box) box.classList.remove('box-wide');
  $('#box').innerHTML = `<h2 style="margin-top:0">Tem certeza?</h2><p>${msg}</p><div class="acts"><button class="btn" data-a="fechar">Cancelar</button><button class="btn p" data-a="sim">${btnTxt}</button></div>`;
  $('#modal').classList.add('on');
}

function apagar(t, id) {
  const del = async () => {
    S[COL[t]] = S[COL[t]].filter(x => x.id !== id);
    await IDB.remover(COL[t], id);
    if (t === 'tarefa') {
      const aIds = anexosDeTarefa(id).map(a => a.id);
      if (aIds.length) await IDB.removerAnexos(aIds);
    }
    if (t === 'projeto' && getProjAtivoId() === id) setProjAtivoId('');
    render();
  };

  if (t === 'projeto') {
    const ts = tarefasDeProj(id);
    const tIds = ts.map(x => x.id);
    const aIds = (S.anexos_meta || []).filter(a => tIds.includes(a.tarefaId)).map(a => a.id);
    const extraDocs = aIds.length ? ` e ${aIds.length} documento(s)` : '';
    return confirmar(`Este projeto tem ${ts.length} tarefa(s)${extraDocs}. Tudo isso também será excluído.`, async () => {
      S.tarefas = S.tarefas.filter(x => x.projeto !== id);
      await IDB.remover('tarefas', tIds);
      if (aIds.length) await IDB.removerAnexos(aIds);
      await del();
    });
  }

  if (t === 'tarefa') {
    const qtdDocs = anexosDeTarefa(id).length;
    if (qtdDocs > 0) {
      return confirmar(`Esta tarefa tem ${qtdDocs} documento(s) anexado(s). A tarefa e os documentos serão excluídos.`, del);
    }
  }

  confirmar('Este item será excluído e não poderá ser recuperado.', del);
}
