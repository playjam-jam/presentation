(() => {
"use strict";
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const scenes = all(".scene");
const chapters = all("#chapters a");
const deck = $("#deck");
const previous = $("#previous-step");
const next = $("#next-step");
const count = $("#hud-step");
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

all("[data-icon]").forEach(node => {
  const icon = pick(node.dataset.icon);
  if (!icon) return;
  node.setAttribute("aria-hidden", "true");
  node.append(iconImage(icon));
});

function fitScene() {
  const scene = scenes[current];
  const body = scene.querySelector(".scene-body");
  const style = getComputedStyle(scene);
  const room = deck.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const fit = Math.min(1, room / Math.max(1, body.offsetHeight));
  body.style.setProperty("--fit", String(fit));
}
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
  fitScene();
  requestAnimationFrame(fitScene);
  const hash = "#" + target.id;
  if (location.hash !== hash) history.replaceState(null, "", hash);

}
function chapterState(id) {
  const chapter = ["A-2","C-2","C-3"].includes(id) ? (id === "A-2" ? "#A-2" : "#C-2") : "#" + id.split("-")[0];
  chapters.forEach(link => link.setAttribute("aria-current", String(link.hash === chapter)));
}
function indexFromHash(hash) {
  const sceneHash = {"#C":"#B", "#D-2":"#D", "#D-3":"#D", "#E-3":"#E-2", "#F-2":"#F", "#H-2":"#H"}[hash] ?? hash;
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
