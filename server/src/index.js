// ============================================================
//  모험왕국 — 멀티플레이 서버 진입점 (설계 산출물 스텁 · 미검증)
//  실제 구동은 Node.js + PostgreSQL + Redis 환경이 필요합니다.
// ============================================================
import { createServer } from 'node:http';
import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { FieldRoom } from './rooms/FieldRoom.js';

const PORT = Number(process.env.GAME_PORT || 2567);

const httpServer = createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, game: 'adventure-kingdom' })); return; }
  res.writeHead(404); res.end('Adventure Kingdom game server (design stub)');
});

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

// 지역별 룸 (마을 / 사냥터 / 보스 성소)
gameServer.define('field', FieldRoom);
gameServer.listen(PORT).then(() => {
  console.log(`[모험왕국] 게임 서버(설계 스텁)가 :${PORT} 에서 대기 중`);
});

// 참고: REST API(Fastify)는 src/api.js 로 분리 예정 — 계정/캐릭터/인벤토리/퀘스트 엔드포인트.
// 참고: 저장은 Prisma(prisma/schema.prisma) → PostgreSQL. JWT 인증은 ACCESS 15분 / REFRESH 14일.
