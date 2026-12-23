// public/play/link.js 확인 — fetch · localStorage · location 을 흉내 낸다(네트워크 안 씀).
// 실행: node tools/test_link.mjs   (실패하면 exit 1)
const LINK_URL = new URL("../public/play/link.js", import.meta.url).href;
const KEY = "jackpot-room-link-v1";
const A = "a".repeat(24), B = "b".repeat(24);
const HOUR = 3_600_000;

let fails = 0, passes = 0;
function eq(actual, expected, name) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) passes++; else { fails++; console.error(`실패: ${name}\n  기대 ${e}\n  실제 ${a}`); }
}

// 토큰별 응답: "open:<만료>" · "null" · 401/403/404/500(수) · "net"(네트워크 오류) · "junk"(JSON 아님) · "odd"(만료 없음)
let server = {}, calls = [];
globalThis.fetch = async (url, opt) => {
  const k = url.match(/\/jackpotlink\/([0-9a-f]{24})\.json$/)[1];
  calls.push(k);
  eq(opt.cache, "no-store", "cache 는 no-store");
  const r = server[k];
  if (r === "net" || r === undefined) throw new TypeError("network");
  if (typeof r === "number") return { status: r, json: async () => ({ error: "x" }) };
  return { status: 200, json: async () => {
    if (r === "junk") throw new SyntaxError("junk");
    if (r === "null") return null;
    if (r === "odd") return {};
    return { issuedAt: 1, expiresAt: Number(r.slice(5)) };
  } };
};

