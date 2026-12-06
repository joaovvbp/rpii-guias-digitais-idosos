// API do servidor de video.
//
//   GET  /api/saude   -> { ok, voz }
//   POST /api/video   -> video/mp4
//        multipart: campo "guia" (JSON do guia, ver src/video.js) e os arquivos que ele cita,
//        cada um com o nome do campo igual ao nome usado no guia (ex.: "passo1.png").
//
// Variaveis: PORT (8787), ORIGENS (origens liberadas no CORS, separadas por virgula; padrao *),
// SUPABASE_URL e SUPABASE_ANON_KEY (se definidas, so aceita pedido com sessao valida do app),
// LIMITE_DIA e LIMITE_USUARIO_DIA (videos por dia no total e por conta; padrao 100 e 20),
// e as de voz em src/voz.js.
import express from "express";
import multer from "multer";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MAX_PASSOS, montarVideo, validar } from "./video.js";
import { provedor } from "./voz.js";

const app = express();
const porta = Number(process.env.PORT || 8787);
const origens = (process.env.ORIGENS || "*").split(",").map((o) => o.trim()).filter(Boolean);
const TIPOS = /^(image\/(png|jpeg|webp)|audio\/(webm|ogg|mp4|mpeg|wav|x-wav|aac|x-m4a)|video\/webm)$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 2 * MAX_PASSOS, fields: 4 },
  fileFilter: (_req, arquivo, ok) => ok(null, TIPOS.test(arquivo.mimetype)),
});

app.use((req, res, next) => {
  const origem = req.headers.origin;
  if (origem && (origens.includes("*") || origens.includes(origem))) {
    res.setHeader("Access-Control-Allow-Origin", origens.includes("*") ? "*" : origem);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "authorization, content-type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// Com Supabase configurado, o pedido precisa vir de alguem logado no app.
async function exigirSessao(req, res, next) {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon } = process.env;
  if (!url || !anon) return next();
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ erro: "entre na sua conta para gerar o vídeo" });
  try {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
    if (!r.ok) return res.status(401).json({ erro: "sessão expirada, entre de novo" });
    req.usuario = (await r.json()).id;
    next();
  } catch (e) {
    next(e);
  }
}

// Teto de videos por dia (no total e por conta), para o custo da nuvem nunca sair da faixa
// gratis. O contador fica na memoria: zera se a instancia reiniciar, o que so acontece
// depois de um tempo sem pedidos.
const LIMITE_DIA = Number(process.env.LIMITE_DIA || 100);
const LIMITE_USUARIO_DIA = Number(process.env.LIMITE_USUARIO_DIA || 20);
const contagem = { dia: "", total: 0, porUsuario: new Map() };
const hoje = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

function limitarPorDia(req, res, next) {
  if (contagem.dia !== hoje()) Object.assign(contagem, { dia: hoje(), total: 0, porUsuario: new Map() });
  const quem = req.usuario || "anonimo";
  const meus = contagem.porUsuario.get(quem) || 0;
  if (contagem.total >= LIMITE_DIA || meus >= LIMITE_USUARIO_DIA) {
    console.warn(`limite do dia: total ${contagem.total}, ${quem} ${meus}`);
    return res.status(429).json({ erro: "Chegamos ao limite de vídeos de hoje. Tente de novo amanhã." });
  }
  contagem.total += 1;
  contagem.porUsuario.set(quem, meus + 1);
  next();
}

// Um video por vez: a montagem usa a CPU inteira, e na nuvem a maquina e pequena.
let fila = Promise.resolve();
const naFila = (tarefa) => {
  const vez = fila.then(tarefa, tarefa);
  fila = vez.catch(() => {});
  return vez;
};

app.get("/api/saude", (_req, res) => res.json({ ok: true, voz: provedor() }));

app.post("/api/video", exigirSessao, limitarPorDia, upload.any(), async (req, res) => {
  let pasta;
  try {
    const guia = JSON.parse(req.body?.guia || "null");
    validar(guia);
    pasta = await mkdtemp(path.join(os.tmpdir(), "comofaz-pedido-"));
    const nomes = new Set();
    for (const arquivo of req.files || []) {
      const nome = path.basename(arquivo.fieldname);
      nomes.add(nome);
      await writeFile(path.join(pasta, nome), arquivo.buffer);
    }
    for (const [i, p] of guia.passos.entries()) {
      p.imagem = path.basename(p.imagem);
      if (!nomes.has(p.imagem)) throw new Error(`passo ${i + 1}: o print "${p.imagem}" não veio no pedido`);
      if (p.audio) {
        p.audio = path.basename(p.audio);
        if (!nomes.has(p.audio)) throw new Error(`passo ${i + 1}: o áudio "${p.audio}" não veio no pedido`);
      }
    }
    const saida = path.join(pasta, "video.mp4");
    const inicio = Date.now();
    const info = await naFila(() => montarVideo({ guia, pasta, saida }));
    console.log(`video: ${guia.passos.length} passos, ${info.duracao.toFixed(1)} s, ${((Date.now() - inicio) / 1000).toFixed(1)} s para gerar`);
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("X-Duracao", info.duracao.toFixed(1));
    res.setHeader("Access-Control-Expose-Headers", "X-Duracao");
    res.send(await readFile(saida));
  } catch (e) {
    const doUsuario = e instanceof SyntaxError || /passo|guia|titulo|marca|print|áudio/i.test(e.message);
    console.error("erro no video:", e.message);
    res.status(doUsuario ? 400 : 500).json({ erro: doUsuario ? e.message : "não consegui montar o vídeo, tente de novo" });
  } finally {
    if (pasta) await rm(pasta, { recursive: true, force: true });
  }
});

app.listen(porta, () => console.log(`servidor de video em http://localhost:${porta} (voz: ${provedor()})`));
