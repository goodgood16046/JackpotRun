# 잭팟런 분리 — 방에서 받은 링크로만 실행 (2026-12-23)

## 1. 사용자 결정

- 「잭팟런 모카월드에서 분리시켜서 방에서 링크로 받아서만 실행할 수 있게 해줘」
- 대상: **원래 잭팟런만.** 모카월드(모카스카이)의 풍년런은 그대로 둔다.
- 겉모습: **2026-11-23 이전의 원래 잭팟런**(슬롯 그림 · 이름 · 올인 · 앵콜).
- 링크: **방 공용.** 한 명이 `.잭팟웹` 을 치면 방 사람 누구나 그 링크로 한다. 하루가 지나면 닫혀서 다시 받는다. 닉네임은 게임에서 직접 적는다.
- 모카월드 로그인 · 별사탕 · 모카월드로 돌아가기 버튼은 뗀다.

## 2. 바탕 복원

| 경로 | 가져온 커밋 | 까닭 |
|---|---|---|
| `public/play/` · `public/ranking/` | `67f04d3` | 모카월드 로그인(523dd96)이 들어오기 직전 = 재미 개편까지 끝난 원래 잭팟런 |
| `public/jackpotdex/img/` · `unity-assets/Sprites/` | `8233d6d` | 풍년런 그림 48장 이전(= 67f04d3 과 같은 파일) |

그 위에 아래 변경만 더한다. 게임 규칙 · 수치 · 엔진(`engine.js` · `game.js` · `data.js`)은 건드리지 않는다.

## 3. 링크 계약 (웹 · 봇 공통)

- 주소: `https://jackpotrun-web.web.app/play/?k=<토큰>`
- 토큰: 무작위 24자리 소문자 16진수(`^[0-9a-f]{24}$`, 96비트). 방 번호 · 방 이름 · 사람 정보를 섞지 않는다.
- 저장: jackpotrun-web RTDB `jackpotlink/<토큰>` = `{ "issuedAt": <ms>, "expiresAt": <ms> }`. **다른 값은 넣지 않는다**(방 정보도 없음).
- 수명: 24시간(`expiresAt = issuedAt + 86_400_000`).
- 규칙(`database.rules.json` 에 더함, 다른 노드는 그대로):

```json
"jackpotlink": {
  "$token": {
    ".read": "data.child('expiresAt').val() > now",
    ".write": "(!data.exists() && newData.exists()) || (data.exists() && !newData.exists() && data.child('expiresAt').val() <= now)",
    ".validate": "$token.matches(/^[0-9a-f]{24}$/) && newData.hasChildren(['issuedAt', 'expiresAt'])",
    "issuedAt": { ".validate": "newData.isNumber() && newData.val() <= now + 3600000" },
    "expiresAt": { ".validate": "newData.isNumber() && newData.val() > now && newData.val() <= now + 90000000" },
    "$other": { ".validate": false }
  }
}
```

  - 부모 `jackpotlink` 에는 `.read` 가 없다 → 토큰 목록을 볼 수 없다.
  - 하루가 지나면 서버가 읽기를 막는다(기기 시계를 돌려도 소용없다). 만든 링크는 고치거나 늘릴 수 없고, 닫힌 뒤에만 지울 수 있다.
  - 없는 토큰과 닫힌 토큰은 똑같이 401(Permission denied)이라 화면도 둘을 나눠 말하지 않는다.
- 한계(알고 받아들임): 게임은 정적 파일이고 저장소도 공개라, 개발 지식이 있는 사람이 파일을 직접 받아 돌리는 것까지는 막지 못한다. 막는 것은 「링크 없이 주소로 들어오는 것」이다.

## 4. 웹 (`public/play/`)

### 4.1 새 파일 `link.js` — 링크 확인만 (화면 코드 없음)

