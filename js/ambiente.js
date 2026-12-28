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
        const anexos = anexosDeTarefa(t.id);

        return `<div class="dcard pri-${pri} ${done ? 'is-done' : ''}">
          <div class="dcard-top">
            <div class="dcard-meta">
              <span class="pri-badge ${pri}" title="Alterar prioridade"><i></i><select data-a="priTarefa" data-id="${t.id}" aria-label="Alterar prioridade">${PRI.map(([k, l]) => `<option value="${k}" ${pri === k ? 'selected' : ''}>Prioridade ${l}</option>`).join('')}</select></span>
              <span>criado em ${fd(t.criado)}</span>
              ${t.prazo ? `<span>· até ${fd(t.prazo)}</span>` : ''}
            </div>
            <div class="dcard-acts">
              ${atrasada(t) ? '<span class="tag late">Atrasada</span>' : ''}
              <button type="button" class="btn s btn-anexo" data-a="addAnexo" data-id="${t.id}" title="Anexar PDF ou JPG (máx. 10 MB)">
                ${ico('clip', 13)} <span>Anexar</span>
              </button>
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
              ${htmlDescricaoTarefa(t)}
              ${anexos.length ? `<div class="anexos-list">
                ${anexos.map(a => `
                  <div class="anexo-chip">
                    <button type="button" class="anexo-open" data-a="verAnexo" data-id="${a.id}" title="Abrir ${esc(a.nome)}">
                      ${ico(a.tipo === 'application/pdf' ? 'file' : 'image', 13)}
                      <span class="anexo-nome">${esc(a.nome)}</span>
                      <span class="anexo-tam">${formatarBytes(a.tamanho)}</span>
                    </button>
                    <button type="button" class="anexo-del" data-a="delAnexo" data-id="${a.id}" title="Apagar documento" aria-label="Apagar ${esc(a.nome)}">${ico('trash', 13)}</button>
                  </div>
                `).join('')}
              </div>` : ''}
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
   2. UPLOAD, VISUALIZAÇÃO E EXCLUSÃO DE DOCUMENTOS (PDF / JPG)
   ========================================================================== */
function atualizarListaAmbiente() {
  const p = obterProjetoAmbiente();
  if (p && $('#ws-list')) renderAmbienteLista(p.id);
  else if (typeof render === 'function') render();
}

let tarefaDestinoAnexo = '';
let inputAnexoEl = null;

function escolherAnexoParaTarefa(tarefaId) {
  tarefaDestinoAnexo = tarefaId;
  if (!inputAnexoEl) {
    inputAnexoEl = document.createElement('input');
    inputAnexoEl.type = 'file';
    inputAnexoEl.accept = '.pdf,.jpg,.jpeg,application/pdf,image/jpeg';
    inputAnexoEl.multiple = true;
    inputAnexoEl.hidden = true;
    document.body.appendChild(inputAnexoEl);

    inputAnexoEl.addEventListener('change', async () => {
      const files = Array.from(inputAnexoEl.files || []);
      const tid = tarefaDestinoAnexo;
      inputAnexoEl.value = '';
      if (!files.length || !tid) return;

      const erros = [];
      let salvos = 0;

      for (const file of files) {
        const val = ehArquivoAnexoValido(file);
        if (!val.ok) {
          erros.push(`<b>${esc(file.name)}</b>: formato não aceito (envie PDF ou JPG).`);
          continue;
        }
        if (file.size === 0) {
          erros.push(`<b>${esc(file.name)}</b>: arquivo vazio.`);
          continue;
        }
        if (file.size > LIMITE_ANEXO_BYTES) {
          erros.push(`<b>${esc(file.name)}</b>: ${formatarBytes(file.size)} (limite de 10 MB).`);
          continue;
        }

        const meta = {
          id: uid(),
          tarefaId: tid,
          nome: file.name,
          tipo: val.tipo,
          tamanho: file.size,
          criado_em: Date.now()
        };

        try {
          const blobNormalizado = new Blob([file], { type: val.tipo });
          await IDB.salvarAnexo(meta, blobNormalizado);
          S.anexos_meta.push(meta);
          salvos++;
        } catch (err) {
          erros.push(`<b>${esc(file.name)}</b>: não foi possível salvar (verifique o espaço disponível no aparelho).`);
        }
      }

      if (salvos > 0) atualizarListaAmbiente();
      if (erros.length) aviso(`Alguns arquivos não foram anexados:<br><br>${erros.join('<br>')}`);
    });
  }

  inputAnexoEl.value = '';
  inputAnexoEl.click();
}

async function abrirModalAnexo(anexoId) {
  const meta = (S.anexos_meta || []).find(a => a.id === anexoId);
  if (!meta) return aviso('Documento não encontrado.');

  let blob = null;
  try {
    blob = await IDB.obterArquivo(anexoId);
  } catch (e) {}

  if (!blob) return aviso('Não foi possível abrir o arquivo salvo neste aparelho.');

  limparUrlAnexo();
  urlAnexoAtivo = URL.createObjectURL(blob);

  const ehPdf = meta.tipo === 'application/pdf';
  const corpo = ehPdf
    ? `<iframe class="anexo-frame" src="${urlAnexoAtivo}" title="${esc(meta.nome)}"></iframe>
       <p class="m" style="margin:8px 0 0">Se a prévia do PDF não aparecer no celular, toque em <b>Abrir em nova aba</b> ou <b>Baixar</b>.</p>`
    : `<div class="anexo-preview"><img class="anexo-img" src="${urlAnexoAtivo}" alt="${esc(meta.nome)}"></div>`;

  const box = $('#box');
  box.classList.add('box-wide');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px">
      <div class="grow">
        <div class="t" style="word-break:break-word">${esc(meta.nome)}</div>
        <div class="m">${ehPdf ? 'Documento PDF' : 'Imagem JPG'} · ${formatarBytes(meta.tamanho)}</div>
      </div>
      <button type="button" class="btn s" data-a="fechar" title="Fechar">${ico('x', 15)}</button>
    </div>
    ${corpo}
    <div class="acts" style="flex-wrap:wrap;justify-content:space-between">
      <button type="button" class="btn d s" id="btn-del-anexo-modal">${ico('trash', 14)} Apagar</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn s" href="${urlAnexoAtivo}" target="_blank" rel="noopener">Abrir em nova aba</a>
        <a class="btn p s" href="${urlAnexoAtivo}" download="${esc(meta.nome)}">${ico('download', 14)} Baixar</a>
      </div>
    </div>
  `;

  $('#btn-del-anexo-modal').onclick = () => confirmarExcluirAnexo(anexoId);
  $('#modal').classList.add('on');
}

