import {
  ActionIcon,
  Button,
  Card,
  Center,
  FileButton,
  Group,
  Loader,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconArrowDown, IconArrowUp, IconPhotoPlus, IconPlus, IconTrash, IconVideo } from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { prepararPrint, useUrlDoArquivo } from "../componentes/arquivos.js";
import GravarVoz from "../componentes/GravarVoz.jsx";
import MarcarToque from "../componentes/MarcarToque.jsx";
import { dados, novoPasso, tituloCompleto } from "../dados/index.js";

const FRASE_LONGA = 110;
const MAX_PASSOS = 12;

function Passo({ passo, numero, total, mudar, mover, apagar, trocarPrint }) {
  const url = useUrlDoArquivo(passo.imagem);
  const [subindo, setSubindo] = useState(false);

  async function escolher(arquivo) {
    if (!arquivo) return;
    setSubindo(true);
    try {
      await trocarPrint(arquivo);
    } finally {
      setSubindo(false);
    }
  }

  return (
    <Card withBorder padding="md">
      <Group justify="space-between" mb="sm">
        <Title order={4}>Passo {numero}</Title>
        <Group gap={4}>
          <ActionIcon variant="subtle" color="gray" size="lg" disabled={numero === 1} onClick={() => mover(-1)} aria-label="Subir passo">
            <IconArrowUp size={20} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="gray" size="lg" disabled={numero === total} onClick={() => mover(1)} aria-label="Descer passo">
            <IconArrowDown size={20} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="red" size="lg" onClick={apagar} aria-label="Apagar passo">
            <IconTrash size={20} />
          </ActionIcon>
        </Group>
      </Group>

      <Stack gap="sm">
        {passo.imagem ? (
          <div>
            <Center>
              {url ? (
                <MarcarToque
                  src={url}
                  marca={passo.marca}
                  onMarcar={(marca) => mudar({ marca })}
                  alt={`Print do passo ${numero}`}
                />
              ) : (
                <Loader />
              )}
            </Center>
            <Group justify="space-between" mt={6}>
              <Text size="sm" c={passo.marca ? "dimmed" : "toque.7"} fw={passo.marca ? 400 : 700}>
                {passo.marca ? "Arraste a marca para mover. Puxe as bolinhas dos cantos para mudar o tamanho." : "Toque na imagem onde a pessoa deve tocar."}
              </Text>
              <FileButton onChange={escolher} accept="image/png,image/jpeg,image/webp">
                {(props) => (
                  <Button {...props} variant="subtle" size="compact-sm" loading={subindo}>
                    Trocar print
                  </Button>
                )}
              </FileButton>
            </Group>
          </div>
        ) : (
          <FileButton onChange={escolher} accept="image/png,image/jpeg,image/webp">
            {(props) => (
              <Button {...props} variant="light" size="lg" h={120} leftSection={<IconPhotoPlus />} loading={subindo}>
                Escolher o print da tela
              </Button>
            )}
          </FileButton>
        )}

        <Textarea
          label="O que a pessoa deve fazer"
          placeholder="Ex.: Toque no clipe de papel, ao lado de onde se escreve."
          autosize
          minRows={2}
          value={passo.frase}
          onChange={(e) => mudar({ frase: e.target.value })}
          description={
            passo.frase.length > FRASE_LONGA
              ? `Frase longa (${passo.frase.length} letras). Frases curtas ficam maiores no vídeo e são mais fáceis de seguir.`
              : "Uma ação só, com palavras simples."
          }
          styles={passo.frase.length > FRASE_LONGA ? { description: { color: "var(--mantine-color-toque-7)" } } : undefined}
        />

        <div>
          <Text size="sm" fw={500} mb={4}>
            Voz
          </Text>
          <SegmentedControl
            value={passo.voz}
            onChange={(voz) => mudar({ voz })}
            data={[
              { value: "sintetica", label: "Voz do app" },
              { value: "gravada", label: "Minha voz" },
            ]}
          />
          {passo.voz === "gravada" && (
            <div style={{ marginTop: 8 }}>
              <GravarVoz audioRef={passo.audio} frase={passo.frase} onGravado={(blob) => mudar({}, { audio: blob })} />
            </div>
          )}
        </div>
      </Stack>
    </Card>
  );
}

