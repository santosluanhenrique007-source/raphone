// Faz uma cópia de segurança agora (pode ser usado com o sistema ligado).
import fs from "node:fs";
import path from "node:path";
import { BANCO, abrirBanco, fazerBackup, lerConfiguracao } from "./comum.mjs";

process.removeAllListeners("warning");
if (!fs.existsSync(BANCO)) {
  console.log("Ainda não existe banco de dados. Abra o sistema pelo menos uma vez.");
  process.exit(0);
}
const db = abrirBanco();
const arq = fazerBackup(db, "manual", lerConfiguracao().manterBackups);
db.close();
console.log(`Backup salvo em: ${arq}`);
console.log("Dica: copie a pasta 'backups' para um pen drive ou para o Google Drive de vez em quando.");
