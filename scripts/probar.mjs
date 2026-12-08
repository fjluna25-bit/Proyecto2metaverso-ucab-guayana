import { globSync } from "node:fs";
import { spawnSync } from "node:child_process";

// Ejecuta únicamente pruebas que todavía tienen fuente, aunque dist conserve compilaciones antiguas.
const pruebas = globSync("{client,server,shared}/src/**/*.test.ts")
  .map((archivo) => `dist/${archivo.replace(/\\/g, "/").replace(/\.ts$/, ".js")}`);
if (pruebas.length === 0) throw new Error("No se encontraron pruebas en el código fuente.");
const resultado = spawnSync(process.execPath, ["--test", "--test-reporter=spec", ...pruebas], { stdio: "inherit" });
if (resultado.error) throw resultado.error;
process.exitCode = resultado.status ?? 1;
