/* PLAY JAM 발표 웹 · 조작
   - Enter·Space 다음 장면 · Shift와 함께 이전 · 스크롤과 연동
   - A: 실제 V3 연주 화면(assets/demo-engine.js)을 발표 웹 안에서 실행
   - E: 같은 13칸이 질문에 따라 다시 묶이는 분석 도판
   수치를 바꿀 때는 아래 SURVEY와 index.html의 문장을 함께 바꾼다. */
(() => {
"use strict";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ── 설문 마감 데이터 (13건, 자기보고) ── */
const SURVEY = {
  total: 13,
  appealHigh: 10,          // 화면 매력 4~5점
  funHigh: 8,              // 재미 4~5점
  input: [7, 3, 3],        // 완료 · 시도 후 미완료 · 미시도
  funByInput: [7, 1],      // 재미 4~5점 · 완료 7명 중 / 미완료·미시도 6명 중
  device: [7, 5, 1]        // 모바일 · 모바일→PC · PC
};

/* ── 원본 기호 ── */
const ICONS = window.JAM_ICONS || [];
const INSTRUMENTS = ["드럼", "신디사이저", "베이스 기타", "어쿠스틱 기타", "클린 일렉트릭 기타", "디스토션 일렉트릭 기타"];
const iconUrl = icon => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(icon.svg);
const iconOf = (group, slot) => ICONS.find(i => i.group === group && i.slot === slot);

function buildStaff(root, notes) {
  if (!root || !ICONS.length) return;
  root.innerHTML = '<div class="lines"></div>';
  notes.forEach(([group, slot, x, y, size]) => {
    const icon = iconOf(group, slot);
    const el = document.createElement("span");
    el.className = "glyph";
    el.style.cssText = `left:${x}%;top:${y}%;--size:${size}`;
    el.innerHTML = `<img src="${iconUrl(icon)}" alt="">`;
    root.append(el);
  });
}
// [악기, 기호, 가로%, 세로%, 크기] · 비대칭 배치
buildStaff($("#opening-staff"), [
  [0, 1, 6, 58, "clamp(54px,7vw,104px)"], [1, 3, 15, 30, "clamp(44px,5vw,78px)"],
  [2, 2, 27, 66, "clamp(70px,10vw,150px)"], [3, 4, 39, 40, "clamp(40px,4.4vw,70px)"],
  [4, 1, 50, 72, "clamp(52px,6vw,96px)"], [5, 5, 58, 26, "clamp(80px,12vw,190px)"],
  [0, 3, 71, 62, "clamp(44px,5vw,80px)"], [1, 5, 80, 36, "clamp(60px,8vw,128px)"],
  [3, 2, 91, 70, "clamp(46px,5.4vw,86px)"]
]);
buildStaff($("#closing-staff"), [
  [0, 2, 20, 50, "clamp(40px,5vw,76px)"], [1, 1, 40, 38, "clamp(40px,5vw,76px)"],
  [4, 3, 60, 62, "clamp(40px,5vw,76px)"], [5, 2, 80, 44, "clamp(40px,5vw,76px)"]
]);

// B · 36개 기호 표
const grid = $("#glyph-grid");
if (grid && ICONS.length) {
  grid.innerHTML = INSTRUMENTS.map((name, g) => `
    <div class="glyph-col"><p><b>${name}</b>기본 1 · 그래픽 5</p>
      ${[0, 1, 2, 3, 4, 5].map(s => `<span class="glyph-cell"><img src="${iconUrl(iconOf(g, s))}" alt="" loading="lazy"></span>`).join("")}
    </div>`).join("");
}

/* ── A · 실제 V3 연주 ── */
const frame = $("#demo-frame");
const stage = $("#stage");
const playBtn = $("#demo-play");
const stopBtn = $("#demo-stop");
const statusEl = $("#demo-status");
const scoreRows = $$("#beat-score > div").map(row => $$("b", row));
let demoPlaying = false;
let lastBar = 0;
const demoApi = () => frame?.contentWindow?.presentationDemo;

if (frame && window.PLAYJAM_DEMO_SOURCE) {
  frame.addEventListener("load", () => { playBtn.disabled = !demoApi(); });
  const engine = new TextDecoder().decode(Uint8Array.from(atob(window.PLAYJAM_DEMO_SOURCE), c => c.charCodeAt(0)));
  // The presentation has its own opening. The embedded welcome dialog would take keyboard focus.
  frame.srcdoc = engine.replace("jamStart.showModal();", "");
  delete window.PLAYJAM_DEMO_SOURCE;
} else if (statusEl) {
  statusEl.innerHTML = '연주 화면을 불러오지 못했습니다. <a href="https://playjam-jam.github.io/preview/?rev=415e661" target="_blank" rel="noopener">작품 웹에서 열기 ↗</a>';
}

function clearScore() { scoreRows.flat().forEach(c => { c.removeAttribute("data-on"); c.removeAttribute("data-current"); }); }
function onDemoEvent(e) {
  if (e.type === "beat") {
    if (lastBar !== e.bar) { lastBar = e.bar; statusEl.textContent = e.bar === 1 ? "첫 바퀴 · 드럼" : "두 번째 바퀴 · 드럼 + 건반"; }
    scoreRows.forEach(row => row.forEach((c, i) => { c.dataset.current = String(i === e.beat); }));
    scoreRows[1][e.beat].dataset.on = String(e.drum);
    scoreRows[2][e.beat].dataset.on = String(e.keys);
    return;
  }
  statusEl.textContent = e.type === "finished" ? "시연 완료 · 화면 안을 직접 눌러 이어서 연주할 수 있습니다." : "소리를 열지 못했습니다. 네 박 시연을 다시 눌러 주세요.";
  scoreRows.flat().forEach(c => c.removeAttribute("data-current"));
  demoPlaying = false;
  playBtn.textContent = "다시 시연";
}
function startDemo() {
  const api = demoApi();
  if (!api) return;
  clearScore(); lastBar = 0;
  demoPlaying = true;
  playBtn.textContent = "다시 시연";
  statusEl.textContent = "시연 준비";
  api.play(onDemoEvent);
}
function stopDemo(message) {
  demoApi()?.stop();
  if (demoPlaying || message) statusEl.textContent = message || "시연 종료";
  demoPlaying = false;
  scoreRows.flat().forEach(c => c.removeAttribute("data-current"));
}
playBtn?.addEventListener("click", startDemo);
stopBtn?.addEventListener("click", () => { stopDemo("시연 종료"); });
$$(".segmented button").forEach(btn => btn.addEventListener("click", () => {
  $$(".segmented button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
  $(".stage-frame").dataset.width = btn.dataset.width;
}));
// 시연 구간을 벗어나면 소리를 멈춘다
new IntersectionObserver(([en]) => { if (!en.isIntersecting) stopDemo(); }, { threshold: 0 }).observe(stage);

/* ── D · 영상: 화면에 보일 때만 음소거 재생, 벗어나면 정지 ── */
const reel = $("#reel");
if (reel) new IntersectionObserver(([en]) => {
  if (en.isIntersecting && en.intersectionRatio > .5) { if (!reduceMotion) reel.play().catch(() => {}); }
  else reel.pause();
}, { threshold: [0, .5, 1] }).observe(reel);

/* ── D · 탭 ── */
const tabs = $$('[role="tab"]');
function selectTab(tab) {
  tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t));
  t.addEventListener("keydown", e => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const n = tabs[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
    selectTab(n); n.focus();
  });
});