- `checkLink()` → `{ ok: true }` 또는 `{ ok: false, reason: "none" | "closed" | "offline" }`
  1. 후보 = 주소의 `?k=`(모양이 맞을 때) → 이 기기에 기억한 토큰(다를 때만), 이 순서로 하나씩 확인.
  2. 확인 = `GET <databaseURL>/jackpotlink/<토큰>.json`(`cache: "no-store"`, 10초 제한, Firebase SDK 안 씀).
     - 200 이고 `expiresAt` 이 숫자 → 통과. 토큰과 `expiresAt` 을 기억한다.
     - 200 `null` · 401 · 403 · 404 → 그 토큰은 닫힘. 기억한 토큰이었으면 지운다.
     - 그 밖(네트워크 · 시간 초과 · 5xx) → 모름.
  3. 통과한 것이 없을 때: 모름이 있었고, 그 토큰이 기억한 토큰이며 기기 시계로 아직 안 지났으면 통과(잠깐 끊긴 사람을 막지 않는다). 아니면 모름이 있으면 `offline`, 후보가 없었으면 `none`, 나머지는 `closed`.
- `linkExpired()` → 기억한 `expiresAt` 이 기기 시계로 지났는지(없으면 true). 새 판을 시작할 때 다시 확인할지 정하는 데만 쓴다.
- 기억 자리: localStorage `jackpot-room-link-v1` = `{ k, expiresAt }`. `slotweb_*` 로 짓지 않는다(진행도 옮기기 `#jrmig` 가 이 이름을 옮겨 버린다). localStorage 를 못 쓰면 이 창 안에서만(메모리) 기억한다.
- 주소의 `?k=` 는 지우지 않는다 — 카톡 안 브라우저에서 「다른 브라우저로 열기」를 해도 이어지게.

### 4.2 새 파일 `boot.js` — 들어오는 문

- `index.html` 은 `ui.js` 대신 `boot.js` 를 부른다. `boot.js` 는 `checkLink()` 를 통과한 뒤에만 `import("./ui.js")` 한다.
- 통과 못 하면 `#app` 에 안내 화면(원래 인트로 모양 클래스 재사용, 새 스타일은 최소):
  - `none`: 「방에서 받은 링크로 열어 주세요」 + 「카톡방에서 `.잭팟웹` 을 치면 모카봇이 링크를 보내 줘요.」
  - `closed`: 「이 링크는 닫혔어요」 + 「링크는 하루 동안만 열려요. 카톡방에서 `.잭팟웹` 을 다시 쳐서 새 링크를 받아 주세요. 하던 기록은 이 기기에 그대로 있어요.」
  - `offline`: 「연결을 확인하지 못했어요」 + [다시 시도] 단추.
  - 방마다 명령 기호가 다를 수 있다 → 작은 글씨로 「명령 기호는 방마다 다를 수 있어요」.
- `ui.js` 를 못 불러오면(네트워크) `offline` 과 같은 화면.
- `showLinkGate(reason)` 를 내보내 `ui.js` 가 쓴다(순환 import 를 피하려고 화면 그리는 부분은 `gate.js` 로 나눠도 된다).

### 4.3 `ui.js`

- 새 판 시작 두 곳(`start` · `restart`): `linkExpired()` 면 먼저 `await checkLink()` — 통과면 그대로 시작, 아니면 안내 화면. 안 지났으면 지금처럼 바로 시작(기다림 없음). 확인 중 두 번 눌러도 한 번만.
- **하던 판은 끊지 않는다.** 판이 끝나고 새 판을 누를 때만 본다.
- 로그인 전부 제거: `auth.js` 파일, `initAuth` · `authUser` · 로그인 게이트 · 계정 줄 · 로그인/로그아웃 단추와 처리 · 이제 안 쓰는 스타일. 인트로 다음은 바로 홈.
- 순위 등록은 닉네임만으로(원래 손님 흐름 그대로). 「닉네임을 정하거나 로그인하면」 → 「닉네임을 정하면 이 점수가 랭킹에 올라가요.」

### 4.4 `rank.js`

- 원래대로 이 프로젝트 RTDB `slotrank` · `slotrank_asc` · `slotrank_deep` 에 기록(기기마다 한 줄). 계정 관련(`setAuthUid` · `isAuthed` · `migrateGuestToUser` · `u_` 키)은 제거.
- 읽은 줄은 화면에 넘기기 전에 모양을 맞춘다: `nick` 은 글자, `score` · `stage` · `asc` · `ts` 는 수. `stage` · `asc` 는 DB 규칙이 검사하지 않고 화면이 그대로 HTML 에 넣으므로, 안 맞추면 남이 심은 글자가 실행될 수 있다.
- 점수를 덮기 전 이전 줄을 되쓸 때도 규칙에 맞는 값만 쓴다.

### 4.5 그 밖

