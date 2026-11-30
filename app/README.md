# App do cuidador

React + Vite + Mantine. O cuidador monta o guia com os prints da tela, marca onde tocar, escreve o que fazer em cada passo, gera o video no servidor (`../servidor`) e manda pelo WhatsApp.

## Telas

- **Entrar**: e-mail e senha (so com Supabase configurado).
- **Meus guias**: lista, criar, duplicar, apagar. Mostra se o video esta pronto ou desatualizado.
- **Editor**: titulo ("o que a pessoa vai aprender"), nome de quem fez, e por passo o print, a marca do toque (um toque na imagem), a frase e a voz (do app ou gravada pelo cuidador). Salva sozinho.
- **Video**: confere o que falta, gera o video, mostra, e manda pela tela de compartilhar do celular (`navigator.share` com o arquivo). Onde o navegador nao compartilha arquivos (computador), baixa o MP4.
- **Prontos**: a biblioteca oficial, lida de `public/biblioteca/index.json`.

## Rodar

```sh
npm install
npm run dev          # http://localhost:5173, com /api indo para o servidor em localhost:8787
```

Sem `.env.local`, o app roda no **modo local**: sem login, com guias, prints e videos guardados so no navegador (IndexedDB). Serve para demonstrar e testar sem conta.

Com Supabase: copiar `.env.example` para `.env.local`, preencher `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (a chave publica do projeto) e rodar `../supabase/migracao.sql` uma vez no SQL Editor. Para a demonstracao, desligar a confirmacao de e-mail em Authentication > Sign In / Providers > Email.

O microfone e o compartilhamento de arquivos so funcionam em https (ou em `localhost`). Pelo IP da rede local, no celular, o app abre, mas gravar a voz e mandar direto para o WhatsApp nao.

## Biblioteca oficial

Para cada video pronto: gerar com `node ../servidor/src/cli.js <pasta> public/biblioteca/<id>.mp4` e adicionar em `public/biblioteca/index.json`:

```json
{ "videos": [{ "id": "letra", "titulo": "Como aumentar a letra do celular", "descricao": "Android, em Configurações.", "video": "/biblioteca/letra.mp4" }] }
```

## Publicar na Vercel

Projeto com raiz em `app/`, framework Vite, as tres variaveis do `.env.example` nas variaveis de ambiente. `VITE_SERVIDOR_URL` e o endereco do servidor de video no Cloud Run. O `vercel.json` manda as rotas do app para o `index.html`.

O plano gratis do Supabase pausa o projeto depois de uma semana sem uso: reativar no painel antes de apresentar.