/* ── E · 분석 도판 ── */
const figure = $("#figure");
const plot = $("#plot");
const cellsRoot = $("#plot-cells");
const groupsRoot = $("#plot-groups");
const legend = $("#plot-legend");
const figCaption = $("#figure-caption");
const N = SURVEY.total;
const rowA = [], rowB = [];
for (let i = 0; i < N * 2; i++) {
  const c = document.createElement("i");
  c.className = "cell";
  cellsRoot.append(c);
  (i < N ? rowA : rowB).push(c);
}
const dot = v => `<i style="background:var(--${v})"></i>`;
const STATES = {
  appeal: { caption: "설문 13건 · 1명 = 1칸 · 화면 매력", legend: `${dot("drum")}4~5점 · ○ 1~3점` },
  fun: { caption: "같은 13건 · 화면 매력과 재미", legend: `${dot("drum")}화면 매력 4~5점 · ${dot("dist")}재미 4~5점 · ○ 1~3점` },
  input: { caption: "같은 13건 · 첫 기호 입력 결과로 다시 묶기", legend: "○ 응답자 1명 · 설문 자기보고",
    groups: [[7, "입력 완료"], [3, "시도 후 미완료"], [3, "미시도"]] },
  "input-fun": { caption: "첫 입력 집단별 재미 4~5점", legend: `${dot("dist")}재미 4~5점 · 집단별 분모 표시`,
    groups: [[7, "입력 완료", "7 / 7"], [6, "미완료 · 미시도", "1 / 6"]] },
  p05: { caption: "P05 · 11/24 19:40 · 모바일 튜토리얼", legend: "Clarity 기록을 옮긴 관찰 · 실제 시간 간격 유지" },
  device: { caption: "같은 13건 · 체험을 시작한 기기", legend: `${dot("synth")}모바일에서 시작 12 / 13`,
    groups: [[7, "모바일"], [5, "모바일 → PC"], [1, "PC"]], narrow: true }
};
let figState = "appeal";

