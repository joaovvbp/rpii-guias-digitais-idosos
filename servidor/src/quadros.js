// Desenha os quadros do video: abertura, um trecho por passo e o fim.
//
// Passo: legenda grande no alto, print da tela embaixo. O print aparece inteiro, depois a
// imagem aproxima do ponto do toque e um circulo pulsa sobre ele ate a fala acabar.
import { GlobalFonts, createCanvas } from "@napi-rs/canvas";
import path from "node:path";

const FONTES = path.resolve(import.meta.dirname, "..", "fontes");
GlobalFonts.registerFromPath(path.join(FONTES, "NotoSans-Bold.ttf"), "Guia");
GlobalFonts.registerFromPath(path.join(FONTES, "NotoSans-Regular.ttf"), "GuiaTexto");

export const LARGURA = 720;
export const ALTURA = 1280;
export const QPS = 25;

export const CORES = {
  marca: "#0B5D57",      // verde petroleo do Como Faz
  marcaClara: "#E6F2F0",
  fundoTela: "#1B1F1E",
  toque: "#FF6B1A",      // laranja do circulo de toque
  texto: "#FFFFFF",
};

const LEGENDA_ALTURA = 330;
const MARGEM = 40;
const ZOOM = 1.8;
const ZOOM_INICIO = 0.9;  // segundos com a tela inteira
const ZOOM_DURA = 0.8;
const TOQUE_INICIO = 0.4;

const suave = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Quebra o texto em linhas que cabem na largura, com a fonte ja definida no contexto. */
function linhas(ctx, texto, largura) {
  const saida = [];
  for (const paragrafo of String(texto).split("\n")) {
    let atual = "";
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (ctx.measureText(tentativa).width <= largura || !atual) atual = tentativa;
      else {
        saida.push(atual);
        atual = palavra;
      }
    }
    if (atual) saida.push(atual);
  }
  return saida;
}

/** Escolhe o maior tamanho de fonte (entre os dados) em que o texto cabe em maxLinhas. */
function ajustar(ctx, texto, largura, tamanhos, maxLinhas, familia = "Guia") {
  for (const t of tamanhos) {
    ctx.font = `${t}px ${familia}`;
    const l = linhas(ctx, texto, largura);
    if (l.length <= maxLinhas) return { tamanho: t, linhas: l };
  }
  const t = tamanhos.at(-1);
  ctx.font = `${t}px ${familia}`;
  return { tamanho: t, linhas: linhas(ctx, texto, largura).slice(0, maxLinhas) };
}

function bloco(ctx, { linhas: ls, tamanho }, x, yCentro, alinhamento = "center", entre = 1.22) {
  ctx.textAlign = alinhamento;
  ctx.textBaseline = "middle";
  const altura = tamanho * entre;
  const y0 = yCentro - ((ls.length - 1) * altura) / 2;
  ls.forEach((l, i) => ctx.fillText(l, x, y0 + i * altura));
}

function retanguloArredondado(ctx, x, y, l, a, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, l, a, r);
}

