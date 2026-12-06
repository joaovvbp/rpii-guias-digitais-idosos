// Monta o MP4 de um guia: abertura, um trecho por passo e o fim.
//
// Guia (mesmo formato do FORMATO.md, com o print no lugar do desenho):
//   { "titulo": "mandar a foto da receita para o médico", "autor": "Ana",
//     "passos": [ { "frase": "Abra o WhatsApp.", "fala": "(opcional)",
//                   "imagem": "passo1.png", "marca": { "x": 10, "y": 80, "l": 14, "a": 7 },
//                   "audio": "voz1.webm (opcional, voz gravada pelo cuidador)" } ] }
// `imagem` e `audio` sao nomes de arquivo dentro de `pasta`.
//
// Cada trecho vira um MP4 com os mesmos parametros e no fim eles sao emendados sem
// recodificar. H.264 main + AAC + faststart: o formato que o WhatsApp aceita sem converter.
import { loadImage } from "@napi-rs/canvas";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { duracao, escrever, ffmpeg } from "./ffmpeg.js";
import { ALTURA, LARGURA, QPS, desenhistaCartao, desenhistaPasso } from "./quadros.js";
import { falar } from "./voz.js";

export const MAX_PASSOS = 12;
const ATRASO_FALA = 0.5;  // a fala comeca depois que a tela aparece
const PAUSA = 1.0;        // tela parada depois da fala
const MINIMO_CARTAO = 3.0;

export function validar(guia) {
  if (!guia || typeof guia !== "object") throw new Error("guia invalido");
  if (!String(guia.titulo || "").trim()) throw new Error("o guia precisa de titulo");
  if (!Array.isArray(guia.passos) || guia.passos.length === 0) throw new Error("o guia precisa de pelo menos um passo");
  if (guia.passos.length > MAX_PASSOS) throw new Error(`no maximo ${MAX_PASSOS} passos`);
  guia.passos.forEach((p, i) => {
    if (!String(p.frase || "").trim()) throw new Error(`passo ${i + 1} sem frase`);
    if (!p.imagem) throw new Error(`passo ${i + 1} sem print`);
    if (p.marca) {
      for (const k of ["x", "y"]) {
        if (!Number.isFinite(p.marca[k]) || p.marca[k] < -50 || p.marca[k] > 150) throw new Error(`passo ${i + 1}: marca.${k} invalida`);
      }
    }
  });
}

/** "mandar a foto" vira "Como mandar a foto"; um titulo que ja comeca com "Como" fica igual. */
export function tituloCompleto(titulo) {
  const t = String(titulo).trim().replace(/[.?!]+$/, "");
  if (/^como\b/i.test(t)) return t.charAt(0).toUpperCase() + t.slice(1);
  return `Como ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
}

async function trecho({ desenhar, audio, destino }) {
  const fala = audio ? await duracao(audio) : 0;
  // o passo monta a propria linha do tempo a partir da fala; os cartoes usam o minimo
  const total = desenhar.duracao
    ? desenhar.duracao(fala)
    : Math.max(desenhar.minimo, audio ? ATRASO_FALA + fala + PAUSA : 0);
  const quadros = Math.round(total * QPS);
  const som = audio
    ? ["-i", audio]
    : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono"];
  const atraso = Math.round(ATRASO_FALA * 1000);
  await ffmpeg([
    "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${LARGURA}x${ALTURA}`, "-r", String(QPS), "-i", "pipe:0",
    ...som,
    "-map", "0:v", "-map", "1:a",
    "-af", audio ? `aresample=44100,aformat=channel_layouts=mono,adelay=${atraso}:all=1,apad` : "apad",
    "-t", (quadros / QPS).toFixed(3),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-profile:v", "main", "-pix_fmt", "yuv420p", "-r", String(QPS),
    "-c:a", "aac", "-b:a", "96k", "-ar", "44100", "-ac", "1",
    destino,
  ], {
    entrada: async (stdin) => {
      for (let i = 0; i < quadros; i++) await escrever(stdin, desenhar(i / QPS));
      stdin.end();
    },
  });
  return total;
}

/**
 * Gera o video em `saida`. `aoProgredir(feito, total)` e chamado a cada trecho pronto.
 * Devolve { duracao, trechos }.
 */
export async function montarVideo({ guia, pasta, saida, aoProgredir = () => {} }) {
  validar(guia);
  const tmp = await mkdtemp(path.join(os.tmpdir(), "comofaz-"));
  try {
    const titulo = tituloCompleto(guia.titulo);
    const autor = String(guia.autor || "").trim();
    const n = guia.passos.length;
    const etapas = [];

    const abertura = desenhistaCartao({
      titulo,
      linhasMenores: [autor ? `Feito por ${autor}` : "", "Assista com calma. Pode pausar e voltar quando quiser."].filter(Boolean),
    });
    abertura.minimo = MINIMO_CARTAO;
    etapas.push({
      desenhar: abertura,
      fala: `${titulo}.${autor ? ` Guia feito por ${autor}.` : ""} Assista com calma. Você pode pausar e voltar quando quiser.`,
    });

    for (const [i, passo] of guia.passos.entries()) {
      const imagem = await loadImage(await readFile(path.join(pasta, passo.imagem)));
      const desenhar = desenhistaPasso({ imagem, frase: passo.frase, numero: i + 1, total: n, marca: passo.marca });
      etapas.push({
        desenhar,
        audio: passo.audio ? path.join(pasta, passo.audio) : null,
        fala: passo.fala || passo.frase,
      });
    }

    const fim = desenhistaCartao({
      titulo: "Pronto!",
      linhasMenores: ["Pode ver de novo quantas vezes quiser.", "Ficou com dúvida? Responda aqui na conversa."],
    });
    fim.minimo = MINIMO_CARTAO;
    etapas.push({ desenhar: fim, fala: "Pronto! Pode ver de novo quantas vezes quiser. Se ficou com dúvida, responda aqui mesmo na conversa." });

    // As falas sinteticas saem em paralelo (rede ou CPU), os trechos em sequencia.
    const audios = await Promise.all(etapas.map((e) => (e.audio ? e.audio : falar(e.fala))));

    const arquivos = [];
    let total = 0;
    for (const [i, e] of etapas.entries()) {
      const destino = path.join(tmp, `trecho-${String(i).padStart(2, "0")}.mp4`);
      total += await trecho({ desenhar: e.desenhar, audio: audios[i], destino });
      arquivos.push(destino);
      aoProgredir(i + 1, etapas.length);
    }

    const lista = path.join(tmp, "lista.txt");
    await writeFile(lista, arquivos.map((a) => `file '${a}'\n`).join(""));
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", "-movflags", "+faststart", saida]);
    return { duracao: total, trechos: arquivos.length };
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
