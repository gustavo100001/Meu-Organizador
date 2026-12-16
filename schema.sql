CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  plataforma TEXT DEFAULT '',
  criado_em INTEGER NOT NULL,
  ultimo_acesso INTEGER NOT NULL,
  admin_autorizado INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mensagens (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  remetente TEXT NOT NULL,
  texto TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  lida INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_mensagens_device ON mensagens(device_id, criado_em);

CREATE TABLE IF NOT EXISTS avisos_unicos (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  device_id TEXT DEFAULT NULL,
  ativo INTEGER DEFAULT 1,
  criado_em INTEGER NOT NULL
);


CREATE TABLE IF NOT EXISTS avisos_vistos (
  aviso_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  visto_em INTEGER NOT NULL,
  PRIMARY KEY (aviso_id, device_id)
);

CREATE TABLE IF NOT EXISTS tentativas_login (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT DEFAULT '',
  device_id TEXT DEFAULT '',
  usuario_tentado TEXT DEFAULT '',
  sucesso INTEGER NOT NULL,
  motivo TEXT DEFAULT '',
  criado_em INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessoes_admin (
  token_hash TEXT PRIMARY KEY,
  device_id TEXT DEFAULT '',
  ip TEXT DEFAULT '',
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL
);