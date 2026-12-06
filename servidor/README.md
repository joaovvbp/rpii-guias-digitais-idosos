# Servidor de video

Monta o video de um guia a partir dos prints da tela do celular, da marcacao do toque e do texto de cada passo. O app do cuidador (`../app`) manda os dados para ca e recebe o MP4 pronto para o WhatsApp.

Cada passo vira um trecho com a legenda grande no alto e o print embaixo: o print aparece inteiro, aproxima do ponto do toque e uma marca laranja pulsa sobre ele enquanto a voz le o passo. O video abre com "Como ..., feito por ..." e fecha com "Pronto!". Saida em 720x1280, H.264 main, AAC mono, `faststart`.

## Rodar

Precisa de Node 22.9+ e ffmpeg.

```sh
npm install
cp .env.example .env   # e preencher a voz (ver Voz, abaixo)
npm start              # http://localhost:8787
```

`npm start` e `npm run video` leem o `.env`, que fica fora do git. A chave do Gemini vai nele (no computador) ou num secret do Cloud Run, nunca no repositorio.

## Gerar um video direto de uma pasta

Para o video de referencia e para os videos da biblioteca, sem passar pelo app:

```sh
npm run video -- <pasta> [saida.mp4]
```

A pasta tem os prints e um `guia.json`:

```json
{
  "titulo": "mandar a foto da receita para o médico",
  "autor": "João",
  "passos": [
    { "frase": "Abra a conversa com o médico.", "imagem": "1.png", "marca": { "x": 5, "y": 30, "l": 90, "a": 8 } },
    { "frase": "Toque no clipe de papel.", "imagem": "2.png", "marca": { "x": 70, "y": 91, "l": 10, "a": 5 } }
  ]
}
```

`marca` segue o `FORMATO.md` da raiz: retangulo em porcentagem da imagem, `x` e `y` no canto de cima a esquerda, `l` largura e `a` altura. Marca quase quadrada vira um circulo; comprida (uma linha de lista, um campo) vira uma pilula. Sem `marca`, o passo so mostra o print. `audio` (opcional) e um arquivo da pasta com a voz gravada para aquele passo.

Os prints devem ser da tela inteira do celular, em pe.

## Voz

| `VOZ` | Precisa de | Observacao |
| --- | --- | --- |
| `gemini` | `GEMINI_API_KEY` | TTS do Gemini (`GEMINI_TTS_MODELO`, padrao `gemini-3.8-flash-tts`; `GEMINI_TTS_VOZ`, padrao `Kore`) |
| `piper` | `PIPER_BIN`, `PIPER_VOZ` | Piper local, voz pt_BR faber. E o que a imagem Docker usa sem chave do Gemini |
| `nenhuma` | | Video so com legenda |

Sem `VOZ`, o servidor usa o Gemini se houver chave, senao o Piper se estiver configurado, senao nenhuma. Cada fala gerada fica em cache (`CACHE_VOZ`), entao gerar de novo o mesmo guia nao chama o TTS outra vez.

## API

- `GET /api/saude`: `{ ok, voz }`.
- `POST /api/video`: multipart com o campo `guia` (o JSON acima) e um arquivo por print ou audio, com o nome do campo igual ao nome usado no guia. Devolve `video/mp4` e o cabecalho `X-Duracao`. Erros do guia voltam como 400 com `{ erro }`.

Um video por vez (fila), ate 12 passos, ate 12 MB por arquivo. No maximo `LIMITE_DIA` videos por dia no total (padrao 100) e `LIMITE_USUARIO_DIA` por conta (padrao 20); depois disso responde 429. Com `SUPABASE_URL` e `SUPABASE_ANON_KEY` definidas, so aceita pedido com a sessao de alguem logado no app. `ORIGENS` limita o CORS (padrao `*`).

## Publicar no Cloud Run

```sh
gcloud run deploy comofaz-video --source . --region southamerica-east1 \
  --memory 2Gi --cpu 2 --concurrency 1 --timeout 300 --allow-unauthenticated \
  --set-env-vars ORIGENS=https://<app>.vercel.app,SUPABASE_URL=...,SUPABASE_ANON_KEY=... \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

O `Dockerfile` ja inclui ffmpeg, as fontes e o Piper com a voz pt_BR faber.