- `style.css`: `20a4a14` 의 작은 폰(≤360px) 클리어 하단 4px 넘침 수정 두 줄을 다시 넣는다(원래 판부터 있던 문제).
- `public/ranking/`: 원래 페이지(slotrank 일반 보드). 모카월드로 넘기는 코드 없음. 게임으로 가는 링크를 넣지 않는다.
- `public/jackpotdex/app.js` 토큰 없음 안내: `잭팟웹` → `잭팟도감`(도감 링크를 주는 명령이 그것이다). 다른 뷰어 코드는 그대로.
- `index.html`: 모카월드로 넘기는 스크립트 없음. 옛 진행도 받기(`#jrmig`) 블록은 원래대로 두고 `boot.js` 보다 먼저 돈다. 검색에 안 걸리게 `<meta name="robots" content="noindex">` 추가.
- 주석 · 문서의 모카월드 로그인/랭킹 설명 갱신: `README.md` · `CLAUDE.md`. README 의 「지금 플레이」 공개 링크는 「방에서 받은 링크로만」 안내로 바꾼다.
- 유니티 앱은 `slotrank*` 를 계속 쓴다 → 그 노드 규칙은 바꾸지 않는다.

## 5. 봇 (모카봇 저장소)

- 새 파일 `runtime/src/main/kotlin/com/ashersoft/kakaobot/game/JackpotRoomLink.kt`
  - `data class Link(val url: String, val expiresAt: Long)` · `suspend fun forRoom(linkId: Long, now: Long = System.currentTimeMillis()): Link?`(실패 = null, 예외 없음, 네트워크는 `Dispatchers.IO`).
  - 방마다 최근 링크를 prefs `jackpot_room_links`(키 = 방 번호, 값 = `토큰|만료` 를 `,` 로 이은 것)에 기억한다. **12시간 넘게 남은 링크가 있으면 그 링크를 그대로** 준다. 아니면 새로 만든다.
  - 새로 만들 때 그 방의 닫힌 옛 링크를 지운다(실패해도 새 링크는 나간다). 아직 안 닫힌 옛 링크는 그대로 둔다(규칙이 삭제를 막는다).
  - 같은 방에서 동시에 불러도 하나만 만든다.
  - RTDB 주소는 `SlotV2WebService` 의 잭팟 전용 RTDB. 쓰기는 `FirebaseRtdb.put(path, json, base)`. 시험에서 바꿔 끼울 수 있게 put · delete 를 `internal var` 로 둔다.
- `SlotWebGameCommand`(이름 `잭팟웹` · `잭팟웹게임` · `웹잭팟` · `잭팟런웹`) → 위 링크를 답한다. **`풍년런` 은 새 `PungnyeonCommand` 로 나눠** 지금 문구 그대로 모카월드 풍년런을 안내한다. 둘 다 지금과 같은 `slot` 기능 스위치.
- 답 문구:

```
🎰 잭팟런 웹게임
https://jackpotrun-web.web.app/play/?k=…
이 방 사람 누구나 이 링크로 바로 할 수 있어요 (로그인 없음 · 무료)
⏰ 12월 24일 15:20까지 열려요. 닫히면 .잭팟웹 으로 다시 받아 주세요.
```

  실패: `⚠️ 잭팟런 링크를 만들지 못했어요. 잠시 뒤 .잭팟웹 을 다시 쳐 주세요.`
- 같은 변경에 넣을 것: `CommandRouter` 등록 · `DashboardCommandPolicy` · `HelpCommand` 게임/잭팟 상세 · `docs/04-게임.md` · `docs/11-명령어-전체목록.md` · 도움말 웹(원고 + 빌드 + `web/help/data.js` 병합) · 시험과 `FixtureRunner` 등록.

## 6. 배포 순서 (사용자 「배포해」 뒤)

1. jackpotrun-web RTDB 규칙(`jackpotlink` 추가) — 이게 없으면 봇이 링크를 못 만든다.
2. jackpotrun-web Hosting — 이때부터 옛 주소는 풍년런으로 넘기지 않고 「방에서 받은 링크로」 안내.
3. 모카봇 pc 머지 → `release_pc.py` 게시 → 노트북 설치 확인.
4. 도움말 웹 `/help/data.js` overlay.

봇이 아직 옛 판인 동안 `.잭팟웹` 은 풍년런 링크를 준다(막히지 않음).