export default function Editor() {
  const { id } = useParams();
  const navegar = useNavigate();
  const [guia, setGuia] = useState(null);
  const [estado, setEstado] = useState("salvo");
  const [adicionando, setAdicionando] = useState(false);
  const atual = useRef(null);
  const temporizador = useRef(null);

  useEffect(() => {
    dados.obterGuia(id).then((g) => {
      if (!g) return navegar("/", { replace: true });
      atual.current = g;
      setGuia(g);
    });
  }, [id, navegar]);

  const salvarAgora = useCallback(async () => {
    clearTimeout(temporizador.current);
    temporizador.current = null;
    if (!atual.current) return;
    setEstado("salvando");
    try {
      await dados.salvarGuia(atual.current);
      setEstado("salvo");
    } catch (e) {
      setEstado("erro");
      notifications.show({ color: "red", message: `Não consegui salvar: ${e.message}` });
    }
  }, []);

  // Salva sozinho um pouco depois de cada mudanca, e ao sair da pagina.
  useEffect(() => () => temporizador.current && salvarAgora(), [salvarAgora]);

  function atualizar(novo) {
    atual.current = novo;
    setGuia(novo);
    setEstado("pendente");
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(salvarAgora, 700);
  }

  const mudarGuia = (campos) => atualizar({ ...atual.current, ...campos });
  const mudarPasso = (pid, campos) =>
    atualizar({ ...atual.current, passos: atual.current.passos.map((p) => (p.id === pid ? { ...p, ...campos } : p)) });

  async function subirPrint(arquivo) {
    return dados.salvarArquivo(await prepararPrint(arquivo));
  }

  async function adicionarPrints(arquivos) {
    const lista = (Array.isArray(arquivos) ? arquivos : [arquivos]).filter(Boolean);
    const livres = MAX_PASSOS - atual.current.passos.length;
    if (lista.length > livres) notifications.show({ message: `Cabem no máximo ${MAX_PASSOS} passos; usei os ${livres} primeiros prints.` });
    setAdicionando(true);
    try {
      const novos = [];
      for (const arquivo of lista.slice(0, Math.max(livres, 0))) novos.push(novoPasso(await subirPrint(arquivo)));
      atualizar({ ...atual.current, passos: [...atual.current.passos, ...novos] });
    } catch (e) {
      notifications.show({ color: "red", message: `Não consegui guardar o print: ${e.message}` });
    } finally {
      setAdicionando(false);
    }
  }

  async function trocarPrint(passo, arquivo) {
    try {
      const ref = await subirPrint(arquivo);
      const antigo = passo.imagem;
      mudarPasso(passo.id, { imagem: ref, marca: null });
      dados.apagarArquivo(antigo).catch(() => {});
    } catch (e) {
      notifications.show({ color: "red", message: `Não consegui guardar o print: ${e.message}` });
    }
  }

  async function mudarComArquivo(passo, campos, { audio } = {}) {
    if (!audio) return mudarPasso(passo.id, campos);
    try {
      const ref = await dados.salvarArquivo(audio);
      const antigo = passo.audio;
      mudarPasso(passo.id, { ...campos, audio: ref });
      dados.apagarArquivo(antigo).catch(() => {});
    } catch (e) {
      notifications.show({ color: "red", message: `Não consegui guardar a gravação: ${e.message}` });
    }
  }

  function mover(i, delta) {
    const passos = [...atual.current.passos];
    const [p] = passos.splice(i, 1);
    passos.splice(i + delta, 0, p);
    atualizar({ ...atual.current, passos });
  }

  function apagarPasso(passo, numero) {
    modals.openConfirmModal({
      title: `Apagar o passo ${numero}?`,
      children: <Text>O print e o texto deste passo vão ser apagados.</Text>,
      labels: { confirm: "Apagar", cancel: "Cancelar" },
      confirmProps: { color: "red" },
      onConfirm: () => {
        atualizar({ ...atual.current, passos: atual.current.passos.filter((p) => p.id !== passo.id) });
        dados.apagarArquivo(passo.imagem).catch(() => {});
        dados.apagarArquivo(passo.audio).catch(() => {});
      },
    });
  }

  if (!guia) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    );
  }

  const cheio = guia.passos.length >= MAX_PASSOS;

  return (
    <Stack>
      <Group justify="space-between">
        <Button component={Link} to="/" variant="subtle" px={0}>
          ← Meus guias
        </Button>
        <Text size="sm" c={estado === "erro" ? "red" : "dimmed"} aria-live="polite">
          {{ salvo: "Salvo", salvando: "Salvando…", pendente: "Editando…", erro: "Não salvou" }[estado]}
        </Text>
      </Group>

      <Card withBorder padding="md">
        <Stack gap="sm">
          <TextInput
            label="O que a pessoa vai aprender?"
            placeholder="mandar a foto da receita para o médico"
            value={guia.titulo}
            onChange={(e) => mudarGuia({ titulo: e.target.value })}
            description={guia.titulo.trim() ? `No vídeo: “${tituloCompleto(guia.titulo)}”` : "Aparece na abertura do vídeo."}
          />
          <TextInput
            label="Seu nome"
            placeholder="Ana"
            value={guia.autor}
            onChange={(e) => mudarGuia({ autor: e.target.value })}
            description="No vídeo: “Guia feito por …”. Assim a pessoa sabe que veio de você."
          />
        </Stack>
      </Card>

      {guia.passos.length === 0 && (
        <Card withBorder padding="lg">
          <Text fw={700}>Comece pelos prints</Text>
          <Text c="dimmed" mt={4}>
            Faça a tarefa no seu celular (ou no da pessoa) e tire um print da tela inteira antes de cada toque. Depois
            escolha todos de uma vez, na ordem.
          </Text>
        </Card>
      )}

      {guia.passos.map((p, i) => (
        <Passo
          key={p.id}
          passo={p}
          numero={i + 1}
          total={guia.passos.length}
          mudar={(campos, arquivos) => mudarComArquivo(p, campos, arquivos)}
          mover={(delta) => mover(i, delta)}
          apagar={() => apagarPasso(p, i + 1)}
          trocarPrint={(arquivo) => trocarPrint(p, arquivo)}
        />
      ))}

      <Group grow>
        <FileButton onChange={adicionarPrints} accept="image/png,image/jpeg,image/webp" multiple disabled={cheio}>
          {(props) => (
            <Button {...props} variant="light" leftSection={<IconPhotoPlus />} loading={adicionando} disabled={cheio}>
              {guia.passos.length ? "Adicionar prints" : "Escolher os prints"}
            </Button>
          )}
        </FileButton>
        {guia.passos.length > 0 && (
          <Button
            variant="default"
            leftSection={<IconPlus />}
            disabled={cheio}
            onClick={() => atualizar({ ...atual.current, passos: [...atual.current.passos, novoPasso()] })}
          >
            Passo vazio
          </Button>
        )}
      </Group>

      {guia.passos.length > 0 && (
        <div className="barra-fixa">
          <Button
            size="lg"
            fullWidth
            leftSection={<IconVideo />}
            onClick={async () => {
              await salvarAgora();
              navegar(`/guia/${guia.id}/video`, { state: { gerar: true } });
            }}
          >
            Gerar o vídeo
          </Button>
        </div>
      )}
    </Stack>
  );
}
