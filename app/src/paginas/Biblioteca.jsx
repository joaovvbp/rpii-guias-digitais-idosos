import { Button, Card, Center, Group, Loader, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconBrandWhatsapp, IconDownload } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { baixar, compartilhar } from "../video.js";

// Videos prontos de casos comuns, feitos com prints reais e sem dado pessoal.
// Lista em public/biblioteca/index.json: { "videos": [{ "id", "titulo", "descricao", "video" }] }.
export default function Biblioteca() {
  const [videos, setVideos] = useState(null);
  const [enviando, setEnviando] = useState(null);

  useEffect(() => {
    fetch("/biblioteca/index.json")
      .then((r) => r.json())
      .then((j) => setVideos(j.videos || []))
      .catch(() => setVideos([]));
  }, []);

  async function mandar(v, so) {
    setEnviando(v.id);
    try {
      const blob = await (await fetch(v.video)).blob();
      if (so === "baixar" || !(await compartilhar(blob, v.titulo))) baixar(blob, v.titulo);
    } catch (e) {
      notifications.show({ color: "red", message: `Não consegui enviar: ${e.message}` });
    } finally {
      setEnviando(null);
    }
  }

  if (!videos) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    );
  }

  return (
    <Stack>
      <div>
        <Title order={2}>Vídeos prontos</Title>
        <Text c="dimmed">Casos comuns, já explicados com a tela real. É só mandar.</Text>
      </div>
      {videos.length === 0 && (
        <Card withBorder>
          <Text>Os vídeos prontos estão sendo preparados. Enquanto isso, monte o seu em “Meus guias”.</Text>
        </Card>
      )}
      {videos.map((v) => (
        <Card key={v.id} withBorder padding="md">
          <Text fw={700} size="lg">
            {v.titulo}
          </Text>
          {v.descricao && <Text c="dimmed">{v.descricao}</Text>}
          <video className="video-pronto" src={v.video} controls preload="metadata" style={{ marginTop: 12 }} />
          <Group mt="sm" grow>
            <Button leftSection={<IconBrandWhatsapp />} loading={enviando === v.id} onClick={() => mandar(v)}>
              Mandar no WhatsApp
            </Button>
            <Button variant="default" leftSection={<IconDownload />} onClick={() => mandar(v, "baixar")}>
              Baixar
            </Button>
          </Group>
        </Card>
      ))}
    </Stack>
  );
}
