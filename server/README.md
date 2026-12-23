# server/ — (설계 산출물) 멀티플레이 서버 구조

> ⚠️ **이 폴더는 설계 참고용 스텁입니다.**
> GitHub Pages 정적 배포판은 서버 없이 **싱글플레이(로컬 저장)** 로 완전히 동작합니다.
> 아래 코드/스키마는 온라인 멀티플레이(Colyseus + PostgreSQL) 로드맵의 구조 예시이며, **실행·검증되지 않았습니다.**
> 이 작업 환경에는 Node.js/npm과 실행 가능한 DB가 없어 구동 테스트를 하지 못했습니다.

## 목표 구조
```
server/
  package.json            # 의존성 (fastify, @colyseus/ws-transport, @colyseus/schema, @prisma/client, argon2, jsonwebtoken)
  src/index.js            # REST API + Colyseus WebSocket 진입점 스텁
  src/rooms/FieldRoom.js  # 지역(사냥터) 룸 — 권위 서버 틱(20Hz) 스텁
  prisma/schema.prisma    # PostgreSQL 스키마 (User / Character / ItemInstance / QuestProgress …)
```

## 클라이언트와의 연결 계획
1. `js/engine.js`의 `G.save()/G.load()` 를 `AK.Net.save()/load()` 어댑터로 교체 → REST 로 서버 세이브.
2. `G.chat()` 을 Colyseus `FieldRoom` 의 `chat` 메시지로 전송 → 서버가 반경 내 클라이언트에 브로드캐스트.
3. 스킬/피해 판정을 서버 권위로 옮기고 클라이언트는 예측·보간.

## 실행 (구현 완료 후)
```bash
cp ../.env.example .env
npm install
npx prisma migrate dev --name init
npm start          # API :8080, 게임 WS :2567
# 또는 저장소 루트에서: docker compose -f infra/docker-compose.yml up
```

## 현재 정적 배포판에서 가능한 것
- 모든 싱글플레이 콘텐츠: 이동·전투·스킬 4종·몬스터 7종·보스·퀘스트 13종·상점·강화·저장.
- 채팅 입력창은 **로컬(이 화면에만 표시)** 로 동작하며 UI에 「오프라인」 배지가 표시됩니다.
