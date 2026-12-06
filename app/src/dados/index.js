// Escolhe onde os dados ficam: Supabase se configurado, senao o proprio navegador.
import { local } from "./local.js";
import { criarSupabase } from "./supabase.js";

const url = import.meta.env.VITE_SUPABASE_URL;
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const dados = url && chave ? criarSupabase(url, chave) : local;
export * from "./util.js";
