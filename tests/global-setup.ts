import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

// Banco de teste separado (prisma/test.db), recriado do zero a cada execução.
export default function setup() {
  for (const f of ["test.db", "test.db-journal"]) {
    rmSync(path.resolve(__dirname, "../prisma", f), { force: true });
  }
  execSync("npx prisma migrate deploy", {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
  });
}
