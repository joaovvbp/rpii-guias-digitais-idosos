import { useRef, useState } from "react";

// Mostra o print e deixa o cuidador tocar onde a pessoa deve tocar. A marca e guardada como
// no FORMATO.md: retangulo em % da imagem ({ x, y, l, a }, canto de cima a esquerda).
const LADO = 0.12; // tamanho padrao da marca: 12% da largura da imagem, quadrada em pixels

export default function MarcarToque({ src, marca, onMarcar, alt }) {
  const ref = useRef(null);
  const [tamanho, setTamanho] = useState(null);

  function marcar(evento) {
    const img = ref.current?.querySelector("img");
    if (!img) return;
    const r = img.getBoundingClientRect();
    const px = (evento.clientX - r.left) / r.width;
    const py = (evento.clientY - r.top) / r.height;
    if (px < 0 || px > 1 || py < 0 || py > 1) return;
    const l = LADO * 100;
    const a = LADO * 100 * (r.width / r.height);
    onMarcar({
      x: +(px * 100 - l / 2).toFixed(2),
      y: +(py * 100 - a / 2).toFixed(2),
      l: +l.toFixed(2),
      a: +a.toFixed(2),
    });
  }

  function teclado(e) {
    // Acessivel pelo teclado: Enter marca o centro; setas movem a marca.
    const passo = 2;
    const m = marca || { x: 44, y: 47, l: LADO * 100, a: 6 };
    const mover = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
    if (mover) {
      e.preventDefault();
      onMarcar({ ...m, x: m.x + mover[0], y: m.y + mover[1] });
    } else if (e.key === "Enter" && !marca) {
      e.preventDefault();
      onMarcar(m);
    }
  }

  const centro = marca && { x: marca.x + marca.l / 2, y: marca.y + marca.a / 2 };

  return (
    <div
      ref={ref}
      className="marcar-toque"
      onClick={marcar}
      onKeyDown={teclado}
      tabIndex={0}
      role="button"
      aria-label={marca ? "Toque marcado. Toque em outro lugar para mudar, ou use as setas." : "Toque na imagem onde a pessoa deve tocar."}
    >
      <img
        src={src}
        alt={alt}
        onLoad={(e) => setTamanho({ l: e.currentTarget.clientWidth, a: e.currentTarget.clientHeight })}
      />
      {centro && tamanho && (
        <span
          className="marca"
          style={{
            left: `${centro.x}%`,
            top: `${centro.y}%`,
            width: Math.max((marca.l / 100) * tamanho.l + 14, 40),
            height: Math.max((marca.a / 100) * tamanho.a + 14, 40),
          }}
        />
      )}
    </div>
  );
}
