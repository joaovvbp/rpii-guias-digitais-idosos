// crypto.randomUUID e crypto.subtle so existem em https ou localhost. Pelo IP da rede local
// (celular testando o app do computador) nao existem, entao o app usa estes.

export function novoId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Hash curto (FNV-1a de 32 bits) para saber se o video ainda corresponde ao guia. */
export function assinatura(valor) {
  const texto = JSON.stringify(valor);
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

/** O que muda o video. Se isto mudar, o video salvo fica desatualizado. */
export function assinaturaDoGuia(guia) {
  return assinatura({
    titulo: guia.titulo,
    autor: guia.autor,
    passos: guia.passos.map((p) => [p.frase, p.imagem, p.marca, p.voz, p.voz === "gravada" ? p.audio : null]),
  });
}

export function novoGuia(autor = "") {
  return { id: novoId(), titulo: "", autor, passos: [], video: null, atualizado: new Date().toISOString() };
}

export function novoPasso(imagem = null) {
  return { id: novoId(), frase: "", imagem, marca: null, voz: "sintetica", audio: null };
}

/** "mandar a foto" vira "Como mandar a foto" (igual ao servidor de video). */
export function tituloCompleto(titulo) {
  const t = String(titulo || "").trim().replace(/[.?!]+$/, "");
  if (!t) return "";
  if (/^como\b/i.test(t)) return t.charAt(0).toUpperCase() + t.slice(1);
  return `Como ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
}

export function extensao(blob) {
  const tipo = blob.type || "";
  if (tipo.includes("png")) return "png";
  if (tipo.includes("jpeg")) return "jpg";
  if (tipo.includes("webp")) return "webp";
  if (tipo.includes("mp4")) return tipo.startsWith("audio") ? "m4a" : "mp4";
  if (tipo.includes("ogg")) return "ogg";
  if (tipo.includes("webm")) return "webm";
  if (tipo.includes("wav")) return "wav";
  return "bin";
}
