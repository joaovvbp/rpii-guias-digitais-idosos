import { spawn } from "node:child_process";

/** Roda o ffmpeg e rejeita com o fim do stderr se der errado. */
export function ffmpeg(args, { entrada } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
      stdio: [entrada ? "pipe" : "ignore", "ignore", "pipe"],
    });
    let erro = "";
    p.stderr.on("data", (d) => (erro += d));
    p.on("error", reject);
    p.on("close", (codigo) => (codigo === 0 ? resolve() : reject(new Error(`ffmpeg saiu com ${codigo}: ${erro.slice(-600)}`))));
    if (entrada) entrada(p.stdin).catch(reject);
  });
}

/** Duracao em segundos de um arquivo de audio ou video. */
export function duracao(arquivo) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", arquivo]);
    let saida = "";
    p.stdout.on("data", (d) => (saida += d));
    p.on("error", reject);
    p.on("close", (codigo) => {
      const s = parseFloat(saida);
      codigo === 0 && Number.isFinite(s) ? resolve(s) : reject(new Error(`ffprobe falhou em ${arquivo}`));
    });
  });
}

/** Escreve no stdin respeitando o buffer (sem isso a memoria cresce com cada quadro). */
export function escrever(stream, dados) {
  return stream.write(dados) ? Promise.resolve() : new Promise((r) => stream.once("drain", r));
}
