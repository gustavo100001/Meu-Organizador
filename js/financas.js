"use strict";
window.V = window.V || {};

const MESES_PT = [
  ['01', 'Janeiro'],
  ['02', 'Fevereiro'],
  ['03', 'Março'],
  ['04', 'Abril'],
  ['05', 'Maio'],
  ['06', 'Junho'],
  ['07', 'Julho'],
  ['08', 'Agosto'],
  ['09', 'Setembro'],
  ['10', 'Outubro'],
  ['11', 'Novembro'],
  ['12', 'Dezembro']
];

function nomePeriodoPt(fm) {
  const [ano, mes] = fm.split('-');
  const encontrado = MESES_PT.find(([num]) => num === mes);
  return `${encontrado ? encontrado[1] : mes} de ${ano}`;
}

function seletorPeriodo(fm) {
  const [anoStr, mesStr] = fm.split('-');
  const anoSel = Number(anoStr);
  const anoAtual = Number(hoje().slice(0, 4));
  const mesAtual = hoje().slice(0, 7);

  const anoMin = Math.min(anoAtual - 3, anoSel - 1);
  const anoMax = Math.max(anoAtual + 5, anoSel + 1);
  const anos = [];
  for (let a = anoMin; a <= anoMax; a++) anos.push(a);

  const optsMes = MESES_PT
    .map(([num, nome]) => `<option value="${num}" ${num === mesStr ? 'selected' : ''}>${nome}</option>`)
    .join('');

  const optsAno = anos
    .map(a => `<option value="${a}" ${a === anoSel ? 'selected' : ''}>${a}</option>`)
    .join('');

  const btnHoje = fm !== mesAtual
    ? `<button type="button" class="btn s" data-a="mesHoje" title="Voltar para o mês atual">Mês atual</button>`
    : '';

  return `<div class="period-box">
    <div class="period-nav" role="group" aria-label="Selecionar mês e ano">
      <button type="button" data-a="mesAnt" title="Mês anterior" aria-label="Mês anterior">‹</button>
      <select data-a="selMes" aria-label="Mês">${optsMes}</select>
      <span class="period-sep"></span>
      <select data-a="selAno" aria-label="Ano">${optsAno}</select>
      <button type="button" data-a="mesProx" title="Próximo mês" aria-label="Próximo mês">›</button>
    </div>
    ${btnHoje}
  </div>`;
}

/* ==========================================================================
   GERADOR DE PDF DO RESUMO FINANCEIRO MENSAL (100% OFFLINE)
   ========================================================================== */
function paraWinAnsiBytes(str) {
  const mapaExtra = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84,
    0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88,
    0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C,
    0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93,
    0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B,
    0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F
  };
  const bytes = [];
  for (const ch of String(str ?? '')) {
    const code = ch.codePointAt(0);
    if (code <= 0xFF) bytes.push(code);
    else if (mapaExtra[code] !== undefined) bytes.push(mapaExtra[code]);
    else bytes.push(0x3F);
  }
  return new Uint8Array(bytes);
}

function pdfTextoEsc(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ');
}

function medirTextoPdf(str, size, bold) {
  const fator = bold ? 1.05 : 1;
  let w = 0;
  for (const ch of String(str ?? '')) {
    if (ch === ' ') w += 0.28;
    else if ('il.,;:!|\'()'.includes(ch)) w += 0.28;
    else if ('mwMW@%'.includes(ch)) w += 0.82;
    else if (ch >= '0' && ch <= '9') w += 0.56;
    else if (ch >= 'A' && ch <= 'Z') w += 0.67;
    else w += 0.52;
  }
  return w * size * fator;
}

function ajustarTextoPdf(str, maxW, size, bold) {
  let txt = String(str ?? '').trim();
  if (!maxW || medirTextoPdf(txt, size, bold) <= maxW) return txt;
  while (txt.length > 1 && medirTextoPdf(txt + '...', size, bold) > maxW) {
    txt = txt.slice(0, -1);
  }
  return txt + '...';
}

