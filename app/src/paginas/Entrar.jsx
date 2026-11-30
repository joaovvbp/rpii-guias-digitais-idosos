import { Alert, Anchor, Button, Center, Paper, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { useState } from "react";
import { useSessao } from "../App.jsx";
import { dados } from "../dados/index.js";

export default function Entrar() {
  const { recarregar } = useSessao();
  const [modo, setModo] = useState("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setAviso("");
    setEnviando(true);
    try {
      if (modo === "entrar") {
        await dados.entrar(email.trim(), senha);
      } else {
        const { precisaConfirmar } = await dados.cadastrar(email.trim(), senha, nome.trim());
        if (precisaConfirmar) {
          setAviso("Conta criada. Abra o link que mandamos para o seu e-mail e depois entre aqui.");
          setModo("entrar");
        }
      }
      await recarregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Center mih="100vh" p="md">
      <Paper withBorder shadow="sm" p="xl" maw={420} w="100%">
        <form onSubmit={enviar}>
          <Stack>
            <Center>
              <img src="/icone.svg" alt="" width={56} height={56} />
            </Center>
            <Title order={2} ta="center">
              Como Faz
            </Title>
            <Text ta="center" c="dimmed">
              Explique uma vez. O vídeo chega pronto no WhatsApp de quem você ajuda.
            </Text>
            {aviso && <Alert color="petroleo">{aviso}</Alert>}
            {erro && <Alert color="red">{erro}</Alert>}
            {modo === "cadastrar" && (
              <TextInput
                label="Seu nome"
                description="Aparece no vídeo: “Guia feito por …”"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                autoComplete="given-name"
              />
            )}
            <TextInput label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <PasswordInput
              label="Senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              minLength={6}
              autoComplete={modo === "entrar" ? "current-password" : "new-password"}
            />
            <Button type="submit" loading={enviando} fullWidth>
              {modo === "entrar" ? "Entrar" : "Criar conta"}
            </Button>
            <Text ta="center" size="sm">
              {modo === "entrar" ? "Primeira vez aqui? " : "Já tem conta? "}
              <Anchor component="button" type="button" onClick={() => setModo(modo === "entrar" ? "cadastrar" : "entrar")}>
                {modo === "entrar" ? "Criar conta" : "Entrar"}
              </Anchor>
            </Text>
          </Stack>
        </form>
      </Paper>
    </Center>
  );
}