function storage(init, broken) {
  const m = new Map(Object.entries(init || {}));
  return {
    map: m,
    getItem: (k) => { if (broken === "all") throw new Error("막힘"); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => { if (broken) throw new Error("막힘"); m.set(k, String(v)); },
    removeItem: (k) => { if (broken) throw new Error("막힘"); m.delete(k); },
  };
}
let seq = 0;
// 새 창 하나 — 모듈을 새로 불러 메모리 기억을 비운다.
async function open({ k, saved, res = {}, broken } = {}) {
  server = res; calls = [];
  globalThis.location = { search: k == null ? "" : `?k=${k}` };
  globalThis.localStorage = storage(saved ? { [KEY]: typeof saved === "string" ? saved : JSON.stringify(saved) } : {}, broken);
  return import(`${LINK_URL}?n=${++seq}`);
}
const stored = () => JSON.parse(localStorage.map.get(KEY) ?? "null");

const later = Date.now() + 20 * HOUR, past = Date.now() - HOUR;
const openRes = `open:${later}`;
const OK = { ok: true }, NONE = { ok: false, reason: "none" }, CLOSED = { ok: false, reason: "closed" }, OFF = { ok: false, reason: "offline" };
let m;

// 주소 토큰: 통과 / 닫힘 / 모름
m = await open({ k: A, res: { [A]: openRes } });
eq(await m.checkLink(), OK, "주소 토큰 통과");
eq(stored(), { k: A, expiresAt: later }, "통과하면 기억한다");
eq(m.linkExpired(), false, "통과 뒤에는 안 지남");

for (const [r, name] of [["null", "200 null"], [401, "401"], [403, "403"], [404, "404"]]) {
  m = await open({ k: A, res: { [A]: r } });
  eq(await m.checkLink(), CLOSED, `주소 토큰 닫힘(${name})`);
  eq(stored(), null, `닫힌 토큰은 기억하지 않는다(${name})`);
}
for (const [r, name] of [["net", "네트워크"], [500, "500"], [503, "503"], ["junk", "JSON 아님"], ["odd", "만료 없는 200"]]) {
  m = await open({ k: A, res: { [A]: r } });
  eq(await m.checkLink(), OFF, `주소 토큰 모름(${name})`);
}

// 링크 없이 / 모양이 틀린 토큰
m = await open({});
eq(await m.checkLink(), NONE, "토큰 없음");
eq(calls, [], "토큰이 없으면 묻지 않는다");
eq(m.linkExpired(), true, "기억이 없으면 지난 것");
for (const bad of ["abc", "A".repeat(24), "g".repeat(24), "a".repeat(25), "..%2Fslotrank"]) {
  m = await open({ k: bad });
  eq(await m.checkLink(), NONE, `모양이 틀린 토큰(${bad})`);
  eq(calls, [], `모양이 틀리면 묻지 않는다(${bad})`);
}
for (const bad of ["{", "null", JSON.stringify({ k: "abc", expiresAt: later }), JSON.stringify({ k: A, expiresAt: "x" })]) {
  m = await open({ saved: bad });
  eq(await m.checkLink(), NONE, `깨진 기억(${bad})`);
}

// 기억한 토큰으로 이어서
m = await open({ saved: { k: B, expiresAt: later }, res: { [B]: openRes } });
eq(await m.checkLink(), OK, "기억한 토큰으로 이어서");
eq(calls, [B], "기억한 토큰 하나만 확인");

m = await open({ k: A, saved: { k: B, expiresAt: later }, res: { [A]: 401, [B]: openRes } });
eq(await m.checkLink(), OK, "주소는 닫혔고 기억한 토큰이 열림");
eq(calls, [A, B], "주소 → 기억 순서");

m = await open({ k: A, saved: { k: B, expiresAt: later }, res: { [A]: openRes, [B]: openRes } });
eq(await m.checkLink(), OK, "주소 토큰이 먼저");
eq(calls, [A], "주소가 통과하면 더 묻지 않는다");
eq(stored(), { k: A, expiresAt: later }, "새 링크로 바꿔 기억");

m = await open({ k: A, saved: { k: A, expiresAt: later }, res: { [A]: openRes } });
await m.checkLink();
eq(calls, [A], "같은 토큰은 한 번만");

m = await open({ saved: { k: B, expiresAt: past }, res: { [B]: 401 } });
eq(await m.checkLink(), CLOSED, "기억한 토큰이 닫힘");
eq(stored(), null, "닫힌 기억은 지운다");

// 기억한 토큰이 오프라인일 때
m = await open({ saved: { k: B, expiresAt: later }, res: { [B]: "net" } });
eq(await m.checkLink(), OK, "오프라인 + 아직 안 지남 → 통과");
m = await open({ saved: { k: B, expiresAt: past }, res: { [B]: "net" } });
eq(await m.checkLink(), OFF, "오프라인 + 지남 → offline");
eq(stored(), { k: B, expiresAt: past }, "모를 때는 지우지 않는다");
m = await open({ k: A, saved: { k: A, expiresAt: later }, res: { [A]: 500 } });
eq(await m.checkLink(), OK, "주소 = 기억 토큰, 5xx + 안 지남 → 통과");
m = await open({ k: A, saved: { k: B, expiresAt: later }, res: { [A]: "net", [B]: "net" } });
eq(await m.checkLink(), OK, "둘 다 모름 + 기억이 안 지남 → 통과");
m = await open({ k: A, saved: { k: B, expiresAt: later }, res: { [A]: "net", [B]: 401 } });
eq(await m.checkLink(), OFF, "주소 모름 + 기억 닫힘 → offline");
m = await open({ k: A, saved: { k: B, expiresAt: later }, res: { [A]: 401, [B]: "net" } });
eq(await m.checkLink(), OK, "주소 닫힘 + 기억 모름(안 지남) → 통과");

// localStorage 를 못 쓸 때 — 이 창 안에서만 기억
for (const broken of ["all", "write"]) {
  m = await open({ k: A, res: { [A]: openRes }, broken });
  eq(await m.checkLink(), OK, `저장 못 함(${broken}) 통과`);
  eq(m.linkExpired(), false, `저장 못 함(${broken}) 메모리 기억`);
  globalThis.location = { search: "" };
  server = { [A]: "net" };
  eq(await m.checkLink(), OK, `저장 못 함(${broken}) 오프라인도 메모리로 통과`);
  server = { [A]: 401 };
  eq(await m.checkLink(), CLOSED, `저장 못 함(${broken}) 닫힘`);
  eq(m.linkExpired(), true, `저장 못 함(${broken}) 닫히면 잊는다`);
}
m = await open({ broken: "all" });
eq(await m.checkLink(), NONE, "저장 못 함 + 토큰 없음");

// linkExpired
m = await open({ saved: { k: B, expiresAt: later } });
eq(m.linkExpired(), false, "linkExpired: 안 지남");
m = await open({ saved: { k: B, expiresAt: past } });
eq(m.linkExpired(), true, "linkExpired: 지남");
eq(calls, [], "linkExpired 는 묻지 않는다");

// 10초 제한 — 답이 없으면 끊고 모름
const realTimeout = globalThis.setTimeout;
let waited = 0;
globalThis.setTimeout = (fn, ms) => { waited = ms; return realTimeout(fn, 5); };
m = await open({ k: A });
globalThis.fetch = (url, opt) => new Promise((_, rej) => opt.signal.addEventListener("abort", () => rej(new Error("abort"))));
eq(await m.checkLink(), OFF, "답이 없으면 끊고 offline");
eq(waited, 10000, "제한 시간 10초");
globalThis.setTimeout = realTimeout;

console.log(`link.js: 통과 ${passes} · 실패 ${fails}`);
process.exit(fails ? 1 : 0);
