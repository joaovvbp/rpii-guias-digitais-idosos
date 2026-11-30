# Servidor de video do Como Faz, pronto para o Cloud Run (ou qualquer lugar que rode container).
# Inclui o Piper com a voz pt_BR faber, usado quando GEMINI_API_KEY nao esta definida.
FROM node:24-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg python3 python3-venv ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

ARG VOZ_URL=https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/pt/pt_BR/faber/medium
RUN python3 -m venv /opt/piper \
 && /opt/piper/bin/pip install --no-cache-dir piper-tts==1.8.0 \
 && mkdir -p /opt/vozes \
 && curl -fsSL -o /opt/vozes/pt_BR-faber-medium.onnx "$VOZ_URL/pt_BR-faber-medium.onnx" \
 && curl -fsSL -o /opt/vozes/pt_BR-faber-medium.onnx.json "$VOZ_URL/pt_BR-faber-medium.onnx.json"

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY fontes ./fontes
COPY src ./src

ENV PIPER_BIN=/opt/piper/bin/piper \
    PIPER_VOZ=/opt/vozes/pt_BR-faber-medium.onnx \
    CACHE_VOZ=/tmp/voz \
    PORT=8080
EXPOSE 8080
USER node
CMD ["node", "src/servidor.js"]
