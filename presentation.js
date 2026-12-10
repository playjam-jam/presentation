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
const sceneCue = new Audio("assets/playjam-scene-rim.wav");
sceneCue.preload = "auto";
const buildStatus = $("#build-step");
const builds = scenes.map(scene => {
  const elements = [...scene.querySelectorAll("[data-build]")];
  return {elements, max: Math.max(0, ...elements.map(element => Number(element.dataset.build)))};
});
const pick = id => (window.JAM_ICONS || []).find(item => item.id === id);
let current = 0;
let buildStep = 0;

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
    if (!icon) continue;
    const image = iconImage(icon);
    if (i === 0) image.classList.add("glyph-disc");
    col.append(image);
  }
  $("#glyph-grid").append(col);
});
all("[data-icon]").forEach(node => {
  const icon = pick(node.dataset.icon);
  if (!icon) return;
  node.setAttribute("aria-hidden", "true");
  node.append(iconImage(icon));
});

const reel = $(".reel video");
const reelControl = $(".reel-play");
reelControl.addEventListener("click", () => {
  if (reel.paused) reel.play().catch(() => {});
  else reel.pause();
});
function updateReelControl() {
  reelControl.textContent = reel.paused ? "▶" : "Ⅱ";
  reelControl.setAttribute("aria-label", reel.paused ? "릴스 재생" : "릴스 일시정지");
}
reel.addEventListener("play", updateReelControl);
reel.addEventListener("pause", updateReelControl);
reel.addEventListener("ended", updateReelControl);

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
function applyBuild(useAnnouncement = false) {
  const build = builds[current];
  build.elements.forEach(element => {
    element.toggleAttribute("data-active", Number(element.dataset.build) <= buildStep);
  });
  const hasNextBuild = buildStep < build.max;
  next.textContent = hasNextBuild ? "강조 →" : "다음 →";
  next.setAttribute("aria-label", hasNextBuild ? "다음 강조" : "다음 장면");
  next.setAttribute("aria-disabled", String(current === scenes.length - 1 && !hasNextBuild));
  previous.setAttribute("aria-label", buildStep > 0 ? "이전 강조" : "이전 장면");
  previous.setAttribute("aria-disabled", String(current === 0 && buildStep === 0));
  buildStatus.textContent = useAnnouncement && build.max ? "강조 " + buildStep + " / " + build.max : "";
}
function advance(direction) {
  const step = buildStep + direction;
  if (step >= 0 && step <= builds[current].max) {
    buildStep = step;
    applyBuild(true);
    return;
  }
  show(current + direction, true, direction < 0);
}
function show(index, userAction = false, completeBuild = false) {
  if (index < 0 || index >= scenes.length) return;
  const old = scenes[current];
  const target = scenes[index];
  if (old !== target) {
    old.querySelectorAll("video").forEach(video => video.pause());
    if (userAction) {
      sceneCue.currentTime = 0;
      sceneCue.play().catch(() => {});
    }
  }
  current = index;
  buildStep = completeBuild ? builds[index].max : 0;
  scenes.forEach((scene, i) => { scene.hidden = i !== index; });
  chapterState(target.id);
  count.textContent = (index + 1) + " / " + scenes.length;
  applyBuild();
  closeMenu();
  fitScene();
  requestAnimationFrame(fitScene);
  const hash = "#" + target.id;
  if (location.hash !== hash) history.replaceState(null, "", hash);
  if (userAction && target.id === "A-2") {
    demo.currentTime = 0;

  }
}
function chapterState(id) {
  const chapter = id.split("-")[0];
  chapters.forEach(link => link.setAttribute("aria-current", String(link.hash === "#" + chapter)));
}
function indexFromHash(hash) {
  const sceneHash = {"#F-2":"#F", "#H-2":"#H"}[hash] ?? hash;
  return scenes.findIndex(scene => "#" + scene.id === sceneHash);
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
previous.addEventListener("click", () => advance(-1));
next.addEventListener("click", () => advance(1));
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { closeMenu(); return; }
  if (e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  const forward = e.key === "Enter" || e.key === " " || e.code === "Space" || e.key === "ArrowRight";
  const back = e.key === "ArrowLeft";
  if (!forward && !back) return;
  if (e.target.closest("button,a,video,input,textarea,select,[contenteditable]")) return;
  e.preventDefault();
  advance(back || e.shiftKey ? -1 : 1);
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
