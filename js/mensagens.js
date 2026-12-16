"use strict";
window.V = window.V || {};

const ChatUsuario = {
  lista: [],
  carregando: false,
  erro: '',
  ultimoResumo: '',
  timerPoll: null,

  formatarHora(ms) {
    const d = new Date(ms);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' +
      d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  },

  async carregar(silencioso = false) {
    if (this.carregando) return;
    this.carregando = true;
    if (!silencioso) this.erro = '';

    try {
      const res = await fetch('/api/mensagens?device_id=' + encodeURIComponent(Rede.getDeviceId()));
      const data = await res.json();
      if (data.ok) {
        this.lista = data.mensagens || [];
        this.erro = '';
        if (Rede.naoLidas > 0) {
          Rede.naoLidas = 0;
          const badge = document.querySelector('.nav-badge');
          if (badge) badge.remove();
        }
      } else if (!silencioso) {
        this.erro = data.erro || 'Não foi possível carregar as mensagens.';
      }
    } catch (e) {
      if (!silencioso) {
        this.erro = 'Você está offline. Conecte-se à internet para enviar ou ler mensagens.';
      }
    } finally {
      this.carregando = false;
      this.atualizarListaDom(silencioso);
    }
  },

  atualizarListaDom(silencioso = false) {
    const box = $('#chat-user-list');
    if (!box) return;

    if (this.carregando && !this.lista.length) {
      box.innerHTML = `<p class="m">Carregando mensagens...</p>`;
      return;
    }
    if (this.erro && !this.lista.length) {
      box.innerHTML = `<p class="m" style="color:var(--er)">${esc(this.erro)}</p>`;
      return;
    }
    if (!this.lista.length) {
      if (this.ultimoResumo !== 'vazio') {
        this.ultimoResumo = 'vazio';
        box.innerHTML = `<p class="m">Nenhuma mensagem ainda. Envie abaixo sua dúvida, sugestão ou relato de problema.</p>`;
      }
      return;
    }

    const novoResumo = this.lista.map(m => m.id).join(',');
    if (silencioso && novoResumo === this.ultimoResumo) return;
    this.ultimoResumo = novoResumo;

    box.innerHTML = this.lista.map(m => {
      const ehUser = m.remetente === 'user';
      return `<div class="chat-msg ${ehUser ? 'me' : 'sup'}">
        <div class="chat-bubble">
          <div class="chat-author">${ehUser ? esc(Rede.getNome() || 'Você') : 'Suporte'}</div>
          <div style="white-space:pre-line">${esc(m.texto)}</div>
          <div class="chat-time">${this.formatarHora(m.criado_em)}</div>
        </div>
      </div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  },

  iniciarAutoAtualizacao() {
    if (this.timerPoll) clearInterval(this.timerPoll);
    this.timerPoll = setInterval(() => {
      if (location.hash.slice(2) !== 'mensagens') {
        clearInterval(this.timerPoll);
        this.timerPoll = null;
        return;
      }
      if (document.visibilityState === 'visible') {
        this.carregar(true);
      }
    }, 4000);
  }
};

function ligarEventosMensagens() {
  ChatUsuario.ultimoResumo = '';
  ChatUsuario.carregar(false);
  ChatUsuario.iniciarAutoAtualizacao();

  const form = $('#f-chat-user');
  if (form) {
    form.onsubmit = async e => {
      e.preventDefault();
      const inp = form.querySelector('textarea');
      const texto = inp.value.trim();
      if (!texto) return;

      const btn = form.querySelector('button');
      btn.disabled = true;
      try {
        const res = await fetch('/api/mensagens', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            device_id: Rede.getDeviceId(),
            nome: Rede.getNome() || 'Usuário',
            texto
          })
        });
        const data = await res.json();
        if (data.ok) {
          inp.value = '';
          await ChatUsuario.carregar(false);
        } else {
          aviso(data.erro || 'Erro ao enviar mensagem.');
        }
      } catch (err) {
        aviso('Sem conexão com a internet para enviar a mensagem.');
      } finally {
        btn.disabled = false;
      }
    };
  }
}

V.mensagens = function () {
  return `
    <div style="margin-bottom:12px">
      <a href="#/config" class="btn s">← Voltar para Ajustes</a>
    </div>
    <div class="c">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
        <div>
          <div class="t">Dúvidas e Suporte</div>
          <div class="m">Enviando como <b>${esc(Rede.getNome() || 'Usuário')}</b></div>
        </div>
        <button type="button" class="btn s" data-a="atualizarChat">Atualizar</button>
      </div>

      <div id="chat-user-list" class="chat-box"></div>

      <form id="f-chat-user" style="margin-top:12px">
        <textarea rows="3" required maxlength="1500" placeholder="Escreva sua dúvida, sugestão ou relato de problema..."></textarea>
        <div class="acts" style="margin-top:8px">
          <button class="btn p">Enviar mensagem</button>
        </div>
      </form>
    </div>
  `;
};
