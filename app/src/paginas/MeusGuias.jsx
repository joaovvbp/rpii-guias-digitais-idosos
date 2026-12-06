import { ActionIcon, Badge, Button, Card, Center, Group, Loader, Menu, Stack, Text, Title } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconCopy, IconDots, IconPlus, IconTrash, IconVideo } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useSessao } from "../App.jsx";
import { assinaturaDoGuia, dados, novoGuia, novoId, tituloCompleto } from "../dados/index.js";

function quando(iso) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

export default function MeusGuias() {
  const { usuario } = useSessao();
  const navegar = useNavigate();
  const [guias, setGuias] = useState(null);

  const carregar = () =>
    dados
      .listarGuias()
      .then(setGuias)
      .catch((e) => {
        setGuias([]);
        notifications.show({ color: "red", message: `Não consegui carregar seus guias: ${e.message}` });
      });

  useEffect(() => {
    carregar();
  }, []);

  async function criar() {
    const guia = await dados.salvarGuia(novoGuia(usuario.nome));
    navegar(`/guia/${guia.id}`);
  }

  async function duplicar(guia) {
    // Os arquivos sao copiados para que apagar um guia nao estrague o outro.
    const copiar = async (ref) => (ref ? dados.salvarArquivo(await dados.lerArquivo(ref)) : null);
    const passos = [];
    for (const p of guia.passos) passos.push({ ...p, id: novoId(), imagem: await copiar(p.imagem), audio: await copiar(p.audio) });
    await dados.salvarGuia({ ...guia, id: novoId(), titulo: `${guia.titulo} (cópia)`, passos, video: null });
    carregar();
  }

  function apagar(guia) {
    modals.openConfirmModal({
      title: "Apagar este guia?",
      children: <Text>“{tituloCompleto(guia.titulo) || "Guia sem nome"}” e o vídeo dele vão ser apagados. Não dá para desfazer.</Text>,
      labels: { confirm: "Apagar", cancel: "Cancelar" },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        await dados.apagarGuia(guia);
        carregar();
      },
    });
  }

  if (!guias) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    );
  }

  return (
    <Stack>
      <Group justify="space-between" align="end">
        <div>
          <Title order={2}>Meus guias</Title>
          <Text c="dimmed">O que você já explicou fica guardado aqui para mandar de novo.</Text>
        </div>
      </Group>

      <Button size="lg" leftSection={<IconPlus />} onClick={criar}>
        Novo guia
      </Button>

      {guias.length === 0 && (
        <Card withBorder padding="lg">
          <Text fw={700}>Como funciona</Text>
          <Text component="ol" pl="md" mt="xs">
            <li>Tire prints da tela do celular, um por passo.</li>
            <li>Em cada print, toque onde a pessoa deve tocar e escreva o que fazer.</li>
            <li>Gere o vídeo e mande direto no WhatsApp.</li>
          </Text>
          <Text mt="sm" c="dimmed">
            Quer algo comum, como aumentar a letra? Veja os <Link to="/biblioteca">vídeos prontos</Link>.
          </Text>
        </Card>
      )}

      {guias.map((g) => {
        const atual = g.video && g.video.assinatura === assinaturaDoGuia(g);
        return (
          <Card key={g.id} withBorder padding="md">
            <Group justify="space-between" wrap="nowrap" align="start">
              <Link to={`/guia/${g.id}`} style={{ textDecoration: "none", color: "inherit", flex: 1, minWidth: 0 }}>
                <Text fw={700} size="lg" lineClamp={2}>
                  {tituloCompleto(g.titulo) || "Guia sem nome"}
                </Text>
                <Group gap="xs" mt={4}>
                  <Text size="sm" c="dimmed">
                    {g.passos.length} {g.passos.length === 1 ? "passo" : "passos"} · {quando(g.atualizado)}
                  </Text>
                  {atual ? (
                    <Badge color="petroleo" variant="light">
                      vídeo pronto
                    </Badge>
                  ) : g.video ? (
                    <Badge color="yellow" variant="light">
                      vídeo desatualizado
                    </Badge>
                  ) : null}
                </Group>
              </Link>
              <Group gap={4} wrap="nowrap">
                <ActionIcon
                  component={Link}
                  to={`/guia/${g.id}/video`}
                  variant="light"
                  size="lg"
                  aria-label="Vídeo e envio"
                >
                  <IconVideo size={20} />
                </ActionIcon>
                <Menu position="bottom-end">
                  <Menu.Target>
                    <ActionIcon variant="subtle" color="gray" size="lg" aria-label="Mais opções">
                      <IconDots size={20} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item leftSection={<IconCopy size={16} />} onClick={() => duplicar(g)}>
                      Duplicar
                    </Menu.Item>
                    <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => apagar(g)}>
                      Apagar
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </Group>
            </Group>
          </Card>
        );
      })}
    </Stack>
  );
}
