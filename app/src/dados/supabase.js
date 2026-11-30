// Modo com conta: login, banco e arquivos no Supabase. Cada cuidador so ve o que e dele
// (regras em supabase/migracao.sql). Os arquivos ficam em arquivos/<id do usuario>/...
import { createClient } from "@supabase/supabase-js";
import { extensao, novoId } from "./util.js";

const BALDE = "arquivos";

export function criarSupabase(url, chave) {
  const sb = createClient(url, chave);
  const cache = new Map();

  async function uid() {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new Error("entre na sua conta de novo");
    return data.session.user.id;
  }

  const deLinha = (l) => ({
    id: l.id,
    titulo: l.titulo,
    autor: l.autor,
    passos: l.passos || [],
    video: l.video,
    atualizado: l.atualizado,
  });

  return {
    modo: "supabase",

    async usuario() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      return u ? { id: u.id, email: u.email, nome: u.user_metadata?.nome || "" } : null;
    },
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) throw new Error(traduzir(error.message));
    },
    async cadastrar(email, senha, nome) {
      const { data, error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome } } });
      if (error) throw new Error(traduzir(error.message));
      return { precisaConfirmar: !data.session };
    },
    async sair() {
      await sb.auth.signOut();
      cache.clear();
    },
    aoMudarSessao(callback) {
      const { data } = sb.auth.onAuthStateChange(() => callback());
      return () => data.subscription.unsubscribe();
    },
    async salvarNome(nome) {
      await sb.auth.updateUser({ data: { nome } });
    },
    async token() {
      const { data } = await sb.auth.getSession();
      return data.session?.access_token || null;
    },

    async listarGuias() {
      const { data, error } = await sb.from("guias").select("*").order("atualizado", { ascending: false });
      if (error) throw error;
      return data.map(deLinha);
    },
    async obterGuia(id) {
      const { data, error } = await sb.from("guias").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? deLinha(data) : null;
    },
    async salvarGuia(guia) {
      const linha = { id: guia.id, titulo: guia.titulo, autor: guia.autor, passos: guia.passos, video: guia.video };
      const { data, error } = await sb.from("guias").upsert(linha).select().single();
      if (error) throw error;
      return deLinha(data);
    },
    async apagarGuia(guia) {
      const refs = [...guia.passos.flatMap((p) => [p.imagem, p.audio]), guia.video?.ref].filter(Boolean);
      if (refs.length) await sb.storage.from(BALDE).remove(refs);
      const { error } = await sb.from("guias").delete().eq("id", guia.id);
      if (error) throw error;
    },

    async salvarArquivo(blob) {
      const ref = `${await uid()}/${novoId()}.${extensao(blob)}`;
      const { error } = await sb.storage.from(BALDE).upload(ref, blob, { contentType: blob.type, upsert: false });
      if (error) throw error;
      cache.set(ref, blob);
      return ref;
    },
    async lerArquivo(ref) {
      if (cache.has(ref)) return cache.get(ref);
      const { data, error } = await sb.storage.from(BALDE).download(ref);
      if (error) throw error;
      cache.set(ref, data);
      return data;
    },
    async apagarArquivo(ref) {
      if (!ref) return;
      cache.delete(ref);
      await sb.storage.from(BALDE).remove([ref]);
    },
  };
}

function traduzir(msg) {
  if (/invalid login/i.test(msg)) return "E-mail ou senha errados.";
  if (/already registered/i.test(msg)) return "Já existe uma conta com esse e-mail.";
  if (/password should be/i.test(msg)) return "A senha precisa ter pelo menos 6 caracteres.";
  if (/email not confirmed/i.test(msg)) return "Confirme o e-mail pelo link que enviamos antes de entrar.";
  return msg;
}
