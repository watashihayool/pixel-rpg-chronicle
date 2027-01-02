# -*- coding: utf-8 -*-
"""라운드 23 플레이어 포즈 세트 — idle / walk / jump / fall / land / hurt / attack_over / attack_rise / skill.

포즈는 hx/hy 를 직접 주지 않고 **척추에서 머리를 유도**한다:
  wx, wy, lean, torso_dy  →  어깨 중심(wx+lean) → 목(neck_x) → 턱(chin_y) → 머리
  head_fwd : 목·머리가 어깨 중심보다 앞(+)/뒤(−)로 실리는 px (관성·쏠림)
  head_dip : 턱이 기본 위치(ty)보다 내려앉는 px (+ 내려앉음 · − 늘어올림)

라운드 23 변경 — 머리 기울기(tilt) 폐기 · 차분한 역동성:
  · 모든 프레임 tilt 없음 (머리 스프라이트를 행별로 시어하지 않는다 — 매끄러운 원형 그대로).
  · over3/over4/skl3/skl4/hurt 처럼 몸통을 과하게 꺾던 lean 을 3~4px 수준으로 줄였다
    (라운드 22: over3 6 · over4 5 · skl3 7 · skl4 4 · hurt -3 → 라운드 23: 3 · 2 · 3 · 2 · -1).
  · hurt 머리 반동 head_fwd 도 3.0 → 1.5 로 절반. 팔·다리·무기 궤적과 무게감은 그대로 둔다.
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from player_rig import pose, FOOTY, AX

# ---------- 대기 ----------
IDLE = [
    pose(),
    pose(wy=46, head_dip=1, aF=dict(el=(43, 44), hand=(43, 47)), aB=dict(el=(25, 44), hand=(26, 47)), w_ang=-0.98),
]
IDLE_BLINK = [
    pose(expr='blink'),
    pose(wy=46, head_dip=1, aF=dict(el=(43, 44), hand=(43, 47)), aB=dict(el=(25, 44), hand=(26, 47)), w_ang=-0.98, expr='blink'),
]

# ---------- 걷기 4프레임 ----------
WALK = [
    # 1) 앞다리 쭉 뻗고 뒷다리 밀어내기 · 몸 살짝 앞으로
    pose(wx=34, wy=47, lean=1, head_dip=0,
         lF=dict(hip=(30, 52), foot=(40, FOOTY)), lB=dict(hip=(37, 52), foot=(26, 56)),
         aB=dict(el=(24, 45), hand=(20, 48)), aF=dict(el=(42, 44), hand=(44, 47)), w_ang=-0.85),
    # 2) 다리 모음 (바운스 업)
    pose(wx=34, wy=46, lean=0, head_dip=1,
         lF=dict(hip=(30, 51), foot=(34, 56)), lB=dict(hip=(37, 51), foot=(31, FOOTY)),
         aB=dict(el=(25, 44), hand=(26, 47)), aF=dict(el=(43, 44), hand=(44, 47)), w_ang=-0.95),
    # 3) 반대 발 앞으로 · 몸 살짝 앞으로
    pose(wx=34, wy=47, lean=1, head_dip=0,
         lF=dict(hip=(30, 52), foot=(27, 56)), lB=dict(hip=(37, 52), foot=(40, FOOTY)),
         aB=dict(el=(26, 45), hand=(29, 48)), aF=dict(el=(41, 45), hand=(42, 49)), w_ang=-1.05),
    # 4) 다리 모음 (바운스 업)
    pose(wx=34, wy=46, lean=0, head_dip=1,
         lF=dict(hip=(30, 51), foot=(32, FOOTY)), lB=dict(hip=(37, 51), foot=(34, 56)),
         aB=dict(el=(25, 44), hand=(25, 47)), aF=dict(el=(43, 44), hand=(44, 48)), w_ang=-1.0),
]

# ---------- 점프 / 하강 / 착지 ----------
JUMP = pose(wy=45, lean=1, head_dip=-1, expr='focus',
            lF=dict(hip=(30, 51), foot=(34, 54)), lB=dict(hip=(38, 51), foot=(40, 55)),
            aB=dict(el=(24, 43), hand=(22, 40)), aF=dict(el=(43, 41), hand=(44, 37)), w_ang=-1.34)
FALL = pose(wy=46, lean=0, head_dip=0, expr='focus',
            lF=dict(hip=(30, 51), foot=(32, 56)), lB=dict(hip=(38, 51), foot=(41, 56)),
            aB=dict(el=(23, 42), hand=(21, 38)), aF=dict(el=(43, 40), hand=(45, 35)), w_ang=-1.62)
LAND = pose(wy=49, lean=1, head_dip=1, expr='focus',
            lF=dict(hip=(29, 54), foot=(29, FOOTY)), lB=dict(hip=(38, 54), foot=(42, FOOTY)),
            aB=dict(el=(23, 46), hand=(22, 49)), aF=dict(el=(43, 47), hand=(44, 50)), w_ang=-1.12)

# ---------- 피격 ----------
HURT = pose(wx=32, wy=47, lean=-1, head_fwd=1.5, head_dip=1, expr='hurt',
            lF=dict(hip=(28, 52), foot=(30, FOOTY)), lB=dict(hip=(36, 52), foot=(39, FOOTY)),
            aB=dict(el=(22, 44), hand=(20, 47)), aF=dict(el=(41, 44), hand=(42, 46)), w_ang=-0.88)

# ---------- 평타 1타: 오버헤드 내려치기 ----------
ATK_OVER = [
    # 0 준비: 뒤로 젖히며 어깨 위로 무기
    pose(wy=47, lean=-1, head_dip=0, expr='focus',
         lF=dict(hip=(30, 52), foot=(31, FOOTY)), lB=dict(hip=(38, 52), foot=(39, FOOTY)),
         aB=dict(el=(24, 44), hand=(23, 47)), aF=dict(el=(44, 33), hand=(43, 24)), w_ang=-2.0, w_len=28, w_behind=True),
    # 1 최대 와인드업: 무기 머리 뒤로
    pose(wy=46, lean=-1, head_dip=0, expr='focus',
         lF=dict(hip=(30, 52), foot=(31, FOOTY)), lB=dict(hip=(38, 52), foot=(39, FOOTY)),
         aB=dict(el=(23, 44), hand=(22, 46)), aF=dict(el=(44, 30), hand=(41, 19)), w_ang=-2.5, w_len=28, w_behind=True),
    # 2 스윙 시작: 앞으로 쏟아지며 내려옴
    pose(wx=35, wy=47, lean=1, head_dip=0, expr='shout',
         lF=dict(hip=(31, 52), foot=(35, FOOTY)), lB=dict(hip=(39, 52), foot=(34, FOOTY)),
         aB=dict(el=(24, 44), hand=(22, 47)), aF=dict(el=(46, 31), hand=(48, 25)), w_ang=-1.05, w_len=29),
    # 3 임팩트: 내려찍기 (몸통 lean 3 — 차분하게)
    pose(wx=36, wy=48, lean=3, head_dip=1, expr='shout',
         lF=dict(hip=(32, 53), foot=(40, FOOTY)), lB=dict(hip=(40, 53), foot=(28, FOOTY)),
         aB=dict(el=(25, 44), hand=(24, 47)), aF=dict(el=(47, 42), hand=(51, 45)), w_ang=0.5, w_len=28),
    # 4 팔로스루
    pose(wx=36, wy=48, lean=2, head_dip=1, expr='normal',
         lF=dict(hip=(32, 53), foot=(40, FOOTY)), lB=dict(hip=(40, 53), foot=(28, FOOTY)),
         aB=dict(el=(25, 44), hand=(24, 47)), aF=dict(el=(47, 44), hand=(49, 47)), w_ang=0.8, w_len=20),
    # 5 회수
    pose(wx=35, wy=47, lean=1, head_dip=0,
         lF=dict(hip=(31, 52), foot=(38, FOOTY)), lB=dict(hip=(39, 52), foot=(30, FOOTY)),
         aB=dict(el=(24, 45), hand=(24, 48)), aF=dict(el=(44, 45), hand=(46, 47)), w_ang=-0.45, w_len=28),
]

# ---------- 평타 2타: 올려치기 ----------
ATK_RISE = [
    # 0 몸 낮춰 뒤로 당김
    pose(wx=33, wy=49, lean=-1, head_dip=0, expr='focus',
         lF=dict(hip=(29, 53), foot=(32, FOOTY)), lB=dict(hip=(37, 53), foot=(40, FOOTY)),
         aB=dict(el=(25, 45), hand=(26, 48)), aF=dict(el=(40, 46), hand=(36, 49)), w_ang=2.75, w_len=25, w_behind=True),
    # 1 최대 응축
    pose(wx=33, wy=50, lean=-1, head_dip=1, expr='focus',
         lF=dict(hip=(29, 54), foot=(32, FOOTY)), lB=dict(hip=(37, 54), foot=(40, FOOTY)),
         aB=dict(el=(25, 46), hand=(26, 49)), aF=dict(el=(39, 47), hand=(33, 50)), w_ang=2.9, w_len=27, w_behind=True),
    # 2 쓸어올리기 시작
    pose(wx=35, wy=47, lean=1, head_dip=0, expr='shout',
         lF=dict(hip=(31, 52), foot=(36, FOOTY)), lB=dict(hip=(39, 52), foot=(33, FOOTY)),
         aB=dict(el=(24, 44), hand=(23, 47)), aF=dict(el=(45, 44), hand=(47, 43)), w_ang=0.32, w_len=29),
    # 3 임팩트(치켜올림) — 몸은 살짝 젖히고 시선은 위로
    pose(wx=35, wy=46, lean=2, head_dip=-1, expr='shout',
         lF=dict(hip=(31, 51), foot=(36, FOOTY)), lB=dict(hip=(39, 51), foot=(33, FOOTY)),
         aB=dict(el=(24, 43), hand=(22, 46)), aF=dict(el=(46, 37), hand=(46, 30)), w_ang=-0.95, w_len=28),
    # 4 여운: 하늘로
    pose(wx=35, wy=46, lean=1, head_dip=-1,
         lF=dict(hip=(31, 51), foot=(36, FOOTY)), lB=dict(hip=(39, 51), foot=(33, FOOTY)),
         aB=dict(el=(24, 44), hand=(23, 47)), aF=dict(el=(45, 35), hand=(45, 30)), w_ang=-1.5, w_len=28),
    # 5 회수
    pose(wx=35, wy=47, lean=1, head_dip=0,
         lF=dict(hip=(31, 52), foot=(35, FOOTY)), lB=dict(hip=(39, 52), foot=(33, FOOTY)),
         aB=dict(el=(25, 45), hand=(24, 48)), aF=dict(el=(43, 44), hand=(44, 42)), w_ang=-1.2, w_len=28),
]

# ---------- 무기 스킬: 기 모으기 → 도약 → 내려찍기 → 착지 임팩트 ----------
SKILL = [
    # 0 기 모으기 (무기 위로, 빛남)
    pose(wy=48, lean=-1, head_dip=0, expr='focus',
         lF=dict(hip=(30, 53), foot=(32, FOOTY)), lB=dict(hip=(38, 53), foot=(39, FOOTY)),
         aB=dict(el=(24, 45), hand=(23, 48)), aF=dict(el=(44, 35), hand=(44, 27)), w_ang=-1.56, w_len=27, w_glow=True),
    # 1 기 최고조
    pose(wy=47, lean=-1, head_dip=0, expr='focus',
         lF=dict(hip=(30, 52), foot=(32, FOOTY)), lB=dict(hip=(38, 52), foot=(39, FOOTY)),
         aB=dict(el=(24, 44), hand=(23, 47)), aF=dict(el=(44, 33), hand=(44, 25)), w_ang=-1.62, w_len=27, w_glow=True),
    # 2 공중 도약
    pose(wy=41, lean=1, head_dip=-1, expr='shout',
         lF=dict(hip=(30, 47), foot=(34, 50)), lB=dict(hip=(38, 47), foot=(40, 51)),
         aB=dict(el=(23, 41), hand=(21, 38)), aF=dict(el=(45, 30), hand=(43, 22)), w_ang=-2.25, w_len=26, w_glow=True, w_behind=True),
    # 3 내려찍기 임팩트 (몸통 lean 3 — 차분하게)
    pose(wx=36, wy=48, lean=3, head_dip=1, expr='shout',
         lF=dict(hip=(32, 52), foot=(41, FOOTY)), lB=dict(hip=(40, 52), foot=(27, FOOTY)),
         aB=dict(el=(25, 43), hand=(24, 46)), aF=dict(el=(47, 41), hand=(52, 46)), w_ang=0.55, w_len=28),
    # 4 착지 여운
    pose(wx=36, wy=49, lean=2, head_dip=1, expr='normal',
         lF=dict(hip=(31, 53), foot=(40, FOOTY)), lB=dict(hip=(40, 53), foot=(28, FOOTY)),
         aB=dict(el=(24, 46), hand=(23, 49)), aF=dict(el=(46, 44), hand=(49, 47)), w_ang=0.72, w_len=20),
    # 5 회수
    pose(wx=35, wy=47, lean=1, head_dip=0,
         lF=dict(hip=(31, 52), foot=(38, FOOTY)), lB=dict(hip=(39, 52), foot=(30, FOOTY)),
         aB=dict(el=(24, 45), hand=(24, 48)), aF=dict(el=(44, 45), hand=(46, 47)), w_ang=-0.35, w_len=27),
]

FRAMES = {
    'idle0': IDLE[0], 'idle1': IDLE[1], 'idle0b': IDLE_BLINK[0],
    'walk0': WALK[0], 'walk1': WALK[1], 'walk2': WALK[2], 'walk3': WALK[3],
    'jump': JUMP, 'fall': FALL, 'land': LAND, 'hurt': HURT,
    'over0': ATK_OVER[0], 'over1': ATK_OVER[1], 'over2': ATK_OVER[2], 'over3': ATK_OVER[3], 'over4': ATK_OVER[4], 'over5': ATK_OVER[5],
    'rise0': ATK_RISE[0], 'rise1': ATK_RISE[1], 'rise2': ATK_RISE[2], 'rise3': ATK_RISE[3], 'rise4': ATK_RISE[4], 'rise5': ATK_RISE[5],
    'skl0': SKILL[0], 'skl1': SKILL[1], 'skl2': SKILL[2], 'skl3': SKILL[3], 'skl4': SKILL[4], 'skl5': SKILL[5],
}
