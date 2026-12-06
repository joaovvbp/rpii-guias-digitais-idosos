import { Alert, Button, Card, Center, Group, List, Loader, Progress, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconBrandWhatsapp, IconDownload, IconEdit, IconRefresh } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useUrlDoArquivo } from "../componentes/arquivos.js";
import { assinaturaDoGuia, dados, tituloCompleto } from "../dados/index.js";
import { baixar, compartilhar, gerarVideo, nomeDoArquivo, pendencias, podeCompartilharArquivo } from "../video.js";

// Barra de espera: o servidor nao manda progresso, entao a barra anda pelo tempo esperado
// (uns 3 s por passo) e para em 95% ate o video chegar.
function useEspera(ativo, esperado) {
  const [p, setP] = useState(0);
  const inicio = useRef(0);
  useEffect(() => {
    if (!ativo) return setP(0);
    inicio.current = Date.now();
    const t = setInterval(() => setP(Math.min(95, ((Date.now() - inicio.current) / 1000 / esperado) * 100)), 300);
    return () => clearInterval(t);
  }, [ativo, esperado]);
  return p;
}

export default function Video() {
  const { id } = useParams();
  const navegar = useNavigate();
  const [guia, setGuia] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");
  const [blob, setBlob] = useState(null);
  const urlSalvo = useUrlDoArquivo(guia?.video?.ref);
  const [urlNovo, setUrlNovo] = useState(null);
  const espera = useEspera(gerando, 6 + 3 * (guia?.passos.length || 1));

  useEffect(() => {
    dados.obterGuia(id).then((g) => (g ? setGuia(g) : navegar("/", { replace: true })));
  }, [id, navegar]);

  useEffect(() => () => urlNovo && URL.revokeObjectURL(urlNovo), [urlNovo]);

  // Vindo do botao "Gerar o video" do editor, ja comeca a gerar (uma vez so).
  const local = useLocation();
  const gerarRef = useRef(null);
  const autoFeito = useRef(false);
  useEffect(() => {
    if (!guia || autoFeito.current || !local.state?.gerar) return;
    autoFeito.current = true;
    navegar(local.pathname, { replace: true, state: null });
    const jaTem = guia.video && guia.video.assinatura === assinaturaDoGuia(guia);
    if (pendencias(guia).length === 0 && !jaTem) gerarRef.current?.();
  }, [guia, local, navegar]);

  if (!guia) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    );
  }

  const faltando = pendencias(guia);
  const atual = guia.video && guia.video.assinatura === assinaturaDoGuia(guia);
  const url = urlNovo || (atual ? urlSalvo : null);

  gerarRef.current = gerar;

  async function gerar() {
    setErro("");
    setGerando(true);
    try {
      const { blob: novo, duracao } = await gerarVideo(guia);
      setBlob(novo);
      setUrlNovo(URL.createObjectURL(novo));
      // Guarda o video com o guia, para mandar de novo sem gerar outra vez.
      const antigo = guia.video?.ref;
      const ref = await dados.salvarArquivo(novo);
      const salvo = await dados.salvarGuia({ ...guia, video: { ref, assinatura: assinaturaDoGuia(guia), duracao } });
      setGuia(salvo);
      if (antigo) dados.apagarArquivo(antigo).catch(() => {});
    } catch (e) {
      setErro(e.message);
    } finally {
      setGerando(false);
    }
  }

  async function videoAtual() {
    if (blob) return blob;
    const b = await dados.lerArquivo(guia.video.ref);
    setBlob(b);
    return b;
  }

  async function mandar() {
    try {
      const b = await videoAtual();
      const foi = await compartilhar(b, guia.titulo);
      if (!foi) {
        baixar(b, guia.titulo);
        notifications.show({
          message: "Este navegador não manda arquivos direto. Baixei o vídeo: anexe no WhatsApp pelo clipe de papel.",
          autoClose: 9000,
        });
      }
    } catch (e) {
      notifications.show({ color: "red", message: `Não consegui abrir o compartilhamento: ${e.message}` });
    }
  }

  const compartilhaArquivo = blob ? podeCompartilharArquivo(blob, nomeDoArquivo(guia.titulo)) : !!navigator.canShare;

  return (
    <Stack>
      <Group justify="space-between">
        <Button component={Link} to={`/guia/${guia.id}`} variant="subtle" px={0} leftSection={<IconEdit size={18} />}>
          Editar o guia
        </Button>
      </Group>
      <div>
        <Title order={2}>{tituloCompleto(guia.titulo) || "Guia sem nome"}</Title>
        <Text c="dimmed">
          {guia.passos.length} {guia.passos.length === 1 ? "passo" : "passos"}
          {guia.autor ? ` · feito por ${guia.autor}` : ""}
        </Text>
      </div>

      {faltando.length > 0 && (
        <Alert color="yellow" title="Antes de gerar o vídeo">
          <List size="sm">
            {faltando.map((f) => (
              <List.Item key={f}>{f}</List.Item>
            ))}
          </List>
          <Button component={Link} to={`/guia/${guia.id}`} mt="sm" variant="white">
            Completar o guia
          </Button>
        </Alert>
      )}

      {faltando.length === 0 && passosSemMarca(guia) > 0 && !url && (
        <Alert color="gray">
          {passosSemMarca(guia) === 1 ? "Um passo está" : `${passosSemMarca(guia)} passos estão`} sem a marca de onde tocar.
          Dá para gerar assim, mas a marca ajuda muito.
        </Alert>
      )}

      {erro && <Alert color="red">{erro}</Alert>}

      {gerando && (
        <Card withBorder>
          <Text fw={700}>Montando o vídeo…</Text>
          <Text size="sm" c="dimmed" mb="sm">
            Juntando os prints, as marcas e a voz. Costuma levar menos de um minuto.
          </Text>
          <Progress value={espera} animated />
        </Card>
      )}

      {url && !gerando && (
        <Card withBorder padding="sm">
          <video className="video-pronto" src={url} controls playsInline preload="metadata" />
          <Stack gap="xs" mt="sm">
            <Button size="lg" leftSection={<IconBrandWhatsapp />} onClick={mandar}>
              Mandar no WhatsApp
            </Button>
            <Group grow>
              <Button variant="default" leftSection={<IconDownload size={18} />} onClick={async () => baixar(await videoAtual(), guia.titulo)}>
                Baixar
              </Button>
              <Button variant="default" leftSection={<IconRefresh size={18} />} onClick={gerar} disabled={faltando.length > 0}>
                Gerar de novo
              </Button>
            </Group>
            {!compartilhaArquivo && (
              <Text size="sm" c="dimmed">
                No computador, o vídeo é baixado: anexe no WhatsApp Web pelo clipe de papel.
              </Text>
            )}
          </Stack>
        </Card>
      )}

      {!url && !gerando && faltando.length === 0 && (
        <>
          {guia.video && !atual && (
            <Text c="dimmed" size="sm">
              O guia mudou desde o último vídeo. Gere de novo para mandar a versão nova.
            </Text>
          )}
          <Button size="lg" onClick={gerar}>
            Gerar o vídeo
          </Button>
        </>
      )}
    </Stack>
  );
}

function passosSemMarca(guia) {
  return guia.passos.filter((p) => !p.marca).length;
}
