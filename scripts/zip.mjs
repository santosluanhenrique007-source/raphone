// Leitura e escrita de .zip sem dependências (usado pelo empacotador, funciona em Windows e Linux).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

/** Extrai um único arquivo (pelo final do caminho) de um .zip. */
export function extrairArquivo(zipPath, terminaCom, destino) {
  const buf = fs.readFileSync(zipPath);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("zip inválido");
  let total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  while (total--) {
    const metodo = buf.readUInt16LE(p + 10);
    const tamComp = buf.readUInt32LE(p + 20);
    const nomeLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const comLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nome = buf.toString("utf8", p + 46, p + 46 + nomeLen);
    if (nome.endsWith(terminaCom)) {
      const ini = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const dados = buf.subarray(ini, ini + tamComp);
      fs.writeFileSync(destino, metodo === 8 ? zlib.inflateRawSync(dados) : dados);
      return;
    }
    p += 46 + nomeLen + extraLen + comLen;
  }
  throw new Error(`${terminaCom} não encontrado no zip`);
}

/** Lista arquivos (caminho relativo dentro do zip -> caminho real no disco), seguindo atalhos. */
function listar(dir, prefixo = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const real = fs.realpathSync(path.join(dir, e.name));
    const rel = prefixo ? `${prefixo}/${e.name}` : e.name;
    return fs.statSync(real).isDirectory() ? listar(real, rel) : [[rel, real]];
  });
}

/** Compacta uma pasta inteira em .zip (a pasta vira a raiz dentro do zip). */
export function compactarPasta(pasta, zipPath) {
  const nomeRaiz = path.basename(pasta);
  const centrais = [];
  const fd = fs.openSync(zipPath, "w");
  let offset = 0;
  const escrever = (b) => { fs.writeSync(fd, b); offset += b.length; };
  for (const [rel, real] of listar(pasta)) {
    const nome = Buffer.from(`${nomeRaiz}/${rel}`, "utf8");
    const dados = fs.readFileSync(real);
    const comp = zlib.deflateRawSync(dados, { level: 9 });
    const usarComp = comp.length < dados.length;
    const corpo = usarComp ? comp : dados;
    const crc = zlib.crc32(dados);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6);
    h.writeUInt16LE(usarComp ? 8 : 0, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12);
    h.writeUInt32LE(crc >>> 0, 14); h.writeUInt32LE(corpo.length, 18); h.writeUInt32LE(dados.length, 22);
    h.writeUInt16LE(nome.length, 26); h.writeUInt16LE(0, 28);
    const local = offset;
    escrever(h); escrever(nome); escrever(corpo);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(usarComp ? 8 : 0, 10); c.writeUInt16LE(0, 12); c.writeUInt16LE(0x21, 14);
    c.writeUInt32LE(crc >>> 0, 16); c.writeUInt32LE(corpo.length, 20); c.writeUInt32LE(dados.length, 24);
    c.writeUInt16LE(nome.length, 28); c.writeUInt32LE(local, 42);
    centrais.push(Buffer.concat([c, nome]));
  }
  const inicioCentral = offset;
  for (const c of centrais) escrever(c);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(centrais.length, 8); fim.writeUInt16LE(centrais.length, 10);
  fim.writeUInt32LE(offset - inicioCentral, 12); fim.writeUInt32LE(inicioCentral, 16);
  escrever(fim);
  fs.closeSync(fd);
  return centrais.length;
}
