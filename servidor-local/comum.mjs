// Funções compartilhadas do servidor local (rodam com o Node portátil do pacote).
import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

// Estrutura do pacote:
//   <raiz>/sistema/scripts/comum.mjs   (este arquivo)
//   <raiz>/sistema/node/               Node.js portátil
//   <raiz>/sistema/app/                sistema compilado (Next.js standalone)
//   <raiz>/sistema/migrations/         migrações do banco
//   <raiz>/dados/                      banco de dados (raphone.db)
//   <raiz>/backups/                    cópias de segurança
//   <raiz>/configuracao.txt            porta e nota fiscal
export const SISTEMA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const RAIZ = path.resolve(SISTEMA, "..");
export const PASTA_DADOS = path.join(RAIZ, "dados");
export const PASTA_BACKUPS = path.join(RAIZ, "backups");
export const BANCO = path.join(PASTA_DADOS, "loja.db");
export const ARQ_CONFIG = path.join(RAIZ, "configuracao.txt");

const CONFIG_PADRAO = `# Configuração do servidor local. Depois de alterar, feche e abra o sistema de novo.

# Porta de acesso (http://IP-DO-COMPUTADOR:PORTA)
PORTA=3000

# Nota fiscal pela Focus NFe. Deixe vazio para desativar.
FOCUS_NFE_TOKEN=
# HOMOLOGACAO = testes sem valor fiscal. PRODUCAO = notas de verdade.
FOCUS_NFE_AMBIENTE=HOMOLOGACAO

# Quantas cópias de backup manter na pasta "backups"
MANTER_BACKUPS=60
`;

export function lerConfiguracao() {
  if (!fs.existsSync(ARQ_CONFIG)) fs.writeFileSync(ARQ_CONFIG, CONFIG_PADRAO.replace(/\n/g, os.EOL));
  const cfg = {};
  for (const linha of fs.readFileSync(ARQ_CONFIG, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(linha);
    if (m) cfg[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
  return {
    porta: Number(cfg.PORTA) || 3000,
    focusToken: cfg.FOCUS_NFE_TOKEN || "",
    focusAmbiente: cfg.FOCUS_NFE_AMBIENTE === "PRODUCAO" ? "PRODUCAO" : "HOMOLOGACAO",
    manterBackups: Math.max(5, Number(cfg.MANTER_BACKUPS) || 60),
  };
}

export function abrirBanco() {
  fs.mkdirSync(PASTA_DADOS, { recursive: true });
  const db = new DatabaseSync(BANCO);
  db.exec("PRAGMA busy_timeout = 10000;");
  return db;
}

/**
 * Aplica as migrações pendentes, no mesmo formato da tabela do Prisma (_prisma_migrations),
 * para que o banco continue compatível com `prisma migrate`.
 */
export function aplicarMigracoes(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "checksum" TEXT NOT NULL,
    "finished_at" DATETIME,
    "migration_name" TEXT NOT NULL,
    "logs" TEXT,
    "rolled_back_at" DATETIME,
    "started_at" DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count" INTEGER UNSIGNED NOT NULL DEFAULT 0
  )`);
  const aplicadas = new Set(
    db.prepare(`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`)
      .all()
      .map((r) => r.migration_name),
  );
  const pasta = path.join(SISTEMA, "migrations");
  const nomes = fs.readdirSync(pasta).filter((n) => fs.existsSync(path.join(pasta, n, "migration.sql"))).sort();
  const novas = [];
  for (const nome of nomes) {
    if (aplicadas.has(nome)) continue;
    const sql = fs.readFileSync(path.join(pasta, nome, "migration.sql"));
    const inicio = Date.now();
    db.exec(sql.toString("utf8"));
    db.prepare(
      `INSERT INTO _prisma_migrations (id, checksum, finished_at, migration_name, started_at, applied_steps_count) VALUES (?, ?, ?, ?, ?, 1)`,
    ).run(randomUUID(), createHash("sha256").update(sql).digest("hex"), Date.now(), nome, inicio);
    novas.push(nome);
  }
  return novas;
}

/** Na primeira vez, grava nome, cor e logo da loja que veio no pacote. */
export function aplicarLojaPadrao(db) {
  const arq = path.join(SISTEMA, "loja.json");
  if (!fs.existsSync(arq)) return;
  const existe = db.prepare(`SELECT id FROM ConfiguracaoLoja WHERE id = 1`).get();
  if (existe) return;
  const loja = JSON.parse(fs.readFileSync(arq, "utf8"));
  const campos = Object.keys(loja);
  db.prepare(
    `INSERT INTO ConfiguracaoLoja (id, ${campos.map((c) => `"${c}"`).join(", ")}, updatedAt) VALUES (1, ${campos.map(() => "?").join(", ")}, ?)`,
  ).run(...campos.map((c) => loja[c]), Date.now());
}

function carimbo(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

/** Cópia consistente do banco (funciona com o sistema ligado). Apaga as cópias mais antigas. */
export function fazerBackup(db, motivo, manter = 60) {
  fs.mkdirSync(PASTA_BACKUPS, { recursive: true });
  const destino = path.join(PASTA_BACKUPS, `loja_${carimbo()}_${motivo}.db`);
  db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
  const antigos = fs
    .readdirSync(PASTA_BACKUPS)
    .filter((n) => /^loja_.*\.db$/.test(n))
    .sort()
    .reverse()
    .slice(manter);
  for (const n of antigos) fs.rmSync(path.join(PASTA_BACKUPS, n), { force: true });
  return destino;
}

export function enderecosNaRede(porta) {
  const lista = [];
  for (const ifs of Object.values(os.networkInterfaces())) {
    for (const i of ifs ?? []) {
      if (i.family === "IPv4" && !i.internal) lista.push(`http://${i.address}:${porta}`);
    }
  }
  return lista;
}
