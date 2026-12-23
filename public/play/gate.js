// ── 링크 안내 화면 — 방 링크 없이(또는 닫힌 링크로) 들어왔을 때 ─────────
// boot.js · ui.js 가 같이 쓴다. 모양은 인트로 클래스 재사용.
const SCREENS = {
  none: {
    title: "방에서 받은 링크로 열어 주세요",
    body: "카톡방에서 <b>.잭팟웹</b> 을 치면 모카봇이 링크를 보내 줘요.",
  },
  closed: {
    title: "이 링크는 닫혔어요",
    body: "링크는 하루 동안만 열려요. 카톡방에서 <b>.잭팟웹</b> 을 다시 쳐서 새 링크를 받아 주세요. 하던 기록은 이 기기에 그대로 있어요.",
  },
  offline: { title: "연결을 확인하지 못했어요", body: "" },
};

export function showLinkGate(reason) {
  const s = SCREENS[reason] || SCREENS.offline;
  const offline = s === SCREENS.offline;
  // 게임 화면 위에 떠 있던 것(설정 기어 · 시트 · 레벨업 · 튜토리얼)은 치운다.
  const gear = document.getElementById("gearbtn"); if (gear) gear.style.display = "none";
  const sheet = document.getElementById("sheet-root"); if (sheet) sheet.innerHTML = "";
  document.querySelectorAll(".lvup-modal, #tut-root").forEach((n) => n.remove());
  const app = document.getElementById("app");
  app.innerHTML = `
    <div class="intro link-gate">
      <div class="intro-reels">${["cherry", "lucky7", "gem"].map((id) => `<span><img class="art-ico" src="../jackpotdex/img/sym_${id}.png" alt="" draggable="false"></span>`).join("")}</div>
      <h1 class="intro-title">🎰 <span class="g">잭팟 슬롯</span></h1>
      <div class="intro-best">${s.title}</div>
      ${s.body ? `<div class="intro-sub">${s.body}</div>` : ""}
      ${offline ? `<button class="intro-start">다시 시도</button>` : `<div class="intro-hint">명령 기호는 방마다 다를 수 있어요</div>`}
    </div>`;
  const retry = app.querySelector(".link-gate .intro-start");
  if (retry) retry.addEventListener("click", () => location.reload());
}
