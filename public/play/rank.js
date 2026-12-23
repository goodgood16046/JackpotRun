// ── 잭팟 슬롯 (웹 단독판) — 랭킹 모듈 ────────────────────────────────
// 기존 잭팟런(jackpot* 노드)과 완전 격리된 별도 노드 `slotrank` 사용.
// 기기마다 한 줄(slotrank/<cid>) = 최고 기록(더 높을 때만 갱신). 무인증·캐주얼 보드라
// 클라 점수라 위변조 가능성은 있음(설계상 수용). 게임 로직은 Firebase 없이도 동작.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, get, set, query, orderByChild, limitToLast } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { DATABASE_URL } from "./link.js";

// 독립 프로젝트 jackpotrun-web (모카봇 mokabot-8ed4d 에서 분리, 2026-08-07).
const firebaseConfig = {
  apiKey: "AIzaSyB2mxXO01_Rbaz3S_gyVYvPlnnGcYsLGjM",
  authDomain: "jackpotrun-web.firebaseapp.com",
  databaseURL: DATABASE_URL,
  projectId: "jackpotrun-web",
  storageBucket: "jackpotrun-web.firebasestorage.app",
  messagingSenderId: "52817920989",
  appId: "1:52817920989:web:02b32f4499f4dd4f4d6c34",
};
let _db = null;
function db() { if (!_db) { try { _db = getDatabase(initializeApp(firebaseConfig)); } catch (e) { _db = null; } } return _db; }

export function myCid() {
  let c = localStorage.getItem("slotweb_cid");
  if (!c) { c = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("slotweb_cid", c); }
  return c;
}
export function savedNick() { return localStorage.getItem("slotweb_nick") || ""; }
export function setNick(n) { localStorage.setItem("slotweb_nick", (n || "").slice(0, 16)); }

// 읽은 줄은 화면에 넘기기 전에 모양을 맞춘다 — stage·asc 는 DB 규칙이 검사하지 않고 화면이 HTML 에 그대로 넣는다.
const count = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
function shapeRow(v) {
  const o = v && typeof v === "object" ? v : {};
  const nick = typeof o.nick === "string" && o.nick ? o.nick.slice(0, 16) : "익명";
  return { nick, score: count(o.score), stage: count(o.stage), asc: count(o.asc), ts: count(o.ts) };
}
function shapeRows(snap) {
  const out = [];
  snap.forEach((ch) => { out.push({ cid: ch.key, ...shapeRow(ch.val()) }); });
  return out.sort((a, b) => b.score - a.score);
}

/** 최고기록 등록(더 높을 때만 갱신). entry={nick,score,stage}. 반환: {ok, rankUpdated} */
export async function submitScore(entry) {
  const d = db(); if (!d) return { ok: false };
  const nick = (entry.nick || "익명").trim().slice(0, 16) || "익명";
  setNick(nick);
  try {
    const node = ref(d, "slotrank/" + myCid());
    const cur = await get(node);
    const prev = cur.exists() ? shapeRow(cur.val()) : null;
    if (prev && prev.score >= entry.score) {
      // 점수는 유지하되 닉만 바뀌었으면 갱신
      if (prev.nick !== nick) await set(node, { nick, score: prev.score, stage: prev.stage, ts: prev.ts });
      return { ok: true, rankUpdated: false, best: prev.score };
    }
    await set(node, { nick, score: Math.floor(entry.score), stage: entry.stage || 0, ts: Date.now() });
    return { ok: true, rankUpdated: true, best: Math.floor(entry.score) };
  } catch (e) { return { ok: false, err: e.message }; }
}

/** 심화 학기(승천) 랭킹 — 별도 노드 slotrank_asc. entry={nick,score,stage,asc}. */
export async function submitAscScore(entry) {
  const d = db(); if (!d) return { ok: false };
  const nick = (entry.nick || "익명").trim().slice(0, 16) || "익명";
  try {
    const node = ref(d, "slotrank_asc/" + myCid());
    const cur = await get(node);
    const prev = cur.exists() ? shapeRow(cur.val()) : null;
    if (prev && prev.score >= entry.score) {
      if (prev.nick !== nick) await set(node, { nick, score: prev.score, stage: prev.stage, asc: prev.asc, ts: prev.ts });
      return { ok: true, rankUpdated: false, best: prev.score };
    }
    await set(node, { nick, score: Math.floor(entry.score), stage: entry.stage || 0, asc: entry.asc || 0, ts: Date.now() });
    return { ok: true, rankUpdated: true, best: Math.floor(entry.score) };
  } catch (e) { return { ok: false, err: e.message }; }
}
export async function topAscScores(n = 50) {
  const d = db(); if (!d) return null;
  try {
    const snap = await get(query(ref(d, "slotrank_asc"), orderByChild("score"), limitToLast(n)));
    return snap.exists() ? shapeRows(snap) : [];
  } catch (e) { return null; }
}

/** 심화모드(deepMode 심볼 덱빌딩) 랭킹 — 별도 노드 slotrank_deep. entry={nick,score,stage}. */
export async function submitDeepScore(entry) {
  const d = db(); if (!d) return { ok: false };
  const nick = (entry.nick || "익명").trim().slice(0, 16) || "익명";
  try {
    const node = ref(d, "slotrank_deep/" + myCid());
    const cur = await get(node);
    const prev = cur.exists() ? shapeRow(cur.val()) : null;
    if (prev && prev.score >= entry.score) {
      if (prev.nick !== nick) await set(node, { nick, score: prev.score, stage: prev.stage, ts: prev.ts });
      return { ok: true, rankUpdated: false, best: prev.score };
    }
    await set(node, { nick, score: Math.floor(entry.score), stage: entry.stage || 0, ts: Date.now() });
    return { ok: true, rankUpdated: true, best: Math.floor(entry.score) };
  } catch (e) { return { ok: false, err: e.message }; }
}
export async function topDeepScores(n = 50) {
  const d = db(); if (!d) return null;
  try {
    const snap = await get(query(ref(d, "slotrank_deep"), orderByChild("score"), limitToLast(n)));
    return snap.exists() ? shapeRows(snap) : [];
  } catch (e) { return null; }
}

/** 상위 n명 (내림차순). 반환 배열 또는 null(오류). 각 항목에 cid 포함. */
export async function topScores(n = 50) {
  const d = db(); if (!d) return null;
  try {
    const snap = await get(query(ref(d, "slotrank"), orderByChild("score"), limitToLast(n)));
    return snap.exists() ? shapeRows(snap) : [];
  } catch (e) { return null; }
}
