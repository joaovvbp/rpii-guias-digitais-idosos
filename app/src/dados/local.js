// Modo local: sem conta, tudo guardado no navegador (IndexedDB). Serve para demonstracao
// e para testar sem o Supabase configurado.
import { createStore, del, get, keys, set } from "idb-keyval";
import { extensao, novoId } from "./util.js";

const guias = createStore("comofaz-guias", "guias");
const arquivos = createStore("comofaz-arquivos", "arquivos");

export const local = {
  modo: "local",

  async usuario() {
    return { id: "local", email: null, nome: localStorage.getItem("comofaz-nome") || "" };
  },
  async entrar() {},
  async cadastrar() {},
  async sair() {},
  aoMudarSessao() {
    return () => {};
  },
  async salvarNome(nome) {
    localStorage.setItem("comofaz-nome", nome);
  },
  async token() {
    return null;
  },

  async listarGuias() {
    const ids = await keys(guias);
    const todos = await Promise.all(ids.map((id) => get(id, guias)));
    return todos.filter(Boolean).sort((a, b) => b.atualizado.localeCompare(a.atualizado));
  },
  async obterGuia(id) {
    return (await get(id, guias)) || null;
  },
  async salvarGuia(guia) {
    const salvo = { ...guia, atualizado: new Date().toISOString() };
    await set(guia.id, salvo, guias);
    return salvo;
  },
  async apagarGuia(guia) {
    const refs = [...guia.passos.flatMap((p) => [p.imagem, p.audio]), guia.video?.ref].filter(Boolean);
    await Promise.all(refs.map((r) => del(r, arquivos)));
    await del(guia.id, guias);
  },

  async salvarArquivo(blob) {
    const ref = `${novoId()}.${extensao(blob)}`;
    await set(ref, blob, arquivos);
    return ref;
  },
  async lerArquivo(ref) {
    const blob = await get(ref, arquivos);
    if (!blob) throw new Error("arquivo não encontrado neste aparelho");
    return blob;
  },
  async apagarArquivo(ref) {
    if (ref) await del(ref, arquivos);
  },
};
