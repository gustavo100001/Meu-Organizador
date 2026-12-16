"use strict";

const Rede = {
  naoLidas: 0,
  timerHeartbeat: null,

  getDeviceId() {
    let id = '';
    try { id = localStorage.getItem('meu_org_device_id') || ''; } catch (e) {}
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : 'dev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));
      try { localStorage.setItem('meu_org_device_id', id); } catch (e) {}
    }
    return id;
  },

  getNome() {
    try { return (localStorage.getItem('meu_org_nome') || '').trim(); } catch (e) { return ''; }
  },

  setNomeLocal(nome) {
    try { localStorage.setItem('meu_org_nome', nome.trim()); } catch (e) {}
  },

  detectarPlataforma() {
    const ua = navigator.userAgent || '';
    if (/android/i.test(ua)) return 'Android';
    if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone / iPad';
    if (/windows/i.test(ua)) return 'Windows';
    if (/macintosh|mac os/i.test(ua)) return 'Mac';
    if (/linux/i.test(ua)) return 'Linux';
    return 'Navegador';
  },

  pedirNomeInicial() {
    const m = $('#modal');
    if (!m) return;
    m.innerHTML = `<div class="box" style="max-width:400px">
      <h3>Bem-vindo ao Meu Organizador</h3>
      <p class="m" style="margin-bottom:12px">Como este é o primeiro acesso neste aparelho, digite seu nome para identificação:</p>
      <form id="f-primeiro-nome">
        <label>Seu nome *</label>
        <input name="nome" required maxlength="60" placeholder="Ex.: Gustavo, Mariana..." autofocus>
        <div class="acts" style="margin-top:14px">
          <button class="btn p">Começar a usar</button>
        </div>
      </form>
    </div>`;
    m.classList.add('on');

    const form = $('#f-primeiro-nome');
    form.onsubmit = async e => {
      e.preventDefault();
      const nome = new FormData(form).get('nome').trim();
      if (!nome) return;
      this.setNomeLocal(nome);
      fechar();
      if (typeof render === 'function') render();
      await this.sincronizar();
    };
  },

  abrirModalEditarNome() {
    const atual = this.getNome();
    const m = $('#modal');
    if (!m) return;
    m.innerHTML = `<div class="box" style="max-width:400px">
      <h3>Alterar nome do usuário</h3>
      <form id="f-editar-nome">
        <label>Nome do usuário *</label>
        <input name="nome" required maxlength="60" value="${esc(atual)}">
        <div class="acts" style="margin-top:14px">
          <button type="button" class="btn" data-a="fechar">Cancelar</button>
          <button class="btn p">Salvar nome</button>
        </div>
      </form>
    </div>`;
    m.classList.add('on');

    const form = $('#f-editar-nome');
    form.onsubmit = async e => {
      e.preventDefault();
      const novoNome = new FormData(form).get('nome').trim();
      if (!novoNome) return;
      this.setNomeLocal(novoNome);
      fechar();
      if (typeof render === 'function') render();
      try {
        await fetch('/api/device/nome', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            device_id: this.getDeviceId(),
            nome: novoNome,
            plataforma: this.detectarPlataforma()
          })
        });
      } catch (err) {}
    };
  },

  exibirAvisoUnico(avisoObj) {
    if (!avisoObj || !avisoObj.id) return;
    let vistosLocais = [];
    try { vistosLocais = JSON.parse(localStorage.getItem('meu_org_avisos_vistos') || '[]'); } catch (e) {}
    if (vistosLocais.includes(avisoObj.id)) return;

    const m = $('#modal');
    if (!m || m.classList.contains('on')) return;

    m.innerHTML = `<div class="box aviso-unico-box" style="max-width:440px">
      <div class="aviso-unico-tag">Comunicado</div>
      <h3 style="margin-top:8px">${esc(avisoObj.titulo)}</h3>
      <p style="white-space:pre-line;line-height:1.5;margin:10px 0 18px">${esc(avisoObj.mensagem)}</p>
      <div class="acts">
        <button type="button" class="btn p" id="btn-ok-aviso-unico">Entendi</button>
      </div>
    </div>`;
    m.classList.add('on');

    $('#btn-ok-aviso-unico').onclick = async () => {
      vistosLocais.push(avisoObj.id);
      try { localStorage.setItem('meu_org_avisos_vistos', JSON.stringify(vistosLocais.slice(-50))); } catch (e) {}
      fechar();
      try {
        await fetch('/api/aviso/visto', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            aviso_id: avisoObj.id,
            device_id: this.getDeviceId()
          })
        });
      } catch (err) {}
    };
  },

  async sincronizar() {
    const nome = this.getNome();
    if (!nome) return;
    try {
      const res = await fetch('/api/device/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: this.getDeviceId(),
          nome,
          plataforma: this.detectarPlataforma()
        })
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok) return;

      const antes = this.naoLidas;
      this.naoLidas = Number(data.nao_lidas || 0);
      if (antes !== this.naoLidas && typeof render === 'function') {
        render();
      }
      if (data.aviso_unico) {
        this.exibirAvisoUnico(data.aviso_unico);
      }
    } catch (e) {
      // Sem internet: segue operando offline normalmente
    }
  },

  iniciar() {
    this.getDeviceId();
    const nome = this.getNome();
    if (!nome && location.hash.slice(2) !== 'admin') {
      this.pedirNomeInicial();
    } else {
      this.sincronizar();
    }

    if (this.timerHeartbeat) clearInterval(this.timerHeartbeat);
    this.timerHeartbeat = setInterval(() => {
      if (document.visibilityState === 'visible') this.sincronizar();
    }, 12000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.sincronizar();
        if (location.hash.slice(2) === 'mensagens' && typeof ChatUsuario !== 'undefined') {
          ChatUsuario.carregar(true);
        }
      }
    });
  }
};