function layout() {
  const W = plot.clientWidth, H = plot.clientHeight;
  const cw = Math.min(28, W / 23);
  plot.style.setProperty("--cw", cw + "px");
  const st = STATES[figState];
  const place = (c, x, y) => { c.style.setProperty("--x", x + "px"); c.style.setProperty("--y", y + "px"); };
  const setFill = (c, cls) => { c.className = "cell" + (cls ? " " + cls : ""); };
  groupsRoot.innerHTML = "";

  if (figState === "appeal" || figState === "fun") {
    const labelW = Math.min(W * .26, 132), countW = Math.min(W * .17, 84);
    const x0 = labelW, span = W - labelW - countW - cw;
    const rowY = [H * .12 + 30 - cw / 2, H * .44 + 30 - cw / 2];
    rowA.forEach((c, i) => { place(c, x0 + span * i / (N - 1), rowY[0]); setFill(c, i < SURVEY.appealHigh ? "on-appeal" : ""); c.style.opacity = 1; });
    rowB.forEach((c, i) => {
      place(c, x0 + span * i / (N - 1), rowY[1]);
      setFill(c, figState === "fun" && i < SURVEY.funHigh ? "on-fun" : "");
      c.style.opacity = figState === "fun" ? 1 : 0;
    });
  } else if (st.groups) {
    rowA.forEach(c => { c.style.opacity = 0; });
    const usable = st.narrow ? W * .64 : W;
    const colW = usable / st.groups.length;
    const perRow = Math.max(2, Math.min(4, Math.floor((colW - 8) / (cw * 1.5))));
    let k = 0;
    st.groups.forEach(([n, label, ratio], g) => {
      const gx = colW * g;
      const pg = document.createElement("div");
      pg.className = "pg";
      pg.style.cssText = `left:${gx}px;width:${colW - 12}px`;
      pg.innerHTML = `<b>${n}</b><span>${label}</span><em>${ratio ? "재미 4~5점 " + ratio : ""}</em>`;
      groupsRoot.append(pg);
      for (let j = 0; j < n; j++, k++) {
        const c = rowB[k];
        place(c, gx + (j % perRow) * cw * 1.5, H * .46 + Math.floor(j / perRow) * cw * 1.5);
        c.style.opacity = 1;
        let fill = "on-ink";
        if (figState === "input-fun" && j < SURVEY.funByInput[g]) fill = "on-fun";
        if (figState === "device" && g < 2) fill = "on-mobile";
        setFill(c, fill);
      }
    });
  }
  figCaption.textContent = st.caption;
  legend.innerHTML = st.legend;
}
function setFigure(state) {
  if (state === figState && cellsRoot.dataset.ready) return;
  figState = state;
  figure.dataset.state = state;
  cellsRoot.dataset.ready = "1";
  layout();
}
setFigure("appeal");
addEventListener("resize", () => layout());
const stepEls = $$(".scrolly-steps .step");
const mobileLayout = matchMedia("(max-width: 720px)");
let activeAnalysisStep;
function syncAnalysis() {
  const readingLine = mobileLayout.matches
    ? Math.max(innerHeight * .60, figure.getBoundingClientRect().bottom + 20)
    : innerHeight * .54;
  const active = stepEls.findLast(step => step.getBoundingClientRect().top <= readingLine) || stepEls[0];
  if (active === activeAnalysisStep) return;
  activeAnalysisStep?.classList.remove("is-current");
  active.classList.add("is-current");
  activeAnalysisStep = active;
  setFigure(active.dataset.state);
}
addEventListener("resize", syncAnalysis);

/* ── 목차 · 진행 표시 ── */
const index = $("#index");
const toggle = $("#index-toggle");
const navLinks = $$("#index-list a");
const chapters = $$("main > .chapter");
const progress = $("#progress span");
let hideTimer;
addEventListener("mousemove", e => {
  if (e.clientY < 64) { index.classList.add("show"); clearTimeout(hideTimer); }
  else if (!index.matches(":hover")) { clearTimeout(hideTimer); hideTimer = setTimeout(() => index.classList.remove("show"), 400); }
});
toggle.addEventListener("click", () => {
  const open = !index.classList.contains("open");
  index.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", String(open));
});
navLinks.forEach(a => a.addEventListener("click", () => { index.classList.remove("open", "show"); toggle.setAttribute("aria-expanded", "false"); }));

