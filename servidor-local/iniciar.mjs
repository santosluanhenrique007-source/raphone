// Inicia o sistema no computador da loja. Chamado pelo "Iniciar.bat".
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  BANCO, SISTEMA, abrirBanco, aplicarLojaPadrao, aplicarMigracoes, enderecosNaRede, fazerBackup, lerConfiguracao,
} from "./comum.mjs";

process.removeAllListeners("warning"); // esconde o aviso "SQLite is experimental"

const cfg = lerConfiguracao();
const bancoExistia = fs.existsSync(BANCO);

console.log("Preparando o banco de dados...");
const db = abrirBanco();
if (bancoExistia) {
  const arq = fazerBackup(db, "ao-iniciar", cfg.manterBackups);
  console.log(`Backup feito: backups\\${path.basename(arq)}`);
}
const novas = aplicarMigracoes(db);
if (novas.length) console.log(`Banco atualizado (${novas.length} atualização(ões)).`);
aplicarLojaPadrao(db);
db.close();

// Backup automático a cada 4 horas enquanto o sistema estiver ligado
setInterval(() => {
  try {
    const d = abrirBanco();
    fazerBackup(d, "automatico", cfg.manterBackups);
    d.close();
  } catch (e) {
    console.error("Falha no backup automático:", e.message);
  }
}, 4 * 60 * 60 * 1000).unref();

const servidor = spawn(process.execPath, [path.join(SISTEMA, "app", "server.js")], {
  cwd: path.join(SISTEMA, "app"),
  stdio: ["ignore", "inherit", "inherit"],
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(cfg.porta),
    HOSTNAME: "0.0.0.0",
    DATABASE_URL: "file:" + BANCO.replace(/\\/g, "/"),
    FOCUS_NFE_TOKEN: cfg.focusToken,
    FOCUS_NFE_AMBIENTE: cfg.focusAmbiente,
    NEXT_TELEMETRY_DISABLED: "1",
  },
});

const local = `http://localhost:${cfg.porta}`;
setTimeout(() => {
  console.log("");
  console.log("==============================================================");
  console.log("  SISTEMA LIGADO. NAO FECHE ESTA JANELA enquanto a loja usar.");
  console.log("");
  console.log(`  Neste computador:   ${local}`);
  for (const e of enderecosNaRede(cfg.porta)) console.log(`  Celulares/outros PCs da loja (mesma rede Wi-Fi):  ${e}`);
  console.log("==============================================================");
  if (process.platform === "win32" && !process.env.SEM_NAVEGADOR) {
    spawn("cmd", ["/c", "start", "", local], { stdio: "ignore", detached: true }).unref();
  }
}, 2500);

servidor.on("exit", (codigo) => {
  console.log(`O servidor parou (código ${codigo}).`);
  process.exit(codigo ?? 1);
});
for (const sinal of ["SIGINT", "SIGTERM"]) process.on(sinal, () => servidor.kill(sinal));
