"use strict";

/* ==========================================================================
   1. BIBLIOTECA DE ÍCONES SVG (100% EM CONTORNO)
   ========================================================================== */
const SVG = {
  projetos: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
  ambiente: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  financas: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/><circle cx="16.5" cy="14.5" r=".8"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.5" y2="16.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  clip: '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'

};

const ico = (n, sz = 18) =>
  `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n] || ''}</svg>`;

/* ==========================================================================
   2. MODOS DE EXIBIÇÃO E PALETA DE CORES DE DESTAQUE
   ========================================================================== */
const TEMAS = {
  light: { nome: 'Claro',      ico: 'sun' },
  dark:  { nome: 'Escuro',     ico: 'moon' },
  azul:  { nome: 'Azul claro', ico: 'droplet' },
  rosa:  { nome: 'Rosa claro', ico: 'heart' }
};

const CORES = {
  azul:       { nome: 'Azul',       l: ['#0969da', '#0969da', '#e6f0fc'], d: ['#1f6feb', '#38bdf8', '#13233a'] },
  rosa_claro: { nome: 'Rosa claro', l: ['#db5a8c', '#c03b70', '#fce8f0'], d: ['#e06c9f', '#f7a8c8', '#361d29'] },
  verde_agua: { nome: 'Verde-água', l: ['#1f7a6d', '#1f7a6d', '#e1f2ef'], d: ['#238678', '#4cc3b0', '#142e2a'] },
  esmeralda:  { nome: 'Esmeralda',  l: ['#1a7f37', '#1a7f37', '#dafbe1'], d: ['#238636', '#3fb950', '#132e1e'] },
  roxo:       { nome: 'Roxo',       l: ['#7c3aed', '#7c3aed', '#f3e8ff'], d: ['#8957e5', '#bc8cff', '#261a3b'] },
  ambar:      { nome: 'Âmbar',      l: ['#b45309', '#b45309', '#fef3c7'], d: ['#d29922', '#e3b341', '#2e220c'] },
  vermelho:   { nome: 'Vermelho',   l: ['#cf222e', '#cf222e', '#ffebe9'], d: ['#da3633', '#ff7b72', '#36181a'] }
};

/* ==========================================================================
   3. APLICAÇÃO DO TEMA, COR DE DESTAQUE E BARRAS DO SISTEMA (MOBILE/DESKTOP)
   ========================================================================== */
function aplicarAparencia() {
  let tema = null;
  let cor = null;
  let desktop = '0';

  try {
    tema = localStorage.getItem('tema');
    cor = localStorage.getItem('cor_tema');
    desktop = localStorage.getItem('modo_desktop') || '0';

    if (!tema) {
      const jaUsava = Boolean(
        localStorage.getItem('meu_org_device_id') ||
        localStorage.getItem('meu_org_nome') ||
        cor ||
        localStorage.getItem('modo_desktop') ||
        localStorage.getItem('notif_on')
      );
      tema = jaUsava
        ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')
        : 'azul';
      localStorage.setItem('tema', tema);
    }

    if (!cor) {
      cor = 'azul';
      localStorage.setItem('cor_tema', cor);
    }
  } catch (e) {
    tema = tema || 'azul';
    cor = cor || 'azul';
  }

  if (cor === 'verde') cor = 'esmeralda';
  if (cor === 'laranja') cor = 'ambar';

  if (!TEMAS[tema]) tema = 'azul';
  if (!CORES[cor]) cor = 'azul';

  document.documentElement.dataset.theme = tema;
  document.documentElement.dataset.desktop = desktop === '1' ? '1' : '0';

  const pal = CORES[cor][tema === 'dark' ? 'd' : 'l'];
  const r = document.documentElement.style;
  r.setProperty('--ac', pal[0]);
  r.setProperty('--actx', pal[1]);
  r.setProperty('--acs', pal[2]);
  r.colorScheme = tema === 'dark' ? 'dark' : 'light';

  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.remove());
  const metaTheme = document.createElement('meta');
  metaTheme.name = 'theme-color';
  metaTheme.content = pal[0];
  document.head.appendChild(metaTheme);

  let metaScheme = document.querySelector('meta[name="color-scheme"]');
  if (!metaScheme) {
    metaScheme = document.createElement('meta');
    metaScheme.name = 'color-scheme';
    document.head.appendChild(metaScheme);
  let metaTheme = document.querySelector('meta[name="theme-color"]');
  if (!metaTheme) {
    metaTheme = document.createElement('meta');
    metaTheme.name = 'theme-color';
    document.head.appendChild(metaTheme);
  }
  metaTheme.setAttribute('content', pal[0]);

  }
  metaScheme.content = tema === 'dark' ? 'dark' : 'light';
  
}

aplicarAparencia();
