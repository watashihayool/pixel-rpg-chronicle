# 모험왕국 — (설계 산출물) 게임 서버 Dockerfile 스텁 (미검증)
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 8080 2567
CMD ["node", "src/index.js"]