function confirmarExcluirAnexo(anexoId) {
  const meta = (S.anexos_meta || []).find(a => a.id === anexoId);
  if (!meta) return;

  confirmar(`O documento <b>${esc(meta.nome)}</b> será excluído permanentemente.`, async () => {
    await IDB.removerAnexos(anexoId);
    atualizarListaAmbiente();
  });
}

if (!window._anexosEvtLigado) {
  window._anexosEvtLigado = true;
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-a]');
    if (!btn) return;
    const acao = btn.dataset.a;
    if (acao === 'addAnexo') {
      e.preventDefault();
      escolherAnexoParaTarefa(btn.dataset.id);
    } else if (acao === 'verAnexo') {
      e.preventDefault();
      abrirModalAnexo(btn.dataset.id);
    } else if (acao === 'delAnexo') {
      e.preventDefault();
      confirmarExcluirAnexo(btn.dataset.id);
    }
  });
}

/* ==========================================================================
   EDIÇÃO DIRETA (INLINE) DA DESCRIÇÃO DA TAREFA
   ========================================================================== */
function htmlDescricaoTarefa(t) {
  const temDesc = Boolean(t.descricao && t.descricao.trim());
  return `<p class="dcard-desc editable-desc ${temDesc ? '' : 'is-empty'}" data-a="editDesc" data-id="${t.id}" tabindex="0" role="button" title="Clique para ${temDesc ? 'editar' : 'adicionar'} a descrição">${temDesc ? esc(t.descricao) : 'Clique para adicionar uma descrição...'}</p>`;
}

function restaurarTextoDescricao(editor, t) {
  if (!editor || !editor.isConnected) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = htmlDescricaoTarefa(t);
  editor.replaceWith(tmp.firstElementChild);
}

function abrirEditorDescricao(pEl, tarefaId) {
  if (!pEl || !pEl.isConnected) return;
  const t = S.tarefas.find(x => x.id === tarefaId);
  if (!t) return;

  const editor = document.createElement('div');
  editor.className = 'desc-editor';

  const textarea = document.createElement('textarea');
  textarea.rows = 2;
  textarea.placeholder = 'Escreva os detalhes da tarefa...';
  textarea.value = t.descricao || '';

  const bar = document.createElement('div');
  bar.className = 'desc-editor-bar';
  bar.innerHTML = `
    <span class="desc-editor-hint">Ctrl+Enter salva · Esc cancela</span>
    <div class="desc-editor-acts">
      <button type="button" class="btn s" data-desc-act="cancelar">Cancelar</button>
      <button type="button" class="btn p s" data-desc-act="salvar">Salvar</button>
    </div>
  `;

  editor.append(textarea, bar);
  pEl.replaceWith(editor);

  const ajustarAltura = () => {
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  };
  ajustarAltura();
  textarea.addEventListener('input', ajustarAltura);

  let finalizado = false;

  const cancelar = () => {
    if (finalizado) return;
    finalizado = true;
    restaurarTextoDescricao(editor, t);
  };

  const salvar = async () => {
    if (finalizado) return;
    finalizado = true;
    const novoValor = textarea.value.trim();
    const mudou = novoValor !== (t.descricao || '').trim();
    t.descricao = novoValor;
    restaurarTextoDescricao(editor, t);
    if (mudou) await IDB.salvar('tarefas', t);
  };

  /* Impede que o clique em Salvar/Cancelar dispare blur antes da ação */
  editor.addEventListener('mousedown', e => {
    if (e.target !== textarea) e.preventDefault();
  });

  bar.addEventListener('click', e => {
    const btn = e.target.closest('[data-desc-act]');
    if (!btn) return;
    if (btn.dataset.descAct === 'cancelar') cancelar();
    else if (btn.dataset.descAct === 'salvar') salvar();
  });

  textarea.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelar();
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      salvar();
    }
  });

  textarea.addEventListener('blur', e => {
    if (e.relatedTarget && editor.contains(e.relatedTarget)) return;
    salvar();
  });

  textarea.focus();
  const fim = textarea.value.length;
  textarea.setSelectionRange(fim, fim);
}

if (!window._editDescEvtLigado) {
  window._editDescEvtLigado = true;
  document.addEventListener('click', e => {
    const pEl = e.target.closest('[data-a="editDesc"]');
    if (!pEl) return;
    e.preventDefault();
    abrirEditorDescricao(pEl, pEl.dataset.id);
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const pEl = e.target.closest('.editable-desc');
    if (!pEl) return;
    e.preventDefault();
    abrirEditorDescricao(pEl, pEl.dataset.id);
  });
}


/* ==========================================================================
   3. EVENTOS DE BUSCA E FORMULÁRIO RÁPIDO DE TAREFA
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
   4. TELA: AMBIENTE DO PROJETO ATIVO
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
      <div class="crumb-links"><a href="#/projetos">Meus Projetos</a></div>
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