function criarConstrutorPdf(tituloCabecalho) {
  const W = 595.28;
  const H = 841.89;
  const ML = 42;
  const MR = 42;
  const CW = W - ML - MR;
  const pages = [];
  let ops = [];
  let y = 46;

  const novaPagina = (continuacao = false) => {
    if (ops.length) pages.push(ops.join('\n'));
    ops = [];
    y = 46;
    if (continuacao) {
      texto(tituloCabecalho + ' (continuação)', ML, y, { size: 9, color: [0.42, 0.45, 0.5] });
      y += 14;
      linha(ML, y, W - MR, y, [0.85, 0.87, 0.9], 0.6);
      y += 14;
    }
  };

  const verificarEspaco = h => {
    if (y + h > H - 46) novaPagina(true);
  };

  const retangulo = (x, yTop, w, h, fillRgb, strokeRgb) => {
    const yb = H - yTop - h;
    if (fillRgb) ops.push(`${fillRgb.join(' ')} rg`);
    if (strokeRgb) ops.push(`${strokeRgb.join(' ')} RG 0.7 w`);
    const op = fillRgb && strokeRgb ? 'B' : fillRgb ? 'f' : 'S';
    ops.push(`${x.toFixed(2)} ${yb.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${op}`);
  };

  const linha = (x1, y1, x2, y2, strokeRgb = [0.85, 0.87, 0.9], lw = 0.7) => {
    ops.push(`${strokeRgb.join(' ')} RG ${lw} w ${(x1).toFixed(2)} ${(H - y1).toFixed(2)} m ${(x2).toFixed(2)} ${(H - y2).toFixed(2)} l S`);
  };

  const texto = (str, x, yTop, opt = {}) => {
    const size = opt.size || 10;
    const bold = Boolean(opt.bold);
    const color = opt.color || [0.1, 0.12, 0.16];
    const clean = ajustarTextoPdf(str, opt.maxW, size, bold);
    let drawX = x;
    if (opt.align === 'right') {
      drawX = x - medirTextoPdf(clean, size, bold);
    }
    const drawY = H - yTop - size * 0.82;
    ops.push(`BT ${bold ? '/F2' : '/F1'} ${size} Tf ${color.join(' ')} rg ${drawX.toFixed(2)} ${drawY.toFixed(2)} Td (${pdfTextoEsc(clean)}) Tj ET`);
  };

  const gerarBytes = () => {
    if (ops.length) pages.push(ops.join('\n'));
    const objs = [];
    const addObj = body => {
      objs.push(body);
      return objs.length;
    };

    const idCatalog = addObj('');
    const idPages = addObj('');
    const idFontReg = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const idFontBold = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds = [];
    pages.forEach(content => {
      const streamBytes = paraWinAnsiBytes(content);
      const idContent = addObj(`<< /Length ${streamBytes.length} >>\nstream\n${content}\nendstream`);
      const idPage = addObj(`<< /Type /Page /Parent ${idPages} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${idFontReg} 0 R /F2 ${idFontBold} 0 R >> >> /Contents ${idContent} 0 R >>`);
      pageIds.push(idPage);
    });

    objs[idCatalog - 1] = `<< /Type /Catalog /Pages ${idPages} 0 R >>`;
    objs[idPages - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    const chunks = [];
    let total = 0;
    const push = s => {
      const b = paraWinAnsiBytes(s);
      chunks.push(b);
      total += b.length;
    };

    push('%PDF-1.4\n');
    const offsets = [0];
    objs.forEach((body, idx) => {
      offsets[idx + 1] = total;
      push(`${idx + 1} 0 obj\n${body}\nendobj\n`);
    });

    const xrefPos = total;
    push(`xref\n0 ${objs.length + 1}\n`);
    push('0000000000 65535 f \n');
    for (let i = 1; i <= objs.length; i++) {
      push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    push(`trailer\n<< /Size ${objs.length + 1} /Root ${idCatalog} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

    const out = new Uint8Array(total);
    let pos = 0;
    chunks.forEach(b => {
      out.set(b, pos);
      pos += b.length;
    });
    return out;
  };

  return {
    W, ML, MR, CW,
    getY: () => y,
    setY: v => { y = v; },
    addY: v => { y += v; },
    novaPagina,
    verificarEspaco,
    retangulo,
    linha,
    texto,
    gerarBytes
  };
}

function gerarPdfFinancasMes() {
  const m = ui.fm;
  const f = fin();
  const periodo = nomePeriodoPt(m);
  const doc = criarConstrutorPdf(`Meu Organizador · Finanças (${periodo})`);
  doc.novaPagina(false);

  const { ML, W, MR, CW } = doc;

  /* Cabeçalho principal */
  doc.retangulo(ML, doc.getY(), CW, 56, [0.95, 0.97, 1], [0.84, 0.88, 0.95]);
  doc.texto('Meu Organizador · Resumo Financeiro', ML + 14, doc.getY() + 12, { size: 15, bold: true, color: [0.09, 0.13, 0.22] });
  doc.texto(`Período: ${periodo}   ·   Emitido em ${fd(hoje())}`, ML + 14, doc.getY() + 33, { size: 9.5, color: [0.38, 0.43, 0.52] });
  doc.addY(68);

  /* 4 cartões de indicadores */
  const gap = 8;
  const cardW = (CW - gap * 3) / 4;
  const cards = [
    { lbl: 'GANHOS', val: brl(f.R), cor: [0.08, 0.5, 0.24] },
    { lbl: 'GASTOS PAGOS', val: brl(f.D), cor: [0.75, 0.15, 0.15] },
    { lbl: 'SALDO DO MÊS', val: brl(f.saldo), cor: f.saldo >= 0 ? [0.09, 0.13, 0.22] : [0.75, 0.15, 0.15] },
    { lbl: 'CONTAS PENDENTES', val: String(f.pend.length), cor: [0.7, 0.35, 0.04] }
  ];

  cards.forEach((c, idx) => {
    const cx = ML + idx * (cardW + gap);
    doc.retangulo(cx, doc.getY(), cardW, 48, [0.98, 0.98, 0.99], [0.86, 0.88, 0.91]);
    doc.texto(c.lbl, cx + 10, doc.getY() + 10, { size: 7.5, bold: true, color: [0.42, 0.46, 0.54], maxW: cardW - 16 });
    doc.texto(c.val, cx + 10, doc.getY() + 25, { size: 11.5, bold: true, color: c.cor, maxW: cardW - 16 });
  });
  doc.addY(62);

  /* Seção 1: Gastos por categoria */
  doc.verificarEspaco(44);
  doc.texto('Gastos por categoria', ML, doc.getY(), { size: 12, bold: true });
  doc.addY(18);

  if (f.cats.length) {
    f.cats.forEach(([cat, val]) => {
      doc.verificarEspaco(22);
      const pct = f.D > 0 ? Math.round((val / f.D) * 100) : 0;
      doc.texto(cat, ML + 4, doc.getY() + 3, { size: 9.5, maxW: CW - 130 });
      doc.texto(`${brl(val)} (${pct}%)`, W - MR - 4, doc.getY() + 3, { size: 9.5, bold: true, align: 'right' });
      doc.linha(ML, doc.getY() + 18, W - MR, doc.getY() + 18, [0.91, 0.92, 0.95], 0.5);
      doc.addY(21);
    });
  } else {
    doc.texto('Nenhum gasto pago registrado neste mês.', ML + 4, doc.getY() + 2, { size: 9.5, color: [0.45, 0.48, 0.54] });
    doc.addY(20);
  }
  doc.addY(10);

  /* Seção 2: Ganhos do mês */
  const ganhosMes = S.receitas
    .filter(r => r.data && r.data.startsWith(m))
    .sort((a, b) => a.data.localeCompare(b.data));

  doc.verificarEspaco(44);
  doc.texto(`Ganhos do mês (${ganhosMes.length})`, ML, doc.getY(), { size: 12, bold: true });
  doc.addY(18);

  if (ganhosMes.length) {
    ganhosMes.forEach(r => {
      doc.verificarEspaco(22);
      doc.texto(`${fd(r.data)}  ·  ${r.descricao}`, ML + 4, doc.getY() + 3, { size: 9.5, maxW: CW - 180 });
      doc.texto(r.categoria || '', W - MR - 95, doc.getY() + 3, { size: 8.5, color: [0.42, 0.46, 0.54], align: 'right', maxW: 85 });
      doc.texto(brl(r.valor), W - MR - 4, doc.getY() + 3, { size: 9.5, bold: true, color: [0.08, 0.5, 0.24], align: 'right' });
      doc.linha(ML, doc.getY() + 18, W - MR, doc.getY() + 18, [0.91, 0.92, 0.95], 0.5);
      doc.addY(21);
    });
  } else {
    doc.texto('Nenhum ganho registrado neste mês.', ML + 4, doc.getY() + 2, { size: 9.5, color: [0.45, 0.48, 0.54] });
    doc.addY(20);
  }
  doc.addY(10);

  /* Seção 3: Gastos pagos do mês (avulsos + contas pagas + parcelas pagas) */
  const gastosPagos = [
    ...S.despesas
      .filter(d => d.data && d.data.startsWith(m))
      .map(d => ({
        data: d.data,
        titulo: d.descricao,
        detalhe: [d.categoria, d.forma].filter(Boolean).join(' · '),
        valor: d.valor
      })),
    ...S.contas
      .filter(c => c.pago && c.pago.startsWith(m))
      .map(c => ({
        data: c.pago,
        titulo: c.nome,
        detalhe: `${c.categoria || 'Conta'} · Paga`,
        valor: c.valor
      })),
    ...S.compras.flatMap(c =>
      (c.parcelas || [])
        .filter(p => p.pago && p.pago.startsWith(m))
        .map(p => ({
          data: p.pago,
          titulo: `${c.nome} (${p.n}/${c.n})`,
          detalhe: [c.categoria || 'Parcelamento', c.forma].filter(Boolean).join(' · '),
          valor: p.valor
        }))
    )
  ].sort((a, b) => (a.data || '').localeCompare(b.data || ''));

  doc.verificarEspaco(44);
  doc.texto(`Gastos pagos no mês (${gastosPagos.length})`, ML, doc.getY(), { size: 12, bold: true });
  doc.addY(18);

  if (gastosPagos.length) {
    gastosPagos.forEach(g => {
      doc.verificarEspaco(22);
      doc.texto(`${fd(g.data)}  ·  ${g.titulo}`, ML + 4, doc.getY() + 3, { size: 9.5, maxW: CW - 195 });
      doc.texto(g.detalhe, W - MR - 95, doc.getY() + 3, { size: 8.5, color: [0.42, 0.46, 0.54], align: 'right', maxW: 95 });
      doc.texto(brl(g.valor), W - MR - 4, doc.getY() + 3, { size: 9.5, bold: true, color: [0.75, 0.15, 0.15], align: 'right' });
      doc.linha(ML, doc.getY() + 18, W - MR, doc.getY() + 18, [0.91, 0.92, 0.95], 0.5);
      doc.addY(21);
    });
  } else {
    doc.texto('Nenhum gasto pago registrado neste mês.', ML + 4, doc.getY() + 2, { size: 9.5, color: [0.45, 0.48, 0.54] });
    doc.addY(20);
  }
  doc.addY(10);

  /* Seção 4: Pendências do mês (contas e parcelas em aberto) */
  const pendenciasMes = [
    ...f.pend.map(c => ({
      venc: c.venc,
      titulo: c.nome,
      status: dias(c.venc) < 0 ? 'Atrasada' : 'Pendente',
      valor: c.valor
    })),
    ...S.compras.flatMap(c =>
      (c.parcelas || [])
        .filter(p => !p.pago && p.venc && p.venc.startsWith(m))
        .map(p => ({
          venc: p.venc,
          titulo: `${c.nome} (Parcela ${p.n}/${c.n})`,
          status: dias(p.venc) < 0 ? 'Atrasada' : 'Pendente',
          valor: p.valor
        }))
    )
  ].sort((a, b) => (a.venc || '').localeCompare(b.venc || ''));

  if (pendenciasMes.length) {
    doc.verificarEspaco(44);
    doc.texto(`Contas e parcelas pendentes no mês (${pendenciasMes.length})`, ML, doc.getY(), { size: 12, bold: true });
    doc.addY(18);

    pendenciasMes.forEach(p => {
      doc.verificarEspaco(22);
      doc.texto(`Venc. ${fd(p.venc)}  ·  ${p.titulo}`, ML + 4, doc.getY() + 3, { size: 9.5, maxW: CW - 180 });
      doc.texto(p.status, W - MR - 95, doc.getY() + 3, { size: 8.5, bold: true, color: [0.7, 0.35, 0.04], align: 'right' });
      doc.texto(brl(p.valor), W - MR - 4, doc.getY() + 3, { size: 9.5, bold: true, align: 'right' });
      doc.linha(ML, doc.getY() + 18, W - MR, doc.getY() + 18, [0.91, 0.92, 0.95], 0.5);
      doc.addY(21);
    });
  }

  const pdfBytes = doc.gerarBytes();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `financas-${m}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

V.financas = function () {
  const f = fin();
  const m = ui.fm;

  const abasPrincipais = [
    ['receitas', 'Ganhos', '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>'],
    ['despesas', 'Gastos', '<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>']
  ];

  const abasSecundarias = [
    ['resumo', 'Resumo'],
    ['contas', 'Contas a pagar'],
    ['parcelas', 'Parcelamentos']
  ];

  const head = `
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
      ${seletorPeriodo(m)}
    </div>
    <div class="fin-nav">
      <div class="fin-nav-main">
        ${abasPrincipais.map(([k, l, svg]) => `
          <button type="button" class="fin-btn-main ${ui.ft === k ? 'on' : ''}" data-a="set" data-k="ft" data-v="${k}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg}</svg>
            <span>${l}</span>
          </button>
        `).join('')}
      </div>
      <div class="fin-nav-sub">
        ${abasSecundarias.map(([k, l]) => `
          <button type="button" class="fin-btn-sub ${ui.ft === k ? 'on' : ''}" data-a="set" data-k="ft" data-v="${k}">${l}</button>
        `).join('')}
      </div>
    </div>
  `;

  let b = '';

  /* --- ABA 1: RESUMO MENSAL --- */
  if (ui.ft === 'resumo') {
    const mx = f.cats[0] ? f.cats[0][1] : 1;
    const iconePdf = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
    b = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
      <span class="m">Resumo de <b>${esc(nomePeriodoPt(m))}</b></span>
      <button type="button" class="btn p s" data-a="baixarPdfFin">${iconePdf} Baixar PDF do mês</button>
    </div>
    <div class="g4">${kpi('Ganhos', `<span style="color:var(--ok)">${brl(f.R)}</span>`)}${kpi('Gastos', `<span style="color:var(--er)">${brl(f.D)}</span>`)}${kpi('Saldo do Mês', brl(f.saldo))}${kpi('Contas Pendentes', f.pend.length)}</div>
    <h2>Gastos por categoria</h2>
    <div class="c">${f.cats.length ? f.cats.map(([c, v]) => `<div style="margin-bottom:12px"><div class="row" style="border:0;padding:0"><div class="grow">${esc(c)}</div><b>${brl(v)}</b></div>${bar(Math.round(v / mx * 100))}</div>`).join('') : '<span class="m">Nenhum gasto pago neste mês.</span>'}</div>
    <p class="m" style="margin-top:10px">Contas e parcelas só entram nos gastos depois de marcadas como pagas.</p>`;
  }

  /* --- ABA 2: GANHOS --- */
  if (ui.ft === 'receitas') {
    const L = S.receitas.filter(x => x.data && x.data.startsWith(m)).sort((a, b) => b.data.localeCompare(a.data));
    b = `<div style="margin-bottom:14px">${btnNovo('receita', 'Novo ganho')}</div>` +
      (L.length
        ? `<div class="c">${L.map(x => `<div class="row"><div class="grow"><div class="t">${esc(x.descricao)}</div><div class="m">${fd(x.data)} · ${esc(x.categoria)}</div></div><b>${brl(x.valor)}</b><button class="btn s" data-a="edit" data-t="receita" data-id="${x.id}">Editar</button><button class="btn s d" data-a="del" data-t="receita" data-id="${x.id}" title="Excluir">${ico('x', 14)}</button></div>`).join('')}</div>`
        : vazio('Nenhum lançamento neste mês.', 'financas'));
  }

  /* --- ABA 3: GASTOS (AVULSOS + PARCELAS DO MÊS) --- */
  if (ui.ft === 'despesas') {
    const avulsas = S.despesas
      .filter(x => x.data && x.data.startsWith(m))
      .map(x => ({
        tipo: 'avulsa',
        ordem: x.data,
        html: `<div class="row">
          <div class="grow">
            <div class="t">${esc(x.descricao)}</div>
            <div class="m">${fd(x.data)} · ${esc(x.categoria)}${x.forma ? ' · ' + esc(x.forma) : ''}</div>
          </div>
          <b>${brl(x.valor)}</b>
          <button class="btn s" data-a="edit" data-t="despesa" data-id="${x.id}">Editar</button>
          <button class="btn s d" data-a="del" data-t="despesa" data-id="${x.id}" title="Excluir">${ico('x', 14)}</button>
        </div>`
      }));

    const parceladas = [];
    S.compras.forEach(c => {
      (c.parcelas || []).forEach(p => {
        if ((p.venc && p.venc.startsWith(m)) || (p.pago && p.pago.startsWith(m))) {
          const d = dias(p.venc);
          const st = p.pago ? ['ok', 'Paga'] : d < 0 ? ['late', 'Atrasada'] : ['soon', 'Pendente'];
          parceladas.push({
            tipo: 'parcela',
            ordem: p.venc || p.pago,
            html: `<div class="row">
              <div class="grow">
                <div class="t">${esc(c.nome)} <span class="tag mut">Parcela ${p.n}/${c.n}</span></div>
                <div class="m">Venc. ${fd(p.venc)}${p.pago ? ' · paga em ' + fd(p.pago) : ''}${c.categoria ? ' · ' + esc(c.categoria) : ''}${c.forma ? ' · ' + esc(c.forma) : ''}</div>
              </div>
              <span class="tag ${st[0]}">${st[1]}</span>
              <b>${brl(p.valor)}</b>
              <button class="btn s" data-a="pagarp" data-id="${c.id}" data-x="${p.n}">${p.pago ? 'Desfazer' : 'Pagar'}</button>
            </div>`
          });
        }
      });
    });

    const L = [...avulsas, ...parceladas].sort((a, b) => (b.ordem || '').localeCompare(a.ordem || ''));
    b = `<div style="margin-bottom:14px">${btnNovo('despesa', 'Novo gasto')}</div>` +
      (L.length
        ? `<div class="c">${L.map(item => item.html).join('')}</div>`
        : vazio('Nenhum lançamento neste mês.', 'financas'));
  }

  /* --- ABA 4: CONTAS A PAGAR --- */
  if (ui.ft === 'contas') {
    const L = [...S.contas].sort((a, b) => (!!a.pago) - (!!b.pago) || (a.venc || '').localeCompare(b.venc || ''));
    b = `<div style="margin-bottom:14px">${btnNovo('conta', 'Nova conta')}</div>` +
      (L.length
        ? `<div class="c">${L.map(c => {
            const d = dias(c.venc);
            const st = c.pago ? ['ok', 'Paga'] : d < 0 ? ['late', 'Atrasada'] : ['soon', 'Pendente'];
            return `<div class="row"><div class="grow"><div class="t">${esc(c.nome)}</div><div class="m">Vence ${fd(c.venc)}${c.pago ? ' · paga em ' + fd(c.pago) : ''}</div></div><span class="tag ${st[0]}">${st[1]}</span><b>${brl(c.valor)}</b><button class="btn s" data-a="pagar" data-id="${c.id}">${c.pago ? 'Desfazer' : 'Pagar'}</button><button class="btn s" data-a="edit" data-t="conta" data-id="${c.id}">Editar</button><button class="btn s d" data-a="del" data-t="conta" data-id="${c.id}" title="Excluir">${ico('x', 14)}</button></div>`;
          }).join('')}</div>`
        : vazio('Nenhuma conta cadastrada.', 'financas'));
  }

  /* --- ABA 5: COMPRAS PARCELADAS --- */
  if (ui.ft === 'parcelas') {
    b = `<div style="margin-bottom:14px">${btnNovo('compra', 'Nova compra parcelada')}</div>` +
      (S.compras.length
        ? S.compras.map(c => {
            const ps = c.parcelas || [];
            const pg = ps.filter(p => p.pago);
            const rest = ps.filter(p => !p.pago);
            const prox = rest[0];
            const vp = pg.reduce((a, p) => a + p.valor, 0);
            const detalhes = [
              `Total ${brl(c.total)}`,
              `${c.n} ${c.n === 1 ? 'parcela' : 'parcelas'}`,
              c.forma ? esc(c.forma) : '',
              c.categoria ? esc(c.categoria) : ''
            ].filter(Boolean).join(' · ');

            return `<div class="dcard">
              <div class="dcard-top">
                <div><div class="t">${esc(c.nome)}</div><div class="m">${detalhes}</div></div>
                <button class="btn s d" data-a="del" data-t="compra" data-id="${c.id}" title="Excluir">${ico('x', 14)}</button>
              </div>
              ${bar(c.n ? Math.round(pg.length / c.n * 100) : 0)}
              <div class="m">Pago ${brl(vp)} (${pg.length}/${c.n}) · Falta ${brl(c.total - vp)}${prox ? ' · Próxima: ' + fd(prox.venc) : ' · Quitada'}</div>
              <details style="margin-top:10px"><summary class="m" style="cursor:pointer">Ver parcelas</summary>${ps.map(p => `<div class="row"><div class="grow">Parcela ${p.n}/${c.n} · ${fd(p.venc)}</div><b>${brl(p.valor)}</b><button class="btn s" data-a="pagarp" data-id="${c.id}" data-x="${p.n}">${p.pago ? 'Desfazer' : 'Pagar'}</button></div>`).join('')}</details>
            </div>`;
          }).join('')
        : vazio('Nenhuma compra parcelada.', 'financas'));
  }

  return head + b;
};
