import { useEffect, useState } from "react";
import { dados } from "../dados/index.js";

/** URL temporaria (blob:) de um arquivo guardado, para <img>, <audio> e <video>. */
export function useUrlDoArquivo(ref) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!ref) {
      setUrl(null);
      return;
    }
    let ativo = true;
    let criada = null;
    dados
      .lerArquivo(ref)
      .then((blob) => {
        if (!ativo) return;
        criada = URL.createObjectURL(blob);
        setUrl(criada);
      })
      .catch(() => ativo && setUrl(null));
    return () => {
      ativo = false;
      if (criada) URL.revokeObjectURL(criada);
    };
  }, [ref]);
  return url;
}

/**
 * Prints muito grandes (alguns celulares geram 3000+ px de altura) sao reduzidos para no
 * maximo 1600 px de altura antes de subir: o video tem 1280 px, e o envio fica mais leve.
 */
export async function prepararPrint(arquivo) {
  const LIMITE = 1600;
  try {
    const bitmap = await createImageBitmap(arquivo);
    if (bitmap.height <= LIMITE && arquivo.size < 2.5e6) {
      bitmap.close();
      return arquivo;
    }
    const escala = Math.min(1, LIMITE / bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((ok) => canvas.toBlob((b) => ok(b || arquivo), "image/jpeg", 0.9));
  } catch {
    return arquivo;
  }
}
