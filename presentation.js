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
const galleryDialog = $(".gallery-dialog");
const galleryImage = galleryDialog.querySelector("img");
const galleryTitle = $("#gallery-dialog-title");
const sceneCue = new Audio("assets/playjam-scene-rim.wav");
sceneCue.preload = "auto";
const pick = id => (window.JAM_ICONS || []).find(item => item.id === id);
let current = 0;
let leaving = null;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const mobileReading = matchMedia("(max-width: 620px)");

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
const staffNotes = ["0-4","1-4","2-3","3-3","4-4","5-2"];
staff("#opening-staff", staffNotes);
staff("#closing-staff", staffNotes);

all("[data-icon]").forEach(node => {
  const icon = pick(node.dataset.icon);
  if (!icon) return;
  node.setAttribute("aria-hidden", "true");
  node.append(iconImage(icon));
});

function fitScene() {
  const scene = scenes[current];
  const body = scene.querySelector(".scene-body");
  const findings = body.querySelector(".findings-content");
  findings?.style.removeProperty("zoom");
  if (mobileReading.matches) {
    body.style.setProperty("--fit", "1");
    return;
  }
  const style = getComputedStyle(scene);
  const room = deck.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  if (findings) {
    if (body.offsetHeight > room && CSS.supports("zoom", "1")) {
      // Fit the content within the available height without narrowing the slide.
      let lower = 0;
      let upper = 1;
      for (let pass = 0; pass < 6; pass++) {
        const zoom = (lower + upper) / 2;
        findings.style.zoom = String(zoom);
        if (body.offsetHeight <= room) lower = zoom;
        else upper = zoom;
      }
      findings.style.zoom = String(lower || 1);
    }
  }
  const fit = Math.min(1, room / Math.max(1, body.offsetHeight));
  body.style.setProperty("--fit", String(fit));
}
function finishExit() {
  if (!leaving) return;
  const {scene, animation} = leaving;
  leaving = null;
  animation.cancel();
  scene.hidden = true;
  scene.inert = false;
  scene.removeAttribute("aria-hidden");
  scene.classList.remove("is-leaving");
}
function animateTurn(old, target, direction, byChapter) {
  const entrance = byChapter ? `${direction * 18}px 0` : `0 ${direction * 14}px`;
  const exit = byChapter ? `${direction * -16}px 0` : `0 ${direction * -9}px`;
  old.classList.add("is-leaving");
  old.setAttribute("aria-hidden", "true");
  old.inert = true;
  const animation = old.animate(
    [{opacity: 1, translate: "0 0"}, {opacity: 0, translate: exit}],
    {duration: 150, easing: "ease-in"}
  );
  leaving = {scene: old, animation};
  animation.onfinish = () => {
    if (leaving?.animation === animation) finishExit();
  };
  target.animate(
    [{opacity: .35, translate: entrance}, {opacity: 1, translate: "0 0"}],
    {duration: 240, easing: "ease-out"}
  );
}
function advance(direction) {
  show(current + direction, true);
}
function show(index, userAction = false, byChapter = false) {
  if (index < 0 || index >= scenes.length) return;
  finishExit();
  const old = scenes[current];
  const target = scenes[index];
  const direction = Math.sign(index - current);
  const shouldAnimate = direction && userAction && !reduceMotion.matches && typeof old.animate === "function";
  if (direction) {
    old.getAnimations().forEach(animation => animation.cancel());
    old.querySelectorAll("video").forEach(video => video.pause());
    if (userAction) {
      sceneCue.currentTime = 0;
      sceneCue.play().catch(() => {});
    }
  }
  current = index;
  scenes.forEach((scene, i) => { scene.hidden = i !== index && !(shouldAnimate && scene === old); });
  if (direction && mobileReading.matches) target.scrollTop = 0;
  if (shouldAnimate) animateTurn(old, target, direction, byChapter);
  chapterState(target.id);
  count.textContent = (index + 1) + " / " + scenes.length;
  previous.setAttribute("aria-disabled", String(index === 0));
  next.setAttribute("aria-disabled", String(index === scenes.length - 1));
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
  const sceneHash = {"#C":"#B", "#D-2":"#D", "#D-3":"#D", "#G-2":"#F", "#H-2":"#H"}[hash] ?? hash;
  return scenes.findIndex(scene => "#" + scene.id === sceneHash);
}
document.addEventListener("click", e => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  const index = indexFromHash(link.hash);
  if (index < 0) return;
  e.preventDefault();
  show(index, true, true);
  link.blur();
});
all(".gallery-zoom").forEach(button => {
  button.addEventListener("click", () => {
    const thumbnail = button.querySelector("img");
    galleryImage.src = thumbnail.currentSrc || thumbnail.src;
    galleryImage.alt = thumbnail.alt;
    galleryTitle.textContent = thumbnail.alt;
    galleryDialog.showModal();
  });
});
galleryDialog.querySelector("button").addEventListener("click", () => galleryDialog.close());
galleryDialog.addEventListener("click", e => {
  if (e.target !== galleryDialog) return;
  const {left, top, right, bottom} = galleryDialog.getBoundingClientRect();
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) galleryDialog.close();
});
previous.addEventListener("click", () => advance(-1));
next.addEventListener("click", () => advance(1));
document.addEventListener("keydown", e => {
  if (galleryDialog.open || e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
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