function onScroll() {
  syncAnalysis();
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  progress.style.width = (max > 0 ? y / max * 100 : 0) + "%";
  let cur = chapters[0];
  for (const ch of chapters) if (ch.getBoundingClientRect().top < innerHeight * .4) cur = ch;
  navLinks.forEach(a => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + cur.id)));
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* 발표 장면 이동 */
const steps = $$("[data-step]");
const previousStep = $("#previous-step");
const nextStep = $("#next-step");
const stepCount = $("#hud-step");
let pointer = 0;
let pendingStep = null;
let advanceTimer;
let sceneAnimation;

function stepFromPosition() {
  if (scrollY < 12) return 0;
  const line = innerHeight * .56;
  return Math.max(0, steps.findLastIndex(el => el.getBoundingClientRect().top < line));
}
function setStep(i) {
  steps[pointer]?.removeAttribute("data-presenting");
  pointer = i;
  steps[i].setAttribute("data-presenting", "");
  previousStep.setAttribute("aria-disabled", String(i === 0));
  nextStep.setAttribute("aria-disabled", String(i === steps.length - 1));
  stepCount.textContent = `${i + 1} / ${steps.length}`;
}
function releaseScroll() {
  pendingStep = null;
  clearTimeout(advanceTimer);
}
function goTo(i) {
  if (i < 0 || i >= steps.length) return;
  const direction = i < pointer ? -1 : 1;
  const el = steps[i];
  const rect = el.getBoundingClientRect();
  const analysis = el.classList.contains("step");
  const offset = analysis
    ? (mobileLayout.matches ? Math.max(innerHeight * .52, Math.min(figure.getBoundingClientRect().height + 28, innerHeight * .63)) :
        Math.max(42, (innerHeight - Math.min(rect.height, innerHeight * .7)) / 2 - 12))
    : (el.id === "stage" ? 16 : Math.min(94, innerHeight * .12));
  setStep(i);
  pendingStep = i;
  clearTimeout(advanceTimer);
  advanceTimer = setTimeout(releaseScroll, 850);
  if (el !== stage) stopDemo();
  if (!reduceMotion && el !== stage) {
    sceneAnimation?.cancel();
    sceneAnimation = el.animate([{ opacity: .76, translate: `0 ${direction * 8}px` }, { opacity: 1, translate: "0 0" }],
      { duration: 220, easing: "ease-out" });
  }
  scrollTo({ top: scrollY + rect.top - offset, behavior: reduceMotion ? "instant" : "smooth" });
  if (el.dataset.action === "demo") {
    stage.focus({ preventScroll: true });
    if (!playBtn.disabled) startDemo();
  }
}
addEventListener("scroll", () => {
  if (pendingStep === null) {
    const i = stepFromPosition();
    if (i !== pointer) setStep(i);
  }
}, { passive: true });
addEventListener("wheel", releaseScroll, { passive: true });
addEventListener("touchstart", releaseScroll, { passive: true });

previousStep.addEventListener("click", () => goTo(pointer - 1));
nextStep.addEventListener("click", () => goTo(pointer + 1));
navLinks.forEach(link => link.addEventListener("click", e => {
  const chapter = $(link.hash);
  const i = steps.findIndex(el => chapter?.contains(el));
  if (i < 0) return;
  e.preventDefault();
  goTo(i);
  link.blur();
}));
$("#opening-play").addEventListener("click", e => {
  e.preventDefault();
  goTo(steps.indexOf(stage));
});
document.addEventListener("keydown", e => {
  if ((e.key !== "Enter" && e.code !== "Space" && e.key !== " ") || e.defaultPrevented ||
      e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest("a, button, input, textarea, select, video, audio, [contenteditable], [role=tab]")) return;
  e.preventDefault();
  if (!e.repeat) goTo(pointer + (e.shiftKey ? -1 : 1));
});
setStep(stepFromPosition());
// iframe 안을 누른 뒤에도 Enter가 발표 진행으로 돌아오도록, 바깥을 누르면 포커스 회수
document.addEventListener("pointerdown", e => { if (!e.target.closest("iframe")) frame?.blur(); });
})();
