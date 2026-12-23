// ── 들어오는 문 — 방 링크를 확인한 뒤에만 게임(ui.js)을 불러온다 ────────
import { checkLink } from "./link.js";
import { showLinkGate } from "./gate.js";

// localStorage 가 막힌 브라우저(접근하면 예외 · null)는 이 창 안의 메모리로 바꿔 끼운다 — game·ui·rank 가 그냥 읽는다.
function ensureStorage() {
  try { localStorage.getItem("slotweb_nick"); return; } catch (e) {}
  const m = new Map();
  Object.defineProperty(window, "localStorage", { configurable: true, value: {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  } });
}

async function boot() {
  ensureStorage();
  const link = await checkLink();
  if (!link.ok) { showLinkGate(link.reason); return; }
  try { await import("./ui.js"); } catch (e) { console.error(e); showLinkGate("offline"); }
}
boot();
