"use strict";
window.V = window.V || {};

/* ==========================================================================
   TELA: MEUS PROJETOS (LISTAGEM, FILTROS E SELEÇÃO DO AMBIENTE)
   ========================================================================== */
V.projetos = function () {
  const L = S.projetos.filter(p => (p.status || 'ativo') === ui.pf);
  const ativoId = getProjAtivoId();
  const ch = [['ativo', 'Ativos'], ['arquivado', 'Arquivados']]
    .map(([k, l]) => `<button class="chip ${ui.pf === k ? 'on' : ''}" data-a="set" data-k="pf" data-v="${k}">${l}</button>`)
    .join('');

  return `<div class="top"><div class="chips">${ch}</div>${btnNovo('projeto', 'Novo projeto')}</div>` +
    (L.length
      ? `<div class="g2">${L.map(p => {
          const ts = tarefasDeProj(p.id);
          const pc = pctProj(p.id);
          const ehAtivo = p.id === ativoId;
          return `<div class="pcard ${ehAtivo ? 'ativo' : ''}" data-a="abrirProj" data-id="${p.id}">
            <div>
              <div class="dcard-top">
                <div class="dcard-meta">
                  <span class="tag mut">${esc(p.categoria || 'Pessoal')}</span>
                  ${ehAtivo ? '<span class="tag">Em uso</span>' : ''}
                  ${p.prazo ? `<span>até ${fd(p.prazo)}</span>` : ''}
                </div>
                <div class="dcard-acts">
                  <button class="btn s" data-a="edit" data-t="projeto" data-id="${p.id}">Editar</button>
                  <button class="btn s d" data-a="del" data-t="projeto" data-id="${p.id}" title="Excluir">${ico('x', 14)}</button>
                </div>
              </div>
              <div class="dcard-title" style="font-size:18px;margin-top:4px">${esc(p.nome)}</div>
              ${p.descricao ? `<p class="m" style="margin:4px 0 8px">${esc(p.descricao)}</p>` : ''}
            </div>
            <div style="margin-top:8px">
              ${bar(pc)}
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
                <span class="m">${pc}% · ${ts.length} tarefa(s)</span>
                <span style="font-size:13px;font-weight:600;color:var(--actx)">Entrar →</span>
              </div>
            </div>
          </div>`;
        }).join('')}</div>`
      : vazio(
          ui.pf === 'ativo'
            ? 'Crie seu primeiro projeto para escolher onde quer trabalhar (ex.: Estudos, Casa, Viagem).'
            : 'Nenhum projeto arquivado.',
          'projetos'
        ));
};