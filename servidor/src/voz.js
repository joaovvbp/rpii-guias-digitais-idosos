// Voz sintetica de cada fala do video.
//
// Provedores, escolhidos pela variavel VOZ (ou automaticamente, nesta ordem):
//   gemini  TTS do Gemini (precisa de GEMINI_API_KEY)
//   piper   Piper local (precisa de PIPER_BIN e PIPER_VOZ, o modelo .onnx)
//   nenhuma video sem voz, so com legenda
//
// Cada fala gerada fica em cache (pasta CACHE_VOZ), pelo texto e pela voz, para nao pagar
// nem esperar duas vezes pela mesma frase.
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { ffmpeg } from "./ffmpeg.js";

const CACHE = process.env.CACHE_VOZ || path.resolve(import.meta.dirname, "..", "cache", "voz");
const GEMINI_MODELO = process.env.GEMINI_TTS_MODELO || "gemini-3.8-flash-tts";
const GEMINI_VOZ = process.env.GEMINI_TTS_VOZ || "Kore";
const GEMINI_ESTILO = process.env.GEMINI_TTS_ESTILO ||
  "Fale em portugues do Brasil, devagar, com calma e carinho, como quem explica algo para os avos.";

export function provedor() {
  const pedido = (process.env.VOZ || "").toLowerCase();
  if (pedido) return pedido;
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.PIPER_BIN && process.env.PIPER_VOZ) return "piper";
  return "nenhuma";
}

async function existe(arquivo) {
  try {
    return (await stat(arquivo)).size > 0;
  } catch {
    return false;
  }
}

/** Gera (ou pega do cache) a fala em WAV. Devolve o caminho, ou null sem voz. */
export async function falar(texto) {
  const qual = provedor();
  if (qual === "nenhuma" || !texto.trim()) return null;
  const voz = qual === "gemini" ? `${GEMINI_MODELO}/${GEMINI_VOZ}` : process.env.PIPER_VOZ;
  const chave = createHash("sha256").update(`${qual}|${voz}|${texto}`).digest("hex").slice(0, 32);
  await mkdir(CACHE, { recursive: true });
  const destino = path.join(CACHE, `${chave}.wav`);
  if (await existe(destino)) return destino;

  const temporario = `${destino}.${process.pid}.tmp.wav`;
  if (qual === "gemini") await gemini(texto, temporario);
  else if (qual === "piper") await piper(texto, temporario);
  else throw new Error(`VOZ desconhecida: ${qual}`);
  await rename(temporario, destino);
  return destino;
}

function piper(texto, destino) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.env.PIPER_BIN, ["-m", process.env.PIPER_VOZ, "--length-scale", "1.15", "-f", destino]);
    let erro = "";
    p.stderr.on("data", (d) => (erro += d));
    p.on("error", reject);
    p.on("close", (codigo) => (codigo === 0 ? resolve() : reject(new Error(`piper saiu com ${codigo}: ${erro.slice(-400)}`))));
    p.stdin.end(texto);
  });
}

// API Interactions do Gemini (docs: aistudio.google.com/docs/speech-generation, conferido em 30/11/2026).
// A resposta traz o audio em base64: WAV 24 kHz mono nos modelos 3.8, PCM cru (audio/l16) nos anteriores.
async function gemini(texto, destino) {
  const resposta = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      model: GEMINI_MODELO,
      input: [{
        type: "user_input",
        content: [{ type: "text", text: texto, annotations: [{ type: "speech_metadata", style: GEMINI_ESTILO }] }],
      }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: GEMINI_VOZ }] },
    }),
  });
  if (!resposta.ok) throw new Error(`Gemini TTS ${resposta.status}: ${(await resposta.text()).slice(0, 400)}`);
  const corpo = await resposta.json();
  const audios = (corpo.steps || [])
    .filter((s) => s.type === "model_output")
    .flatMap((s) => s.content || [])
    .filter((c) => c.type === "audio" && c.data);
  const audio = audios.at(-1) || corpo.output_audio;
  if (!audio?.data) throw new Error("Gemini TTS: resposta sem audio");
  const bytes = Buffer.from(audio.data, "base64");
  if (bytes.subarray(0, 4).toString() === "RIFF") {
    await writeFile(destino, bytes);
  } else {
    const cru = `${destino}.pcm`;
    await writeFile(cru, bytes);
    await ffmpeg(["-f", "s16le", "-ar", String(audio.sample_rate || 24000), "-ac", "1", "-i", cru, destino]);
  }
}
