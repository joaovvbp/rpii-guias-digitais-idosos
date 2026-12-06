// Desenha os quadros do video: abertura, um trecho por passo e o fim.
//
// Passo: primeiro o texto em tela cheia, depois o print inteiro com um zoom leve na regiao
// do toque (ver desenhistaPasso).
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

const MARGEM = 40;
const ZOOM = 1.3;          // zoom leve: aproxima da regiao do toque sem perder o contexto
export const ATRASO_TEXTO = 0.5;  // a fala comeca depois que o texto aparece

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

/**
 * Cria o desenhista de um passo. `imagem` ja carregada; `marca` em % ({x, y, l, a}).
 *
 * Linha do tempo: o texto do passo ocupa a tela enquanto a voz le; um fade troca o texto
 * pelo print inteiro; o print aproxima de leve da regiao do toque (com o destaque), volta
 * para a tela inteira e some num fade para a cor da marca, onde entra o proximo passo.
 * Antes de desenhar, chame `desenhar.duracao(segundosDeFala)` para montar os tempos.
 */
export function desenhistaPasso({ imagem, frase, numero, total, marca }) {
  const canvas = createCanvas(LARGURA, ALTURA);
  const ctx = canvas.getContext("2d");
  const folga = 24;
  const base = Math.min((LARGURA - 2 * folga) / imagem.width, (ALTURA - 2 * folga) / imagem.height);

  // Centro e tamanho do toque em pixels da imagem (o retangulo da marca).
  const alvo = marca
    ? {
        x: ((marca.x + (marca.l || 0) / 2) / 100) * imagem.width,
        y: ((marca.y + (marca.a || 0) / 2) / 100) * imagem.height,
        l: Math.max(((marca.l || 0) / 100) * imagem.width, 0.09 * imagem.width),
        a: Math.max(((marca.a || 0) / 100) * imagem.height, 0.09 * imagem.width),
      }
    : null;

  // Texto do passo: desenhado uma vez numa tela propria e reaproveitado em cada quadro.
  const telaTexto = createCanvas(LARGURA, ALTURA);
  const ct = telaTexto.getContext("2d");
  ct.fillStyle = CORES.marca;
  ct.fillRect(0, 0, LARGURA, ALTURA);
  ct.fillStyle = "rgba(255,255,255,0.8)";
  ct.font = "34px GuiaTexto";
  ct.textAlign = "center";
  ct.textBaseline = "middle";
  ct.fillText(`Passo ${numero} de ${total}`, LARGURA / 2, ALTURA / 2 - 300);
  const legenda = ajustar(ct, frase, LARGURA - 2 * MARGEM - 20, [70, 62, 54, 48, 42], 7);
  ct.fillStyle = CORES.texto;
  ct.font = `${legenda.tamanho}px Guia`;
  bloco(ct, legenda, LARGURA / 2, ALTURA / 2 + 20);

  // Tempos (segundos), montados por duracao().
  let T = null;
  function duracao(fala) {
    const texto = Math.max(2.2, ATRASO_TEXTO + fala + 0.4);
    const t = { texto, fadeEntra: 0.5, parado: 0.8 };
    if (alvo) Object.assign(t, { zoomIn: 1.0, perto: 1.8, zoomOut: 0.9, depois: 0.3 });
    else Object.assign(t, { zoomIn: 0, perto: 2.5, zoomOut: 0, depois: 0 });
    t.fadeSai = 0.5;
    t.iPrint = t.texto + t.fadeEntra;
    t.iZoom = t.iPrint + t.parado;
    t.iPerto = t.iZoom + t.zoomIn;
    t.iVolta = t.iPerto + t.perto;
    t.iFim = t.iVolta + t.zoomOut + t.depois;
    t.total = t.iFim + t.fadeSai;
    T = t;
    return t.total;
  }

  // Mantem a janela visivel dentro da imagem quando ela e maior que a tela.
  function centro(z, c) {
    const meiaL = LARGURA / 2 / (base * z);
    const meiaA = ALTURA / 2 / (base * z);
    const prende = (v, meia, tamanho) => (2 * meia >= tamanho ? tamanho / 2 : Math.min(Math.max(v, meia), tamanho - meia));
    return { x: prende(c.x, meiaL, imagem.width), y: prende(c.y, meiaA, imagem.height) };
  }

  function desenharPrint(t) {
    ctx.fillStyle = CORES.fundoTela;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
    // p: 0 com a tela inteira, 1 com o zoom completo
    let p = 0;
    if (alvo) {
      if (t < T.iPerto) p = suave((t - T.iZoom) / T.zoomIn);
      else if (t < T.iVolta) p = 1;
      else p = 1 - suave((t - T.iVolta) / T.zoomOut);
    }
    const z = 1 + (ZOOM - 1) * p;
    const meio = { x: imagem.width / 2, y: imagem.height / 2 };
    const c = centro(z, alvo ? { x: meio.x + (alvo.x - meio.x) * p, y: meio.y + (alvo.y - meio.y) * p } : meio);
    const escala = base * z;
    const ox = LARGURA / 2 - c.x * escala;
    const oy = ALTURA / 2 - c.y * escala;

    ctx.save();
    retanguloArredondado(ctx, ox, oy, imagem.width * escala, imagem.height * escala, 26 * z);
    ctx.clip();
    ctx.drawImage(imagem, ox, oy, imagem.width * escala, imagem.height * escala);
    ctx.restore();

    // Toque: aparece quando o zoom comeca, pulsa enquanto esta perto e some na volta.
    // Marca quase quadrada vira circulo; comprida (uma linha de lista) vira retangulo arredondado.
    if (!alvo || t < T.iZoom) return;
    const desde = t - T.iZoom;
    const entrada = Math.min(1, desde / 0.3) * (t < T.iVolta ? 1 : 1 - suave((t - T.iVolta) / T.zoomOut));
    if (entrada <= 0) return;
    const tx = ox + alvo.x * escala;
    const ty = oy + alvo.y * escala;
    let l = Math.max(alvo.l * escala + 28, 68);
    let a = Math.max(alvo.a * escala + 28, 68);
    const proporcao = l / a;
    const redonda = proporcao > 0.6 && proporcao < 1.6; // mesma regra do editor
    if (redonda) l = a = Math.max(l, a);
    const pulso = (1 + 0.06 * Math.sin((2 * Math.PI * desde) / 1.1)) * (0.6 + 0.4 * Math.min(1, desde / 0.3));
    const onda = (desde % 1.4) / 1.4;
    const forma = (k) => {
      const fl = l * k;
      const fa = a * k;
      ctx.beginPath();
      ctx.roundRect(tx - fl / 2, ty - fa / 2, fl, fa, redonda ? Math.min(fl, fa) / 2 : Math.min(24, Math.min(fl, fa) / 2));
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

  function desenhar(t) {
    if (!T) duracao(0);
    if (t < T.texto) {
      ctx.drawImage(telaTexto, 0, 0);
    } else if (t < T.iPrint) {
      desenharPrint(t);
      ctx.globalAlpha = 1 - suave((t - T.texto) / T.fadeEntra);
      ctx.drawImage(telaTexto, 0, 0);
      ctx.globalAlpha = 1;
    } else {
      desenharPrint(t);
      if (t >= T.iFim) {
        ctx.globalAlpha = suave((t - T.iFim) / T.fadeSai);
        ctx.fillStyle = CORES.marca;
        ctx.fillRect(0, 0, LARGURA, ALTURA);
        ctx.globalAlpha = 1;
      }
    }
    return ctx.getImageData(0, 0, LARGURA, ALTURA).data;
  }
  desenhar.duracao = duracao;
  return desenhar;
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
