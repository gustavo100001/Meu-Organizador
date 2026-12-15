"use strict";

/* ==========================================================================
   1. ESTADO GLOBAL EM MEMÓRIA E TABELAS DO BANCO
   ========================================================================== */
const STORES = ['projetos', 'tarefas', 'receitas', 'despesas', 'contas', 'compras'];
const S = { projetos: [], tarefas: [], receitas: [], despesas: [], contas: [], compras: [] };
const COL = {
  projeto: 'projetos',
  tarefa: 'tarefas',
  receita: 'receitas',
  despesa: 'despesas',
  conta: 'contas',
  compra: 'compras'
};

/* ==========================================================================
   2. GERENCIADOR DO BANCO LOCAL (INDEXEDDB)
   ========================================================================== */
const IDB = {
  db: null,

  /* --- Abertura e atualização de versão do banco --- */
  abrir() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      let finalizado = false;
      const timer = setTimeout(() => {
        if (!finalizado) { finalizado = true; rej(new Error('timeout')); }
      }, 2000);

      const req = indexedDB.open('meu_organizador_db', 2);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        STORES.forEach(st => {
          if (!db.objectStoreNames.contains(st)) db.createObjectStore(st, { keyPath: 'id' });
        });
      };
      req.onsuccess = () => {
        if (finalizado) return;
        finalizado = true;
        clearTimeout(timer);
        this.db = req.result;
        this.db.onversionchange = () => { this.db.close(); this.db = null; };
        res(this.db);
      };
      req.onerror = () => {
        if (!finalizado) { finalizado = true; clearTimeout(timer); rej(req.error); }
      };
      req.onblocked = () => {
        if (!finalizado) { finalizado = true; clearTimeout(timer); rej(new Error('blocked')); }
      };
    });
  },

  /* ==========================================================================
     3. LEITURA, GRAVAÇÃO E EXCLUSÃO DE REGISTROS
     ========================================================================== */
  async carregarTudo() {
    const db = await this.abrir();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORES, 'readonly');
      STORES.forEach(st => {
        const r = tx.objectStore(st).getAll();
        r.onsuccess = () => { S[st] = r.result || []; };
      });
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  },

  async salvar(st, item) {
    try {
      const db = await this.abrir();
      return new Promise((res, rej) => {
        const tx = db.transaction(st, 'readwrite');
        tx.objectStore(st).put(item);
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    } catch (e) {}
  },

  async remover(st, ids) {
    const lista = Array.isArray(ids) ? ids : [ids];
    if (!lista.length) return;
    try {
      const db = await this.abrir();
      return new Promise((res, rej) => {
        const tx = db.transaction(st, 'readwrite');
        const os = tx.objectStore(st);
        lista.forEach(id => os.delete(id));
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    } catch (e) {}
  },

  /* ==========================================================================
     4. RESTAURAÇÃO DE BACKUP E CONVERSÃO DE METAS ANTIGAS
     ========================================================================== */
  async restaurarTudo(dados) {
    const db = await this.abrir();
    let tarefasImportadas = [...(dados.tarefas || [])];

    if (Array.isArray(dados.metas) && dados.metas.length) {
      const mapaMetaProj = Object.fromEntries(dados.metas.map(m => [m.id, m.projeto]));
      tarefasImportadas = tarefasImportadas.map(t => ({
        ...t,
        projeto: t.projeto || mapaMetaProj[t.meta] || ''
      }));
      dados.metas.forEach(m => {
        tarefasImportadas.push({
          id: m.id,
          projeto: m.projeto,
          titulo: m.titulo,
          descricao: m.descricao || '',
          prioridade: m.prioridade || 'media',
          status: m.status === 'pausada' ? 'a_fazer' : (m.status || 'a_fazer'),
          prazo: m.prazo || '',
          criado: m.criado || hoje(),
          concluida_em: m.concluida_em || null
        });
      });
    }

    const normalizado = { ...dados, tarefas: tarefasImportadas };
    return new Promise((res, rej) => {
      const tx = db.transaction(STORES, 'readwrite');
      STORES.forEach(st => {
        const os = tx.objectStore(st);
        os.clear();
        (normalizado[st] || []).forEach(item => { if (item && item.id) os.put(item); });
      });
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
};