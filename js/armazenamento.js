"use strict";

/* ==========================================================================
   1. ESTADO GLOBAL EM MEMÓRIA E TABELAS DO BANCO
   ========================================================================== */
const STORES_DADOS = ['projetos', 'tarefas', 'receitas', 'despesas', 'contas', 'compras'];
const STORES = [...STORES_DADOS, 'anexos_meta'];
const STORE_ARQUIVOS = 'anexos_arquivos';

const S = {
  projetos: [],
  tarefas: [],
  receitas: [],
  despesas: [],
  contas: [],
  compras: [],
  anexos_meta: []
};

const COL = {
  projeto: 'projetos',
  tarefa: 'tarefas',
  receita: 'receitas',
  despesa: 'despesas',
  conta: 'contas',
  compra: 'compras'
};

/* ==========================================================================
   2. CONVERSÃO DE ARQUIVOS (BLOB <-> BASE64 PARA BACKUP JSON)
   ========================================================================== */
function blobParaBase64(blob) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => res(reader.result);
    reader.onerror = () => rej(reader.error || new Error('Erro ao ler arquivo'));
    reader.readAsDataURL(blob);
  });
}

function base64ParaBlob(dataUrl, mimeFallback = 'application/octet-stream') {
  const partes = String(dataUrl || '').split(',');
  const header = partes.length > 1 ? partes[0] : '';
  const b64 = partes.length > 1 ? partes[1] : partes[0];
  const matchMime = header.match(/data:([^;]+);base64/i);
  const mime = matchMime ? matchMime[1] : mimeFallback;
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/* ==========================================================================
   3. GERENCIADOR DO BANCO LOCAL (INDEXEDDB)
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
      }, 5000);

      const req = indexedDB.open('meu_organizador_db', 3);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        STORES.forEach(st => {
          if (!db.objectStoreNames.contains(st)) db.createObjectStore(st, { keyPath: 'id' });
        });
        if (!db.objectStoreNames.contains(STORE_ARQUIVOS)) {
          db.createObjectStore(STORE_ARQUIVOS, { keyPath: 'id' });
        }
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
     4. LEITURA, GRAVAÇÃO E EXCLUSÃO DE REGISTROS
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

  /* --- Operações exclusivas dos anexos (metadados + binário atômico) --- */
  async salvarAnexo(meta, blob) {
    const db = await this.abrir();
    return new Promise((res, rej) => {
      const tx = db.transaction(['anexos_meta', STORE_ARQUIVOS], 'readwrite');
      tx.objectStore('anexos_meta').put(meta);
      tx.objectStore(STORE_ARQUIVOS).put({ id: meta.id, blob });
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('Falha ao gravar documento'));
    });
  },

  async obterArquivo(id) {
    const db = await this.abrir();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE_ARQUIVOS, 'readonly');
      const req = tx.objectStore(STORE_ARQUIVOS).get(id);
      req.onsuccess = () => res(req.result ? req.result.blob : null);
      req.onerror = () => rej(req.error);
    });
  },

  async obterTodosArquivos() {
    const db = await this.abrir();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE_ARQUIVOS, 'readonly');
      const req = tx.objectStore(STORE_ARQUIVOS).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
  },

  async removerAnexos(ids) {
    const lista = Array.isArray(ids) ? ids : [ids];
    if (!lista.length) return;
    const db = await this.abrir();
    return new Promise((res, rej) => {
      const tx = db.transaction(['anexos_meta', STORE_ARQUIVOS], 'readwrite');
      const osMeta = tx.objectStore('anexos_meta');
      const osArq = tx.objectStore(STORE_ARQUIVOS);
      lista.forEach(id => {
        osMeta.delete(id);
        osArq.delete(id);
      });
      tx.oncomplete = () => {
        const setIds = new Set(lista);
        S.anexos_meta = (S.anexos_meta || []).filter(a => !setIds.has(a.id));
        res();
      };
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('Falha ao excluir documento'));
    });
  },

  /* ==========================================================================
     5. RESTAURAÇÃO DE BACKUP E CONVERSÃO DE METAS ANTIGAS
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
    const temAnexos = Array.isArray(dados.anexos_meta) && Array.isArray(dados.anexos_arquivos);

    /* Converte Base64 para Blob antes de abrir a transação do IndexedDB */
    const mapaBlobs = new Map();
    if (temAnexos) {
      dados.anexos_arquivos.forEach(arq => {
        if (!arq || !arq.id || !arq.base64) return;
        try {
          mapaBlobs.set(arq.id, base64ParaBlob(arq.base64, arq.tipo || 'application/octet-stream'));
        } catch (err) {}
      });
    }

    const metasValidas = temAnexos
      ? dados.anexos_meta.filter(m => m && m.id && m.tarefaId && mapaBlobs.has(m.id))
      : [];

    /* Se o backup não trouxer documentos, preserva os que já estão neste aparelho */
    const alvoStores = temAnexos ? [...STORES, STORE_ARQUIVOS] : [...STORES_DADOS];

    return new Promise((res, rej) => {
      const tx = db.transaction(alvoStores, 'readwrite');
      STORES_DADOS.forEach(st => {
        const os = tx.objectStore(st);
        os.clear();
        (normalizado[st] || []).forEach(item => { if (item && item.id) os.put(item); });
      });

      if (temAnexos) {
        const osMeta = tx.objectStore('anexos_meta');
        const osArq = tx.objectStore(STORE_ARQUIVOS);
        osMeta.clear();
        osArq.clear();
        metasValidas.forEach(meta => {
          osMeta.put(meta);
          osArq.put({ id: meta.id, blob: mapaBlobs.get(meta.id) });
        });
      }

      tx.oncomplete = () => res({
        comDocumentos: temAnexos,
        anexosRestaurados: metasValidas.length
      });
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('Transação abortada'));
    });
  }
};