/** Cria o desenhista de um passo. `imagem` ja carregada; `marca` em % ({x, y, l, a}). */
export function desenhistaPasso({ imagem, frase, numero, total, marca }) {
  const canvas = createCanvas(LARGURA, ALTURA);
  const ctx = canvas.getContext("2d");
  const area = { x: 0, y: LEGENDA_ALTURA, l: LARGURA, a: ALTURA - LEGENDA_ALTURA };
  const folga = 28;
  const base = Math.min((area.l - 2 * folga) / imagem.width, (area.a - 2 * folga) / imagem.height);

  // Centro e tamanho do toque em pixels da imagem (o retangulo da marca).
  const alvo = marca
    ? {
        x: ((marca.x + (marca.l || 0) / 2) / 100) * imagem.width,
        y: ((marca.y + (marca.a || 0) / 2) / 100) * imagem.height,
        l: Math.max(((marca.l || 0) / 100) * imagem.width, 0.09 * imagem.width),
        a: Math.max(((marca.a || 0) / 100) * imagem.height, 0.09 * imagem.width),
      }
    : null;

  ctx.font = "52px Guia";
  const legenda = ajustar(ctx, frase, LARGURA - 2 * MARGEM, [52, 46, 40, 35], 4);

  // Mantem a janela visivel dentro da imagem quando ela e maior que a area.
  function centro(z, c) {
    const meiaL = area.l / 2 / (base * z);
    const meiaA = area.a / 2 / (base * z);
    const prende = (v, meia, tamanho) => (2 * meia >= tamanho ? tamanho / 2 : Math.min(Math.max(v, meia), tamanho - meia));
    return { x: prende(c.x, meiaL, imagem.width), y: prende(c.y, meiaA, imagem.height) };
  }

  return function desenhar(t) {
    // Legenda
    ctx.fillStyle = CORES.marca;
    ctx.fillRect(0, 0, LARGURA, LEGENDA_ALTURA);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "28px GuiaTexto";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`Passo ${numero} de ${total}`, MARGEM, 46);
    ctx.fillStyle = CORES.texto;
    ctx.font = `${legenda.tamanho}px Guia`;
    bloco(ctx, legenda, LARGURA / 2, 70 + (LEGENDA_ALTURA - 70) / 2);

    // Tela
    ctx.fillStyle = CORES.fundoTela;
    ctx.fillRect(area.x, area.y, area.l, area.a);
    const p = alvo ? suave((t - ZOOM_INICIO) / ZOOM_DURA) : 0;
    const z = 1 + (ZOOM - 1) * p;
    const meio = { x: imagem.width / 2, y: imagem.height / 2 };
    const c = centro(z, alvo ? { x: meio.x + (alvo.x - meio.x) * p, y: meio.y + (alvo.y - meio.y) * p } : meio);
    const escala = base * z;
    const ox = area.x + area.l / 2 - c.x * escala;
    const oy = area.y + area.a / 2 - c.y * escala;

    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.l, area.a);
    ctx.clip();
    retanguloArredondado(ctx, ox, oy, imagem.width * escala, imagem.height * escala, 26 * z);
    ctx.clip();
    ctx.drawImage(imagem, ox, oy, imagem.width * escala, imagem.height * escala);
    ctx.restore();

    // Toque: aparece com um pulo e depois pulsa, com uma onda saindo. Marca quase quadrada
    // vira circulo; marca comprida (uma linha de lista, um campo) vira uma pilula.
    if (alvo && t >= TOQUE_INICIO) {
      const tx = ox + alvo.x * escala;
      const ty = oy + alvo.y * escala;
      let l = Math.max(alvo.l * escala + 28, 68);
      let a = Math.max(alvo.a * escala + 28, 68);
      const proporcao = l / a;
      if (proporcao > 0.6 && proporcao < 1.6) l = a = Math.max(l, a);
      const entrada = Math.min(1, (t - TOQUE_INICIO) / 0.25);
      const pulso = (1 + 0.06 * Math.sin((2 * Math.PI * (t - TOQUE_INICIO)) / 1.1)) * (0.6 + 0.4 * entrada);
      const onda = ((t - TOQUE_INICIO) % 1.4) / 1.4;
      const forma = (k) => {
        const fl = l * k;
        const fa = a * k;
        ctx.beginPath();
        ctx.roundRect(tx - fl / 2, ty - fa / 2, fl, fa, Math.min(fl, fa) / 2);
      };

      ctx.save();
      forma(pulso * (1 + 0.25 * onda) + (0.35 * onda * 40) / Math.min(l, a));
      ctx.strokeStyle = `rgba(255,107,26,${0.6 * (1 - onda) * entrada})`;
      ctx.lineWidth = 6;
      ctx.stroke();

      forma(pulso);
      ctx.fillStyle = `rgba(255,107,26,${0.16 * entrada})`;
      ctx.fill();
      ctx.lineWidth = 13;
      ctx.strokeStyle = `rgba(255,255,255,${0.95 * entrada})`;
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.strokeStyle = CORES.toque;
      ctx.globalAlpha = entrada;
      ctx.stroke();
      ctx.restore();
    }
    return ctx.getImageData(0, 0, LARGURA, ALTURA).data;
  };
}

/** Abertura e fim: fundo da marca, um titulo grande e textos menores. */
export function desenhistaCartao({ titulo, linhasMenores = [], rodape = "Como Faz" }) {
  const canvas = createCanvas(LARGURA, ALTURA);
  const ctx = canvas.getContext("2d");
  const grande = ajustar(ctx, titulo, LARGURA - 2 * MARGEM - 20, [76, 66, 58, 50], 5);
  const menores = linhasMenores.map((texto) => ajustar(ctx, texto, LARGURA - 2 * MARGEM - 20, [38, 34], 3, "GuiaTexto"));

  // Sem animacao de entrada: o primeiro quadro vira a miniatura do video no WhatsApp,
  // entao o titulo ja precisa estar nele.
  return function desenhar() {
    const entrada = 1;
    ctx.fillStyle = CORES.marca;
    ctx.fillRect(0, 0, LARGURA, ALTURA);

    ctx.globalAlpha = entrada;
    ctx.fillStyle = CORES.texto;
    const alturaGrande = grande.linhas.length * grande.tamanho * 1.22;
    const alturaMenores = menores.reduce((s, m) => s + m.linhas.length * m.tamanho * 1.3 + 36, 0);
    let y = (ALTURA - alturaGrande - alturaMenores) / 2 - 40 + (1 - entrada) * 30;
    ctx.font = `${grande.tamanho}px Guia`;
    bloco(ctx, grande, LARGURA / 2, y + alturaGrande / 2);
    y += alturaGrande + 48;

    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (const m of menores) {
      const h = m.linhas.length * m.tamanho * 1.3;
      ctx.font = `${m.tamanho}px GuiaTexto`;
      bloco(ctx, m, LARGURA / 2, y + h / 2, "center", 1.3);
      y += h + 36;
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "30px Guia";
    ctx.textAlign = "center";
    ctx.fillText(rodape, LARGURA / 2, ALTURA - 90);
    return ctx.getImageData(0, 0, LARGURA, ALTURA).data;
  };
}
