(() => {
"use strict";
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const scenes = all(".scene");
const chapters = all("#chapters a");
const topbar = $(".topbar");
const menu = $(".menu-toggle");
const deck = $("#deck");
const previous = $("#previous-step");
const next = $("#next-step");
const count = $("#hud-step");
const demo = $("#demo-video");
const pick = id => (window.JAM_ICONS || []).find(item => item.id === id);
let current = 0;

function iconImage(icon) {
  const image = new Image();
  image.alt = "";
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(icon.svg);
  return image;
}
function staff(selector, ids) {
  const root = $(selector);
  ids.forEach((id, i) => {
    const icon = pick(id);
    if (!icon) return;
    const image = iconImage(icon);
    image.style.left = (11 + 78 * i / (ids.length - 1)) + "%";
    image.style.top = (i % 2 ? 34 : 65) + "%";
    root.append(image);
  });
}
staff("#opening-staff", ["0-4","1-4","2-3","3-3","4-4","5-2"]);
staff("#closing-staff", ["0-4","1-4","2-3","4-4"]);

const names = ["드럼","신디사이저","베이스 기타","어쿠스틱 기타","클린 일렉트릭 기타","디스토션 일렉트릭 기타"];
names.forEach((name, group) => {
  const col = document.createElement("div");
  col.className = "glyph-col";
  const caption = document.createElement("p");
  caption.textContent = name;
  col.append(caption);
  for (let i=0; i<6; i++) {
    const icon = pick(group + "-" + i);
    if (icon) col.append(iconImage(icon));
  }
  $("#glyph-grid").append(col);
});
all("[data-icon]").forEach(node => {
  const icon = pick(node.dataset.icon);
  if (!icon) return;
  node.setAttribute("aria-hidden", "true");
  node.append(iconImage(icon));
});

const tabButtons = all(".study-tabs button");
function chooseTab(tab) {
  tabButtons.forEach(button => {
    const active = tab === button;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    document.getElementById(button.getAttribute("aria-controls")).hidden = !active;
  });
  fitScene();
}
tabButtons.forEach((tab, index) => {
  tab.addEventListener("click", () => chooseTab(tab));
  tab.addEventListener("keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const another = tabButtons[1 - index];
    chooseTab(another);
    another.focus();
  });
});

function fitScene() {
  const scene = scenes[current];
  const body = scene.querySelector(".scene-body");
  const style = getComputedStyle(scene);
  const room = deck.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const fit = Math.min(1, room / Math.max(1, body.offsetHeight));
  body.style.setProperty("--fit", String(fit));
}
function closeMenu() {
  topbar.removeAttribute("data-open");
  menu.setAttribute("aria-expanded", "false");
}
menu.addEventListener("click", () => {
  const opened = topbar.toggleAttribute("data-open");
  menu.setAttribute("aria-expanded", String(opened));
});
function show(index, userAction = false) {
  if (index < 0 || index >= scenes.length) return;
  const old = scenes[current];
  const target = scenes[index];
  if (old !== target) old.querySelectorAll("video").forEach(video => video.pause());
  current = index;
  scenes.forEach((scene, i) => { scene.hidden = i !== index; });
  chapterState(target.id);
  count.textContent = (index + 1) + " / " + scenes.length;
  previous.setAttribute("aria-disabled", String(index === 0));
  next.setAttribute("aria-disabled", String(index === scenes.length - 1));
  closeMenu();
  fitScene();
  requestAnimationFrame(fitScene);
  const hash = "#" + target.id;
  if (location.hash !== hash) history.replaceState(null, "", hash);
  if (userAction && target.id === "A-2") {
    demo.currentTime = 0;
    demo.play().catch(() => {});
  }
}
function chapterState(id) {
  const chapter = id.split("-")[0];
  chapters.forEach(link => link.setAttribute("aria-current", String(link.hash === "#" + chapter)));
}
function indexFromHash(hash) {
  return scenes.findIndex(scene => "#" + scene.id === hash);
}
document.addEventListener("click", e => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  const index = indexFromHash(link.hash);
  if (index < 0) return;
  e.preventDefault();
  show(index, true);
  link.blur();
});
previous.addEventListener("click", () => show(current - 1, true));
next.addEventListener("click", () => show(current + 1, true));
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { closeMenu(); return; }
  if (e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  const forward = e.key === "Enter" || e.key === " " || e.code === "Space" || e.key === "ArrowRight";
  const back = e.key === "ArrowLeft";
  if (!forward && !back) return;
  if (e.target.closest("button,a,video,input,textarea,select,[contenteditable]")) return;
  e.preventDefault();
  show(current + (back || e.shiftKey ? -1 : 1), true);
});
addEventListener("hashchange", () => {
  const index = indexFromHash(location.hash);
  if (index >= 0) show(index);
});
addEventListener("resize", fitScene);
document.fonts?.ready.then(fitScene);
all("img,video").forEach(item => {
  item.addEventListener("load", fitScene);
  item.addEventListener("loadedmetadata", fitScene);
});
show(Math.max(0, indexFromHash(location.hash)));
})();
