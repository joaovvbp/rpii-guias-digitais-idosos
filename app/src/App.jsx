import { Alert, Anchor, AppShell, Button, Center, Container, Group, Loader, Text } from "@mantine/core";
import { IconBooks, IconInfoCircle, IconLogout, IconVideo } from "@tabler/icons-react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router";
import { dados } from "./dados/index.js";
import Biblioteca from "./paginas/Biblioteca.jsx";
import Editor from "./paginas/Editor.jsx";
import Entrar from "./paginas/Entrar.jsx";
import MeusGuias from "./paginas/MeusGuias.jsx";
import Video from "./paginas/Video.jsx";

const Sessao = createContext(null);
export const useSessao = () => useContext(Sessao);

function Marca() {
  return (
    <Group gap={8} wrap="nowrap">
      <img src="/icone.svg" alt="" width={30} height={30} />
      <Text fw={700} size="lg" c="petroleo.8" visibleFrom="xs" style={{ whiteSpace: "nowrap" }}>
        Como Faz
      </Text>
    </Group>
  );
}

function Topo() {
  const { usuario } = useSessao();
  const { pathname } = useLocation();
  return (
    <Container size="sm" h="100%">
      <Group h="100%" justify="space-between" wrap="nowrap">
        <Anchor component={Link} to="/" underline="never" aria-label="Como Faz, ir para Meus guias">
          <Marca />
        </Anchor>
        <Group gap={4} wrap="nowrap">
          <Button
            component={Link}
            to="/"
            variant={pathname === "/" ? "light" : "subtle"}
            size="compact-md"
            leftSection={<IconVideo size={18} />}
          >
            Meus guias
          </Button>
          <Button
            component={Link}
            to="/biblioteca"
            variant={pathname === "/biblioteca" ? "light" : "subtle"}
            size="compact-md"
            leftSection={<IconBooks size={18} />}
          >
            Prontos
          </Button>
          {dados.modo === "supabase" && usuario && (
            <Button variant="subtle" color="gray" size="compact-md" onClick={() => dados.sair()} aria-label="Sair da conta">
              <IconLogout size={18} />
            </Button>
          )}
        </Group>
      </Group>
    </Container>
  );
}

export default function App() {
  const [usuario, setUsuario] = useState(undefined);

  const recarregar = useCallback(async () => setUsuario(await dados.usuario()), []);
  useEffect(() => {
    recarregar();
    return dados.aoMudarSessao(recarregar);
  }, [recarregar]);

  if (usuario === undefined) {
    return (
      <Center h="100vh">
        <Loader />
      </Center>
    );
  }

  if (!usuario) {
    return (
      <Sessao.Provider value={{ usuario, recarregar }}>
        <Routes>
          <Route path="*" element={<Entrar />} />
        </Routes>
      </Sessao.Provider>
    );
  }

  return (
    <Sessao.Provider value={{ usuario, recarregar }}>
      <AppShell header={{ height: 60 }} padding="md">
        <AppShell.Header>
          <Topo />
        </AppShell.Header>
        <AppShell.Main>
          <Container size="sm" px={0}>
            {dados.modo === "local" && (
              <Alert variant="light" color="gray" icon={<IconInfoCircle />} mb="md" p="xs">
                Modo de demonstração: os guias ficam guardados só neste navegador.
              </Alert>
            )}
            <Routes>
              <Route path="/" element={<MeusGuias />} />
              <Route path="/guia/:id" element={<Editor />} />
              <Route path="/guia/:id/video" element={<Video />} />
              <Route path="/biblioteca" element={<Biblioteca />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Container>
        </AppShell.Main>
      </AppShell>
    </Sessao.Provider>
  );
}
