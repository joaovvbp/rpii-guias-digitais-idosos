import { useRef, useState } from "react";

// Mostra o print e deixa o cuidador marcar onde a pessoa deve tocar. A marca e guardada
// como no FORMATO.md: retangulo em % da imagem ({ x, y, l, a }, canto de cima a esquerda).
//
// Tocar na imagem coloca a marca ali; arrastar a marca move; puxar uma das bolinhas dos
// cantos muda o tamanho. Quase quadrada ela aparece como circulo; comprida, como um
// retangulo de cantos arredondados (o video desenha igual).
const LADO = 12;   // tamanho padrao: 12% da largura da imagem, quadrada em pixels
const MINIMO = 4;  // menor lado, em % da largura

const limitar = (v, min, max) => Math.min(Math.max(v, min), max);

export function circular(marca, proporcaoImagem) {
  // proporcaoImagem = largura / altura da imagem; compara os lados em pixels
  const l = marca.l * proporcaoImagem;
  const r = l / marca.a;
  return r > 0.6 && r < 1.6;
}

export default function MarcarToque({ src, marca, onMarcar, alt }) {
  const ref = useRef(null);
  const arrasto = useRef(null);
  const [local, setLocalEstado] = useState(null); // marca durante o arrasto (salva so no fim)
  const localRef = useRef(null);
  const setLocal = (m) => {
    localRef.current = m;
    setLocalEstado(m);
  };
  const [prop, setProp] = useState(null);   // largura / altura da imagem na tela

  const atual = local || marca;
  const atualAgora = () => localRef.current || marca; // sem esperar o proximo render

  function ponto(e) {
    const r = ref.current.querySelector("img").getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, r };
  }

  function apertar(e) {
    if (!prop) return;
    const p = ponto(e);
    if (p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100) return;
    const canto = e.target.dataset?.canto;
    let m = atualAgora();
    if (canto && m) {
      // fixa o canto oposto e muda o tamanho a partir dele
      const fixo = {
        x: canto.includes("e") ? m.x : m.x + m.l,
        y: canto.includes("s") ? m.y : m.y + m.a,
      };
      arrasto.current = { modo: "tamanho", fixo };
    } else if (e.target.dataset?.corpo && m) {
      arrasto.current = { modo: "mover", dx: p.x - m.x, dy: p.y - m.y };
    } else {
      const l = m ? m.l : LADO;
      const a = m ? m.a : LADO * prop;
      m = { x: p.x - l / 2, y: p.y - a / 2, l, a };
      arrasto.current = { modo: "mover", dx: l / 2, dy: a / 2 };
      setLocal(ajustar(m));
    }
    try {
      ref.current.setPointerCapture(e.pointerId);
    } catch {
      // sem captura o arrasto ainda funciona enquanto o dedo estiver em cima da imagem
    }
    e.preventDefault();
  }

  function ajustar(m) {
    const l = limitar(m.l, MINIMO, 100);
    const a = limitar(m.a, MINIMO * prop, 100);
    return {
      x: +limitar(m.x, 0, 100 - l).toFixed(2),
      y: +limitar(m.y, 0, 100 - a).toFixed(2),
      l: +l.toFixed(2),
      a: +a.toFixed(2),
    };
  }

  function mover(e) {
    const d = arrasto.current;
    if (!d) return;
    const p = ponto(e);
    const px = limitar(p.x, 0, 100);
    const py = limitar(p.y, 0, 100);
    const m = atualAgora();
    if (d.modo === "mover") {
      setLocal(ajustar({ ...m, x: px - d.dx, y: py - d.dy }));
    } else {
      const x0 = Math.min(px, d.fixo.x);
      const y0 = Math.min(py, d.fixo.y);
      setLocal(ajustar({ x: x0, y: y0, l: Math.abs(px - d.fixo.x), a: Math.abs(py - d.fixo.y) }));
    }
  }

  function soltar() {
    if (!arrasto.current) return;
    arrasto.current = null;
    if (localRef.current) onMarcar(localRef.current);
    setLocal(null);
  }

  function teclado(e) {
    // Pelo teclado: Enter marca o centro; setas movem; Shift + setas mudam o tamanho.
    if (!prop) return;
    const passo = 2;
    const m = atual || { x: 50 - LADO / 2, y: 50 - (LADO * prop) / 2, l: LADO, a: LADO * prop };
    const seta = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
    if (seta) {
      e.preventDefault();
      if (e.shiftKey) onMarcar(ajustar({ ...m, l: m.l + seta[0], a: m.a + seta[1] * prop }));
      else onMarcar(ajustar({ ...m, x: m.x + seta[0], y: m.y + seta[1] }));
    } else if (e.key === "Enter" && !atual) {
      e.preventDefault();
      onMarcar(m);
    }
  }

  return (
    <div
      ref={ref}
      className="marcar-toque"
      onPointerDown={apertar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onKeyDown={teclado}
      tabIndex={0}
      role="button"
      aria-label={
        atual
          ? "Toque marcado. Arraste para mover, puxe os cantos para mudar o tamanho, ou use as setas (Shift muda o tamanho)."
          : "Toque na imagem onde a pessoa deve tocar."
      }
    >
      <img src={src} alt={alt} onLoad={(e) => setProp(e.currentTarget.clientWidth / e.currentTarget.clientHeight)} />
      {atual && prop && (
        <div
          className={`marca ${circular(atual, prop) ? "redonda" : ""} ${local ? "arrastando" : ""}`}
          data-corpo="1"
          style={{ left: `${atual.x}%`, top: `${atual.y}%`, width: `${atual.l}%`, height: `${atual.a}%` }}
        >
          {["nw", "ne", "sw", "se"].map((c) => (
            <span key={c} className={`alca ${c}`} data-canto={c} />
          ))}
        </div>
      )}
    </div>
  );
}
