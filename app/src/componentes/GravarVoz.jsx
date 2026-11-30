import { Button, Group, Text } from "@mantine/core";
import { IconMicrophone, IconPlayerStopFilled, IconRefresh } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useUrlDoArquivo } from "./arquivos.js";

// Grava a voz do cuidador para um passo (voz de alguem que o idoso conhece).
// O microfone so funciona em https (ou localhost).
const LIMITE_SEGUNDOS = 45;

function formatoSuportado() {
  for (const tipo of ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"]) {
    if (window.MediaRecorder?.isTypeSupported?.(tipo)) return tipo;
  }
  return "";
}

export default function GravarVoz({ audioRef, onGravado, frase }) {
  const url = useUrlDoArquivo(audioRef);
  const [estado, setEstado] = useState("parado");
  const [segundos, setSegundos] = useState(0);
  const [erro, setErro] = useState("");
  const gravador = useRef(null);
  const relogio = useRef(null);

  useEffect(() => () => parar(true), []);

  async function gravar() {
    setErro("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setErro("Este navegador não deixa gravar aqui. Abra o app pelo endereço com https.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const tipo = formatoSuportado();
      const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
      const partes = [];
      rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (rec.descartar) return;
        const blob = new Blob(partes, { type: (rec.mimeType || "audio/webm").split(";")[0] });
        if (blob.size > 0) onGravado(blob);
      };
      rec.start();
      gravador.current = rec;
      setSegundos(0);
      setEstado("gravando");
      relogio.current = setInterval(() => {
        setSegundos((s) => {
          if (s + 1 >= LIMITE_SEGUNDOS) parar();
          return s + 1;
        });
      }, 1000);
    } catch {
      setErro("Não consegui usar o microfone. Confira a permissão do navegador.");
    }
  }

  function parar(descartar = false) {
    clearInterval(relogio.current);
    const rec = gravador.current;
    if (rec && rec.state !== "inactive") {
      rec.descartar = descartar;
      rec.stop();
    }
    gravador.current = null;
    setEstado("parado");
  }

  return (
    <div>
      {estado === "gravando" ? (
        <Group>
          <Button color="red" leftSection={<IconPlayerStopFilled />} onClick={() => parar()}>
            Parar ({segundos}s)
          </Button>
          <Text size="sm" c="dimmed" style={{ flex: 1 }}>
            Leia com calma: “{frase || "o que a pessoa deve fazer"}”
          </Text>
        </Group>
      ) : url ? (
        <Group>
          <audio src={url} controls style={{ height: 40, maxWidth: "100%" }} />
          <Button variant="default" leftSection={<IconRefresh size={18} />} onClick={gravar}>
            Gravar de novo
          </Button>
        </Group>
      ) : (
        <Button variant="light" leftSection={<IconMicrophone />} onClick={gravar}>
          Gravar minha voz
        </Button>
      )}
      {erro && (
        <Text c="red" size="sm" mt={4}>
          {erro}
        </Text>
      )}
    </div>
  );
}
