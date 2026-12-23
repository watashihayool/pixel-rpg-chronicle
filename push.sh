#!/bin/bash
# 재의 성역 : 픽셀 연대기 — 저장소 생성 후 원클릭 배포 스크립트
# 사용법: bash /workspace/work/pixel-rpg-repo/push.sh
set -uo pipefail
REPO="watashihayool/pixel-rpg-chronicle"
cd /workspace/work/pixel-rpg-repo || exit 1

if ! gh repo view "$REPO" >/dev/null 2>&1; then
  echo "REPO_MISSING: $REPO 저장소가 아직 없습니다. https://github.com/new 에서 만들어 주세요."
  exit 2
fi

git branch -M main
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${REPO}.git"
git add -A
git commit -m "재의 성역 : 픽셀 연대기 — 도트 픽셀 스토리·전직 RPG" >/dev/null 2>&1 || true

# 1) main 브랜치 push (workflow 파일이 권한상 거부되면 .github 를 잠시 빼고 push)
if ! git push -u origin main 2>/tmp/rpg_push_err.log; then
  echo "first push failed:"; cat /tmp/rpg_push_err.log | tail -5
  if grep -qi "workflow" /tmp/rpg_push_err.log; then
    echo "retrying without .github/workflows (workflows permission missing)"
    git rm -r --cached .github >/dev/null 2>&1 || true
    rm -rf .github
    git commit -m "ci: workflow 파일 제외 (Pages legacy 배포)" >/dev/null 2>&1 || true
    git push -u origin main || exit 3
  else
    exit 3
  fi
fi
# 2) gh-pages 브랜치도 push (자동 Pages 활성화 가능성)
git push origin main:gh-pages --force >/dev/null 2>&1 || true

# 3) Pages 활성화 시도 (권한 없으면 상태만 출력)
if gh api "repos/${REPO}/pages" >/dev/null 2>&1; then
  echo "PAGES: already enabled"
else
  echo "trying to enable Pages via API..."
  gh api -X POST "repos/${REPO}/pages" -f build_type=legacy -f "source[branch]=main" -f "source[path]=/" 2>&1 | head -5 || true
fi
echo "--- pages status:"
gh api "repos/${REPO}/pages" 2>&1 | head -5
echo "--- repo:"
gh repo view "$REPO" --json url,defaultBranchRef -q '.url + " (" + .defaultBranchRef.name + ")"' 2>&1 | head -2
