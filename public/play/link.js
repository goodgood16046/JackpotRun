// ── 방 링크 확인 (화면 코드 없음) ─────────────────────────────────────
// 게임은 카톡방에서 모카봇이 보낸 링크(?k=<토큰>)로만 연다. 링크는 RTDB jackpotlink/<토큰> 에 있고
// 하루가 지나면 DB 규칙이 읽기를 막는다. Firebase SDK 없이 REST 로 한 번 읽는다. 설계: Docs/ROOM_LINK_DESIGN.md
export const DATABASE_URL = "https://jackpotrun-web-default-rtdb.asia-southeast1.firebasedatabase.app";

const STORE_KEY = "jackpot-room-link-v1";   // slotweb_* 로 짓지 않는다(진행도 옮기기 #jrmig 가 그 이름을 옮겨 버린다)
const TOKEN_RE = /^[0-9a-f]{24}$/;
const TIMEOUT_MS = 10000;
let memory = null;   // localStorage 를 못 쓰면 이 창 안에서만 기억

const isToken = (k) => typeof k === "string" && TOKEN_RE.test(k);

function stored() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY));
    return v && isToken(v.k) && typeof v.expiresAt === "number" ? v : null;
  } catch (e) { return null; }
}
// 기억한 링크 — 저장이 안 되는 브라우저는 메모리 쪽이 더 새것일 수 있어 늦게 닫히는 쪽을 쓴다.
function saved() {
  const s = stored();
  return memory && (!s || memory.expiresAt > s.expiresAt) ? memory : s;
}
function remember(k, expiresAt) {
  memory = { k, expiresAt };
  try { localStorage.setItem(STORE_KEY, JSON.stringify(memory)); } catch (e) {}
}
function forget(k) {
  if (memory && memory.k === k) memory = null;
  const s = stored();
  if (s && s.k === k) { try { localStorage.removeItem(STORE_KEY); } catch (e) {} }
}
function addressToken() {
  try { const k = new URLSearchParams(location.search).get("k"); return isToken(k) ? k : null; } catch (e) { return null; }
}

/** 토큰 하나 확인 → { state: "open", expiresAt } | { state: "closed" } | { state: "unknown" } */
async function probe(k) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${DATABASE_URL}/jackpotlink/${k}.json`, { cache: "no-store", signal: ctl.signal });
    if (res.status === 401 || res.status === 403 || res.status === 404) return { state: "closed" };
    if (res.status !== 200) return { state: "unknown" };
    const body = await res.json();
    if (body === null) return { state: "closed" };
    return typeof body.expiresAt === "number" ? { state: "open", expiresAt: body.expiresAt } : { state: "unknown" };
  } catch (e) { return { state: "unknown" }; }
  finally { clearTimeout(timer); }
}

/** 들어와도 되는지. { ok: true } 또는 { ok: false, reason: "none" | "closed" | "offline" } */
export async function checkLink() {
  const before = saved();
  const candidates = [];
  const fromAddress = addressToken();
  if (fromAddress) candidates.push(fromAddress);
  if (before && before.k !== fromAddress) candidates.push(before.k);

  const unknown = [];
  for (const k of candidates) {
    const r = await probe(k);
    if (r.state === "open") { remember(k, r.expiresAt); return { ok: true }; }
    if (r.state === "closed") forget(k);
    else unknown.push(k);
  }
  // 잠깐 끊긴 사람은 막지 않는다 — 기억한 링크가 기기 시계로 아직 안 지났을 때만.
  if (before && unknown.includes(before.k) && before.expiresAt > Date.now()) return { ok: true };
  if (unknown.length) return { ok: false, reason: "offline" };
  return { ok: false, reason: candidates.length ? "closed" : "none" };
}

/** 기억한 만료가 기기 시계로 지났는지(없으면 true). 새 판을 시작할 때 다시 확인할지 정하는 데만 쓴다. */
export function linkExpired() {
  const s = saved();
  return !s || !(s.expiresAt > Date.now());
}
