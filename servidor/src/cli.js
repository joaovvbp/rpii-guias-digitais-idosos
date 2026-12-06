#!/usr/bin/env node
// Gera o video de um guia direto de uma pasta, sem passar pelo app.
//
//   node src/cli.js <pasta> [saida.mp4]
//
// A pasta tem o guia.json (formato em src/video.js) e os prints que ele cita.
// Voz: ver src/voz.js (VOZ, GEMINI_API_KEY, PIPER_BIN e PIPER_VOZ).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { duracao } from "./ffmpeg.js";
import { montarVideo } from "./video.js";
import { provedor } from "./voz.js";

const [pasta, saidaArg] = process.argv.slice(2);
if (!pasta) {
  console.error("uso: node src/cli.js <pasta com guia.json e os prints> [saida.mp4]");
  process.exit(2);
}
const guia = JSON.parse(await readFile(path.join(pasta, "guia.json"), "utf8"));
const saida = path.resolve(saidaArg || path.join(pasta, "video.mp4"));
const inicio = Date.now();
await montarVideo({
  guia,
  pasta,
  saida,
  aoProgredir: (feito, total) => process.stderr.write(`\rtrecho ${feito} de ${total}`),
});
process.stderr.write("\n");
console.log(`${saida}: ${(await duracao(saida)).toFixed(1)} s de video, voz ${provedor()}, ${((Date.now() - inicio) / 1000).toFixed(1)} s para gerar`);
