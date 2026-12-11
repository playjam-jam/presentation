(() => {
"use strict";
const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const sections = all(".section");
const chapters = all("#chapters a");
const previous = $("#previous-step");
const next = $("#next-step");
const count = $("#hud-step");
const progressFill = $("#progress-fill");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const sceneCue = new Audio("assets/playjam-scene-rim.wav");
sceneCue.preload = "auto";
let current = -1;

/* ---------- PLAY JAM 기호 ---------- */
const pick = id => (window.JAM_ICONS || []).find(item => item.id === id);
function iconImage(icon) {
  const image = new Image();
  image.alt = "";
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(icon.svg);
  return image;
}
const staffNotes = ["0-4","1-4","2-3","3-3","4-4","5-2"];
["#opening-staff", "#closing-staff"].forEach(selector => {
  const root = $(selector);
  staffNotes.forEach((id, i) => {
    const icon = pick(id);
    if (!icon) return;
    const image = iconImage(icon);
    image.style.left = (9 + 82 * i / (staffNotes.length - 1)) + "%";
    image.style.top = (i % 2 ? 34 : 65) + "%";
    root.append(image);
  });
});
all("[data-icon]").forEach(node => {
  const icon = pick(node.dataset.icon);
  if (!icon) return;
  node.setAttribute("aria-hidden", "true");
  node.append(iconImage(icon));
});

/* ---------- 현재 위치 · 진행 막대 · 목차 ---------- */
const chapterOf = id => ({"A":null,"C-3":"#C-2","E-2":"#E","E-3":"#E","F-2":"#F","H-3":"#H"})[id] ?? (id === "A" ? null : "#" + id);
function headHeight() { return $(".topbar").offsetHeight; }
function activeIndex() {
  const line = headHeight() + innerHeight * 0.35;
  let index = 0;
  sections.forEach((section, i) => { if (section.getBoundingClientRect().top <= line) index = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) index = sections.length - 1;
  return index;
}
function update() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progressFill.style.setProperty("--p", max > 0 ? Math.min(1, scrollY / max).toFixed(4) : "0");
  const index = activeIndex();
  if (index === current) return;
  current = index;
  const id = sections[index].id;
  const chapter = chapterOf(id);
  chapters.forEach(link => link.setAttribute("aria-current", String(link.hash === chapter)));
  const active = chapters.find(link => link.hash === chapter);
  if (active) {
    const nav = active.parentElement;
    if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({left: active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2, behavior: reduceMotion.matches ? "auto" : "smooth"});
  }
  count.textContent = String(index + 1).padStart(2, "0") + " / " + sections.length;
  previous.setAttribute("aria-disabled", String(index === 0));
  next.setAttribute("aria-disabled", String(index === sections.length - 1));
  const hash = "#" + id;
  if (location.hash !== hash) history.replaceState(null, "", index === 0 ? location.pathname + location.search : hash);
}
let ticking = false;
addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; update(); });
}, {passive: true});
addEventListener("resize", update);

/* ---------- 발표 진행: 다음/이전 섹션 ---------- */
function go(index) {
  if (index < 0 || index >= sections.length) return;
  sceneCue.currentTime = 0;
  sceneCue.play().catch(() => {});
  sections[index].scrollIntoView({behavior: reduceMotion.matches ? "auto" : "smooth", block: "start"});
}
previous.addEventListener("click", () => go(activeIndex() - 1));
next.addEventListener("click", () => go(activeIndex() + 1));
document.addEventListener("keydown", e => {
  if ($(".gallery-dialog").open || e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest("button,a,input,textarea,select,iframe,[contenteditable],[role=tab]")) return;
  const forward = (e.key === "Enter" && !e.shiftKey) || e.key === "ArrowRight";
  const back = (e.key === "Enter" && e.shiftKey) || e.key === "ArrowLeft";
  if (!forward && !back) return;
  e.preventDefault();
  go(activeIndex() + (back ? -1 : 1));
});

/* 예전 장면 주소(#C, #D-2 등)도 같은 위치로 연결 */
const aliases = {"#C":"#B", "#D-2":"#D", "#D-3":"#D", "#G-2":"#F", "#H-2":"#H"};
if (aliases[location.hash]) {
  history.replaceState(null, "", aliases[location.hash]);
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
document.addEventListener("click", e => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({behavior: reduceMotion.matches ? "auto" : "smooth", block: "start"});
  link.blur();
});

/* ---------- 스크롤 등장 · 수치 카운트 ---------- */
function countUp(node) {
  const end = Number(node.dataset.count);
  if (reduceMotion.matches || !end) { node.textContent = String(end); return; }
  const start = performance.now();
  const duration = Math.min(1400, 500 + end * 6);
  const step = now => {
    const t = Math.min(1, (now - start) / duration);
    node.textContent = String(Math.round(end * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(step);
  };
  node.textContent = "0";
  requestAnimationFrame(step);
}
all("[data-reveal]").forEach(node => {
  const siblings = [...node.parentElement.children].filter(child => child.hasAttribute("data-reveal"));
  const order = siblings.indexOf(node);
  if (order > 0) node.style.setProperty("--d", Math.min(order, 5) * 0.09 + "s");
});
if ("IntersectionObserver" in window) {
  const revealer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      all("[data-count]", entry.target).forEach(countUp);
      revealer.unobserve(entry.target);
    });
  }, {rootMargin: "0px 0px -10% 0px", threshold: 0.12});
  all("[data-reveal]").forEach(node => revealer.observe(node));

  const runner = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const staff = entry.target;
      staff.classList.remove("is-running");
      void staff.offsetWidth;
      staff.classList.add("is-running");
    });
  }, {threshold: 0.6});
  all(".staff").forEach(staff => runner.observe(staff));
} else {
  all("[data-reveal]").forEach(node => node.classList.add("is-visible"));
}

/* ---------- 버전 탭 ---------- */
const tabs = all(".version-tabs [role=tab]");
function selectTab(tab, focus = false) {
  tabs.forEach(item => {
    const selected = item === tab;
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
    const panel = document.getElementById(item.getAttribute("aria-controls"));
    panel.classList.toggle("is-active", selected);
    panel.inert = !selected;
  });
  if (focus) tab.focus();
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", e => {
    const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
    if (e.key === "Home") { e.preventDefault(); selectTab(tabs[0], true); }
    else if (e.key === "End") { e.preventDefault(); selectTab(tabs[tabs.length - 1], true); }
    else if (step) { e.preventDefault(); selectTab(tabs[(i + step + tabs.length) % tabs.length], true); }
  });
});
if (tabs.length) selectTab(tabs.find(tab => tab.getAttribute("aria-selected") === "true") || tabs[0]);

/* ---------- 이미지 크게 보기 ---------- */
const galleryDialog = $(".gallery-dialog");
const galleryImage = $("img", galleryDialog);
const galleryTitle = $("#gallery-dialog-title");
all(".gallery-zoom").forEach(button => {
  button.addEventListener("click", () => {
    const thumbnail = $("img", button);
    galleryImage.src = thumbnail.currentSrc || thumbnail.src;
    galleryImage.alt = thumbnail.alt;
    galleryTitle.textContent = thumbnail.alt;
    galleryDialog.showModal();
  });
});
$("button", galleryDialog).addEventListener("click", () => galleryDialog.close());
galleryDialog.addEventListener("click", e => {
  if (e.target !== galleryDialog) return;
  const {left, top, right, bottom} = galleryDialog.getBoundingClientRect();
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) galleryDialog.close();
});

update();
})();
