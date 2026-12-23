// ============================================================
//  모험왕국 — FieldRoom (설계 산출물 스텁 · 미검증)
//  권위(authoritative) 서버 룸: 20Hz 틱으로 플레이어 위치/몬스터 상태 동기화 예정
// ============================================================
import { Room } from 'colyseus';
import { Schema, type, MapSchema } from '@colyseus/schema';

export class PlayerState extends Schema {}
type('number')(PlayerState.prototype, 'x');
type('number')(PlayerState.prototype, 'y');
type('number')(PlayerState.prototype, 'hp');
type('number')(PlayerState.prototype, 'level');
type('string')(PlayerState.prototype, 'classId');
type('string')(PlayerState.prototype, 'name');

export class FieldState extends Schema {}
type({ map: PlayerState })(FieldState.prototype, 'players');
type('string')(FieldState.prototype, 'mapId');
FieldState.prototype.mapId = 'village';
FieldState.prototype.players = new MapSchema();

export class FieldRoom extends Room {
  onCreate(options) {
    this.setState(new FieldState());
    this.state.mapId = options.mapId || 'village';
    this.setSimulationInterval((dt) => this.tick(dt), 1000 / Number(process.env.FIELD_TICK_HZ || 20));

    this.onMessage('move', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      // TODO: 서버 권위 충돌/속도 검증 후 반영
      p.x = Number(msg.x) || p.x;
      p.y = Number(msg.y) || p.y;
    });

    this.onMessage('chat', (client, msg) => {
      const text = String(msg.text || '').slice(0, 120);
      if (!text) return;
      this.broadcast('chat', { from: client.sessionId, text });
    });
  }

  onJoin(client, options) {
    const p = new PlayerState();
    p.name = String(options.name || '모험가').slice(0, 10);
    p.level = 1; p.hp = 156; p.classId = 'swordsman'; p.x = 400; p.y = 480;
    this.state.players.set(client.sessionId, p);
  }

  onLeave(client) {
    this.state.players.delete(client.sessionId);
  }

  tick(dt) {
    // TODO: 몬스터 AI, 스킬 판정, 드롭, 보스 패턴을 서버 권위로 이동
  }
}
