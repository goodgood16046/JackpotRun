# 잭팟런 (Jackpot Run)

슬롯을 돌려 스테이지를 오르는 **로그라이트 슬롯 게임**. 설치 없이 브라우저에서 바로 플레이할 수 있고,
같은 게임을 Unity 모바일 앱으로 이식하는 작업이 함께 진행 중이다.

## ▶ 지금 플레이 — 카톡방에서 받은 링크로만

카톡방에서 `.잭팟웹` 을 치면 모카봇이 링크를 보내 준다(명령 기호는 방마다 다를 수 있다). 그 방 사람 누구나 같은 링크로 하고,
링크는 하루 동안만 열린다. 닫히면 다시 받는다. 링크 없이 주소로 들어오면 안내 화면만 보인다.

로그인과 설치는 없다. 진행 상황은 브라우저에 저장되고, 랭킹에는 게임에서 직접 적은 닉네임으로 올라간다(기기마다 한 줄).

| 주소 | 무엇 |
|---|---|
| `/play/?k=<토큰>` | **게임 본체** — 실제로 구동되는 웹게임 (방 링크 필요) |
| [/ranking/](https://jackpotrun-web.web.app/ranking/) | 글로벌 랭킹 보드 |
| [/jackpotdex/](https://jackpotrun-web.web.app/jackpotdex/) | 도감 — 콘텐츠 290종 열람 |
| [/jackpotpick/](https://jackpotrun-web.web.app/jackpotpick/) | 시작 조합 선택 (시너지 분석) |

루트 주소(`/`)에는 페이지가 없다. 위 네 경로만 배포된다.

## 게임 소개

매 스테이지 요구 EXP를 슬롯 스핀으로 채워 올라가고, 5층마다 보스를 만난다.
클리어할 때마다 증강·유물·상점 노드에서 빌드를 키우고, 저주와 위험을 관리하며 최고 점수에 도전한다.

실제로 구동되는 웹판(`public/play/`) 기준 콘텐츠:

- **캐릭터 19종 × 슬롯머신 19종 × 장치 24종** — 시작 조합에 따라 플레이 스타일이 갈린다 (시너지 등급 S~C)
- **증강 89 · 유물 73 · 저주 16 · 아이템 78** — 세트 효과 33종과 조합하는 빌드 구성
- **심볼 72종 · 보스 4종**, 스테이지 15단계 요구치 곡선
- **특수 스핀** — 집중 / 올인 / 기도 / 막판, 그리고 능동 장치(재굴림·고정·복사·교체·예언 등)
- **업적 34종**, 테마 빌드 도감 25종, 심화 모드(주머니), 승천
- 스테이지 진행·상점 경제·확률 테이블 기반의 정밀한 밸런스

Unity 앱은 이 웹판과 같아지도록 이식하는 중이라 일부 카테고리가 아직 좁다.

## 구성

```
JackpotRun/
├─ Client/Jackpot/    # Unity 모바일 앱 (2022.3 LTS, Android 타깃)
│  ├─ Assets/JackpotRun/Scripts/Engine/   # 게임 엔진 — 순수 C# (UnityEngine 비의존)
│  ├─ Assets/JackpotRun/Scripts/UI,Game/  # uGUI 화면 + 세션/저장 계층
│  └─ Tools/EngineTests/                  # dotnet 헤드리스 테스트 (17,000+ 어서션)
├─ public/            # 웹 클라이언트 (Firebase Hosting)
│  ├─ play/                               # 브라우저 단독 웹게임 (JS 엔진 내장)
│  ├─ jackpotpick/ · jackpotdex/          # 외부 봇 연동 뷰어 (시작 조합 선택 + 도감)
│  └─ ranking/                            # 글로벌 랭킹 보드 (웹·앱 점수 표시)
├─ Docs/              # 설계 문서 (엔진 이식 설계, 사양 추출)
├─ kotlin-reference/  # 구버전(v2) 엔진 스냅샷 — 밸런스 사양 정답지 (읽기 전용)
└─ unity-assets/      # 아트·카탈로그 원본 데이터 (294건 메타 + 스프라이트 290장)
```

## Unity 앱

- 실행: `Client/Jackpot`을 Unity 2022.3.39f1로 열고 ▶ Play — 씬 세팅 없이 메뉴가 자동 생성된다.
- 흐름: 메인 메뉴 → 시작 조합 선택(시너지 분석) → 런 플레이 → 도감/업적. 프로필은 로컬 저장.
- 엔진은 UnityEngine 비의존 순수 C#이라 에디터 없이 검증 가능:
  ```bash
  dotnet run --project Client/Jackpot/Tools/EngineTests
  ```
- Android 베이스라인(패키지명·세로 고정·IL2CPP/ARM64)은 에디터 스크립트가 자동 적용한다.

## 웹

Firebase Hosting 프로젝트 `jackpotrun-web` 에 배포되며, `public/` 아래는 성격이 셋으로 나뉜다.

| | 정체 | 백엔드 필요? |
|---|---|---|
| `play/` | **게임 본체** — JS 엔진 내장 | 방 링크 확인(RTDB `jackpotlink`) · 랭킹은 선택적 |
| `jackpotpick/` · `jackpotdex/` | 외부 봇 연동 **뷰어** | 봇이 RTDB 로 push 해야 함 |
| `ranking/` | 글로벌 랭킹 보드 | RTDB `slotrank` 읽기 |

- 배포: `firebase deploy --only hosting,database --project jackpotrun-web`
- 데모(백엔드 없이 UI 확인): `/jackpotpick/?demo=1`
- 루트 `/` 에는 index 가 없다. 진입점은 위 네 경로이며 실제 게임은 `/play/`(방 링크 필요) 다.

### `play/` — 브라우저 단독 웹게임

여기만 예외다. `play/` 는 뷰어가 아니라 **자체 JS 엔진을 가진 게임 본체**다(게임 진행에는 백엔드가 필요 없다).
진행 상황은 브라우저 localStorage(`slotweb_profile`)에 저장된다.

- `engine.js` 가 `SlotV2Engine.kt` 의 확률·점수·요구치 공식을 JS 로 포팅한 자체 엔진.
- 방 링크로만 열린다: `boot.js` 가 `link.js` 로 `?k=` 토큰을 확인한 뒤에만 게임(`ui.js`)을 불러온다. 링크는 봇이 RTDB `jackpotlink/<토큰>` 에 만들고 하루가 지나면 DB 규칙이 읽기를 막는다. 설계: [Docs/ROOM_LINK_DESIGN.md](Docs/ROOM_LINK_DESIGN.md). (정적 파일이라 파일을 직접 받아 돌리는 것까지는 막지 못한다.)
- 랭킹은 RTDB `slotrank` · `slotrank_asc` · `slotrank_deep`(기기마다 한 줄, 닉네임만). 로그인은 없다. 랭킹 연결이 안 돼도 게임은 동작.
- 검증: `cd public/play && node _harness.mjs` → `{ok,errorCount,errors,notes}`. 일반300+심화300+스트레스200런. 링크 확인은 `node tools/test_link.mjs`.
  **배포 대상 아님**(`firebase.json` 의 `**/_harness*.mjs` ignore).
- ⚠️ Unity 앱/Kotlin 판과 **콘텐츠가 갈라져 있다** — 캐릭터 19 · 머신 19 · 장치 24 · 증강 89 · 유물 73 ·
  아이템 78 이고, 테마빌드 25 · 심화모드(주머니) · 승천은 이 판 전용이다.

### RTDB 노드

| 노드 | 쓰는 쪽 |
|---|---|
| `jackpotdex` · `jackpotcmd` · `jackpotcatalog` · `jackpothall` | 외부 봇 ↔ 뷰어 |
| `jackpotrank` | 폐기(옛 Unity 점수 노드 — 지금은 아무도 읽거나 쓰지 않음) |
| `jackpotlink` | 봇이 씀(방 링크) · `play/` 가 토큰 하나씩 읽기 |
| `slotrank` · `slotrank_asc` · `slotrank_deep` | 웹(`play/`) · **Unity 앱**이 씀 · `ranking/` 은 `slotrank` 읽기 |

## 데이터

- `unity-assets/manifest.json` — 콘텐츠 294건(이름·효과·등급·가격·해금 조건)의 단일 소스.
  `id`가 스프라이트 파일명과 1:1 대응.
- 수치·공식의 정답지는 `kotlin-reference/`(구현 스냅샷)와 `Docs/EngineSpec/`(추출 사양서).

## 표기 규칙

숫자의 소수는 항상 2자리까지, 끝의 0은 제거한다 (`1.50` → `1.5`, `2.00` → `2`).
