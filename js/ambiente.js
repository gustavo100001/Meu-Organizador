"use strict";
window.V = window.V || {};

/* ==========================================================================
   1. RENDERIZAÇÃO DA LISTA DE TAREFAS DO PROJETO
   ========================================================================== */
function renderAmbienteLista(pid) {
  const wrap = $('#ws-list');
  if (!wrap) return;

  const q = ui.wsBusca.trim().toLowerCase();
  let L = tarefasDeProj(pid);

  if (ui.wsTab === 'abertas') L = L.filter(t => t.status !== 'concluida');
  else if (ui.wsTab === 'concluidas') L = L.filter(t => t.status === 'concluida');

  if (q) L = L.filter(t => (t.titulo + ' ' + (t.descricao || '')).toLowerCase().includes(q));
  L.sort((a, b) =>
    (a.status === 'concluida') - (b.status === 'concluida') ||
    (ORDEM_PRIORIDADE[a.prioridade || 'media'] ?? 1) - (ORDEM_PRIORIDADE[b.prioridade || 'media'] ?? 1) ||
    (a.prazo || '9').localeCompare(b.prazo || '9')
  );

  wrap.innerHTML = L.length
    ? L.map(t => {
        const done = t.status === 'concluida';
        const stTag = done ? 'ok' : t.status === 'andamento' ? 'media' : 'mut';
        const pri = t.prioridade || 'media';
        const stt = t.status || 'a_fazer';

        return `<div class="dcard pri-${pri} ${done ? 'is-done' : ''}">
          <div class="dcard-top">
            <div class="dcard-meta">
              <span class="pri-badge ${pri}" title="Alterar prioridade"><i></i><select data-a="priTarefa" data-id="${t.id}" aria-label="Alterar prioridade">${PRI.map(([k, l]) => `<option value="${k}" ${pri === k ? 'selected' : ''}>Prioridade ${l}</option>`).join('')}</select></span>
              <span>criado em ${fd(t.criado)}</span>
              ${t.prazo ? `<span>· até ${fd(t.prazo)}</span>` : ''}
            </div>
            <div class="dcard-acts">
              ${atrasada(t) ? '<span class="tag late">Atrasada</span>' : ''}
              <span class="tag ${stTag}">${LBL[stt] || 'A fazer'}</span>
              <button class="btn s" data-a="edit" data-t="tarefa" data-id="${t.id}">Editar</button>
              <select data-a="stTarefa" data-id="${t.id}" aria-label="Alterar status">
                ${STT.map(([k, l]) => `<option value="${k}" ${stt === k ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
              <button class="btn s d" data-a="del" data-t="tarefa" data-id="${t.id}" title="Excluir">${ico('x', 14)}</button>
            </div>
          </div>
          <div style="display:flex;align-items:flex-start;gap:10px;margin-top:6px">
            <button class="chk ${done ? 'on' : ''}" data-a="tog" data-id="${t.id}" title="Marcar como concluída">${done ? ico('check', 14) : ''}</button>
            <div class="grow">
              <div class="dcard-title" ${done ? 'style="text-decoration:line-through;opacity:.7"' : ''}>${esc(t.titulo)}</div>
              ${t.descricao ? `<p class="dcard-desc">${esc(t.descricao)}</p>` : ''}
            </div>
          </div>
        </div>`;
      }).join('')
    : vazio(
        tarefasDeProj(pid).length
          ? 'Nenhuma tarefa encontrada neste filtro.'
          : 'Nenhuma tarefa neste projeto ainda. Clique em "+ Nova Tarefa" para começar.',
        'ambiente'
      );
}

/* ==========================================================================
   2. EVENTOS DE BUSCA E FORMULÁRIO RÁPIDO DE TAREFA
   ========================================================================== */
function ligarEventosAmbiente(pid) {
  const inpBusca = $('#ws-search');
  if (inpBusca) {
    inpBusca.oninput = e => {
      ui.wsBusca = e.target.value;
      renderAmbienteLista(pid);
    };
  }

  const fTarefa = $('#ws-f-tarefa');
  if (fTarefa) {
    fTarefa.onsubmit = async e => {
      e.preventDefault();
      const fd_ = new FormData(fTarefa);
      const item = {
        id: uid(),
        projeto: pid,
        criado: hoje(),
        criado_em: Date.now(),
        status: 'a_fazer',
        concluida_em: null,
        titulo: fd_.get('titulo').trim(),
        descricao: fd_.get('descricao').trim(),
        prioridade: fd_.get('prioridade'),
        prazo: fd_.get('prazo')
      };
      S.tarefas.push(item);
      await IDB.salvar('tarefas', item);
      ui.wsForm = false;
      render();
    };
  }
}

/* ==========================================================================
   3. TELA: AMBIENTE DO PROJETO ATIVO
   ========================================================================== */
V.ambiente = function () {
  const p = obterProjetoAmbiente();
  if (!p) {
    return `<div class="empty">
      <span style="color:var(--mut)">${ico('projetos', 28)}</span>
      <div class="t">Nenhum projeto criado ainda</div>
      <div class="m">Crie um projeto primeiro para abrir seu ambiente de tarefas.</div>
      <div style="margin-top:6px">${btnNovo('projeto', 'Criar primeiro projeto')}</div>
    </div>`;
  }

  const ts = tarefasDeProj(p.id);
  const concl = ts.filter(t => t.status === 'concluida').length;
  const abertas = ts.length - concl;
  const atrasadas = ts.filter(atrasada).length;

  const formHtml = ui.wsForm
    ? `<div class="inline-form">
        <form id="ws-f-tarefa">
          <div class="t" style="margin-bottom:6px">Nova tarefa em ${esc(p.nome)}</div>
          <label>O que precisa ser feito? *</label>
          <input name="titulo" required placeholder="Ex.: Revisar conteúdo, comprar material...">
          <label>Detalhes (opcional)</label>
          <textarea name="descricao" rows="2" placeholder="Anotações importantes..."></textarea>
          <div class="fgrid">
            <div><label>Prioridade</label><select name="prioridade">${PRI.map(([k, l]) => `<option value="${k}" ${k === 'media' ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
            <div><label>Prazo (opcional)</label><input type="date" name="prazo"></div>
          </div>
          <div class="acts">
            <button type="button" class="btn" data-a="toggleWsForm">Cancelar</button>
            <button class="btn p">Salvar Tarefa</button>
          </div>
        </form>
      </div>`
    : '';

  return `
    <div class="crumb">
      <div class="crumb-links"><a href="#/projetos">Meus Projetos</a> <span>/</span> <span>${esc(p.nome)}</span></div>
      <button class="btn s bell" data-a="lemb" title="Avisos e prazos">
        ${ico('bell', 15)} <span>Avisos</span> <b ${lembretes().length ? '' : 'hidden'}>${lembretes().length}</b>
      </button>
    </div>

    <div class="proj-hero">
      <h1>${esc(p.nome)}</h1>
      ${p.descricao ? `<p>${esc(p.descricao)}</p>` : ''}
    </div>

    <div class="g2">
      ${kpi('Concluídas', `<span style="color:var(--actx)">${concl}</span>`, `/ ${ts.length}`)}
      ${kpi('Em aberto', `<span style="color:${atrasadas ? 'var(--er)' : 'var(--wa)'}">${abertas}</span>`, atrasadas ? `(${atrasadas} atrasada${atrasadas > 1 ? 's' : ''})` : '')}
    </div>

    <div class="ws">
      <div class="ws-nav">
        <button class="ws-btn ${ui.wsTab === 'abertas' ? 'on' : ''}" data-a="wsTab" data-v="abertas"><span>Em aberto</span><span>${abertas}</span></button>
        <button class="ws-btn ${ui.wsTab === 'concluidas' ? 'on' : ''}" data-a="wsTab" data-v="concluidas"><span>Concluídas</span><span>${concl}</span></button>
        <button class="ws-btn ${ui.wsTab === 'todas' ? 'on' : ''}" data-a="wsTab" data-v="todas"><span>Todas</span><span>${ts.length}</span></button>
      </div>

      <div>
        <div class="ws-bar">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <strong style="font-size:17px">${ui.wsTab === 'abertas' ? 'Tarefas em aberto' : ui.wsTab === 'concluidas' ? 'Tarefas concluídas' : 'Todas as tarefas'}</strong>
            <button class="btn ${ui.wsForm ? '' : 'p'} s" data-a="toggleWsForm">${ui.wsForm ? 'Ocultar Formulário' : '+ Nova Tarefa'}</button>
          </div>
          <div class="search-box">
            ${ico('search', 15)}
            <input id="ws-search" type="search" placeholder="Buscar tarefa..." value="${esc(ui.wsBusca)}">
          </div>
        </div>

        ${formHtml}
        <div id="ws-list"></div>
      </div>
    </div>`;
};