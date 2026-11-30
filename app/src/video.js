// Conversa com o servidor de video e com a tela de compartilhar do celular.
import { dados, extensao, tituloCompleto } from "./dados/index.js";

const SERVIDOR = (import.meta.env.VITE_SERVIDOR_URL || "").replace(/\/$/, "");

/** Problemas que impedem gerar o video, em frases para o cuidador. */
export function pendencias(guia) {
  const lista = [];
  if (!guia.titulo.trim()) lista.push("Dê um nome ao guia (o que a pessoa vai aprender).");
  if (guia.passos.length === 0) lista.push("Adicione pelo menos um passo.");
  guia.passos.forEach((p, i) => {
    if (!p.imagem) lista.push(`Passo ${i + 1}: falta o print da tela.`);
    if (!p.frase.trim()) lista.push(`Passo ${i + 1}: falta escrever o que fazer.`);
    if (p.voz === "gravada" && !p.audio) lista.push(`Passo ${i + 1}: falta gravar a sua voz (ou escolha a voz do app).`);
  });
  if (guia.passos.length > 12) lista.push("No máximo 12 passos por vídeo.");
  return lista;
}

/** Manda o guia e os arquivos para o servidor e devolve o MP4. */
export async function gerarVideo(guia) {
  const form = new FormData();
  const passos = [];
  for (const [i, p] of guia.passos.entries()) {
    const imagem = await dados.lerArquivo(p.imagem);
    const nomeImagem = `passo${i + 1}.${extensao(imagem)}`;
    form.append(nomeImagem, imagem, nomeImagem);
    const passo = { frase: p.frase.trim(), imagem: nomeImagem, marca: p.marca || undefined };
    if (p.voz === "gravada" && p.audio) {
      const audio = await dados.lerArquivo(p.audio);
      const nomeAudio = `voz${i + 1}.${extensao(audio)}`;
      form.append(nomeAudio, audio, nomeAudio);
      passo.audio = nomeAudio;
    }
    passos.push(passo);
  }
  form.append("guia", JSON.stringify({ titulo: guia.titulo.trim(), autor: guia.autor.trim(), passos }));

  const token = await dados.token();
  let resposta;
  try {
    resposta = await fetch(`${SERVIDOR}/api/video`, {
      method: "POST",
      body: form,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Não consegui falar com o servidor de vídeo. Confira a internet e tente de novo.");
  }
  if (!resposta.ok) {
    let msg = "Não consegui montar o vídeo. Tente de novo.";
    try {
      msg = (await resposta.json()).erro || msg;
    } catch {}
    throw new Error(msg);
  }
  const blob = await resposta.blob();
  return { blob: new Blob([blob], { type: "video/mp4" }), duracao: Number(resposta.headers.get("X-Duracao")) || null };
}

export function nomeDoArquivo(titulo) {
  const base = tituloCompleto(titulo || "guia")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `${base || "guia"}.mp4`;
}

export function podeCompartilharArquivo(blob, nome) {
  if (!navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [new File([blob], nome, { type: "video/mp4" })] });
  } catch {
    return false;
  }
}

/**
 * Abre a tela de compartilhar do celular com o video (o WhatsApp aparece la).
 * Precisa de https e de um toque do usuario. Devolve false se o navegador nao compartilha arquivos.
 */
export async function compartilhar(blob, titulo) {
  const nome = nomeDoArquivo(titulo);
  if (!podeCompartilharArquivo(blob, nome)) return false;
  try {
    await navigator.share({ files: [new File([blob], nome, { type: "video/mp4" })], title: tituloCompleto(titulo) });
  } catch (e) {
    if (e.name !== "AbortError") throw e;
  }
  return true;
}

export function baixar(blob, titulo) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeDoArquivo(titulo);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
