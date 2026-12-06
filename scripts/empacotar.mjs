// Gera o pacote de servidor local (pasta + .zip) para rodar a loja num computador da rede.
//
//   npm run empacotar:windows                 pacote para Windows (padrão: loja raphone)
//   npm run empacotar:windows -- --loja=outra usa prisma/lojas/outra.json
//   node scripts/empacotar.mjs --plataforma=linux   (para testar em Linux)
//   --sem-build  reaproveita o último "npm run build"
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { compactarPasta, extrairArquivo } from "./zip.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? true]; }),
);
const RAIZ_REPO = path.resolve(import.meta.dirname, "..");
const plataforma = args.plataforma ?? "windows";
const lojaId = args.loja ?? "raphone";
const VERSAO_NODE = process.version; // mesma versão usada para compilar
const loja = JSON.parse(fs.readFileSync(path.join(RAIZ_REPO, "prisma/lojas", `${lojaId}.json`), "utf8"));
const nome = loja.nomeFantasia;

const DIST = path.join(RAIZ_REPO, "dist");
const PACOTE = path.join(DIST, `${nome}-Servidor`);
const SISTEMA = path.join(PACOTE, "sistema");
const cp = (de, para) => fs.cpSync(de, para, { recursive: true, dereference: true });

if (!args["sem-build"]) {
  console.log("> Compilando o sistema (npm run build)...");
  execSync("npm run build", { cwd: RAIZ_REPO, stdio: "inherit" });
}
const standalone = path.join(RAIZ_REPO, ".next/standalone");
if (!fs.existsSync(path.join(standalone, "server.js"))) throw new Error("Build standalone não encontrado. Rode sem --sem-build.");

console.log(`> Montando ${path.relative(RAIZ_REPO, PACOTE)}`);
fs.rmSync(PACOTE, { recursive: true, force: true });
fs.mkdirSync(SISTEMA, { recursive: true });

// Sistema compilado
const APP = path.join(SISTEMA, "app");
cp(standalone, APP);
cp(path.join(RAIZ_REPO, ".next/static"), path.join(APP, ".next/static"));
cp(path.join(RAIZ_REPO, "public"), path.join(APP, "public"));
cp(path.join(RAIZ_REPO, "node_modules/.prisma/client"), path.join(APP, "node_modules/.prisma/client"));
// Nada de bancos, .env ou motores de outra plataforma dentro do pacote
for (const f of ["prisma", ".env", ".env.example"]) fs.rmSync(path.join(APP, f), { recursive: true, force: true });
const motores = path.join(APP, "node_modules/.prisma/client");
for (const f of fs.readdirSync(motores)) {
  const ehWindows = f.includes("windows");
  if (/query_engine/.test(f) && f.endsWith(".node") && (plataforma === "windows") !== ehWindows) fs.rmSync(path.join(motores, f));
}

// "sharp" (otimização de imagem) não é usado e tem binários nativos de outra plataforma
const pastaImg = path.join(APP, "node_modules/@img");
if (fs.existsSync(pastaImg)) {
  for (const f of fs.readdirSync(pastaImg)) {
    if (plataforma === "windows" ? !f.includes("win32") : f.includes("win32")) fs.rmSync(path.join(pastaImg, f), { recursive: true, force: true });
  }
}

// Banco, scripts e identidade da loja
cp(path.join(RAIZ_REPO, "prisma/migrations"), path.join(SISTEMA, "migrations"));
fs.mkdirSync(path.join(SISTEMA, "scripts"));
for (const f of ["comum.mjs", "iniciar.mjs", "backup.mjs"]) cp(path.join(RAIZ_REPO, "servidor-local", f), path.join(SISTEMA, "scripts", f));
fs.writeFileSync(path.join(SISTEMA, "loja.json"), JSON.stringify(loja, null, 2));
fs.writeFileSync(path.join(SISTEMA, "versao.txt"), `${new Date().toISOString()}\n${execSync("git rev-parse --short HEAD", { cwd: RAIZ_REPO }).toString()}`);

// Node.js portátil
const pastaNode = path.join(SISTEMA, "node");
fs.mkdirSync(pastaNode);
if (plataforma === "windows") {
  const cache = path.join(DIST, ".cache");
  fs.mkdirSync(cache, { recursive: true });
  const zipNode = path.join(cache, `node-${VERSAO_NODE}-win-x64.zip`);
  if (!fs.existsSync(zipNode)) {
    const url = `https://nodejs.org/dist/${VERSAO_NODE}/node-${VERSAO_NODE}-win-x64.zip`;
    console.log(`> Baixando ${url}`);
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Falha ao baixar o Node: HTTP ${r.status}`);
    fs.writeFileSync(zipNode, Buffer.from(await r.arrayBuffer()));
  }
  extrairArquivo(zipNode, "/node.exe", path.join(pastaNode, "node.exe"));
} else {
  fs.copyFileSync(process.execPath, path.join(pastaNode, "node"));
  fs.chmodSync(path.join(pastaNode, "node"), 0o755);
}

// Iniciadores e instruções
const trocarNome = (s) => s.replaceAll("%NOME_LOJA%", nome);
const bat = (s) => trocarNome(s).replace(/\r?\n/g, "\r\n");
if (plataforma === "windows") {
  fs.writeFileSync(path.join(PACOTE, `Iniciar ${nome}.bat`), bat(fs.readFileSync(path.join(RAIZ_REPO, "servidor-local/Iniciar.bat"), "utf8")));
  fs.writeFileSync(path.join(PACOTE, "Fazer backup agora.bat"), bat(fs.readFileSync(path.join(RAIZ_REPO, "servidor-local/Fazer backup agora.bat"), "utf8")));
} else {
  fs.writeFileSync(path.join(PACOTE, "iniciar.sh"), `#!/bin/sh\ncd "$(dirname "$0")"\nexec ./sistema/node/node sistema/scripts/iniciar.mjs\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(PACOTE, "backup.sh"), `#!/bin/sh\ncd "$(dirname "$0")"\nexec ./sistema/node/node sistema/scripts/backup.mjs\n`, { mode: 0o755 });
}
fs.writeFileSync(path.join(PACOTE, "LEIA-ME.txt"), bat(fs.readFileSync(path.join(RAIZ_REPO, "servidor-local/LEIA-ME.txt"), "utf8")));

if (!args["sem-zip"]) {
  const zip = path.join(DIST, `${nome}-Servidor-${plataforma}.zip`);
  fs.rmSync(zip, { force: true });
  console.log("> Compactando...");
  const n = compactarPasta(PACOTE, zip);
  console.log(`> Pronto: ${path.relative(RAIZ_REPO, zip)} (${n} arquivos, ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB)`);
} else {
  console.log(`> Pronto: ${path.relative(RAIZ_REPO, PACOTE)}`);
}
