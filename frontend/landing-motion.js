const hero = document.querySelector(".hero");
const toggle = hero.querySelector(".motion-toggle");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let paused = false;
let frame = 0;
let scrollRange = 1;

function renderProgress() {
  frame = 0;
  if (paused || reducedMotion.matches) return;

  const progress = Math.min(1, Math.max(0, window.scrollY / scrollRange));
  hero.style.setProperty("--hero-progress", progress.toFixed(4));
}

function requestProgress() {
  if (!frame && !paused && !reducedMotion.matches) {
    frame = requestAnimationFrame(renderProgress);
  }
}

function measureHero() {
  scrollRange = Math.max(1, hero.offsetHeight * 0.75);
  requestProgress();
}

function updateMotion() {
  toggle.hidden = reducedMotion.matches;
  toggle.textContent = paused ? "Play motion" : "Pause motion";
  if (reducedMotion.matches) {
    hero.style.removeProperty("--hero-progress");
  } else {
    requestProgress();
  }
}

measureHero();
updateMotion();

window.addEventListener("scroll", requestProgress, { passive: true });
window.addEventListener("pageshow", measureHero);
new ResizeObserver(measureHero).observe(hero);
toggle.addEventListener("click", () => {
  paused = !paused;
  updateMotion();
});
reducedMotion.addEventListener("change", updateMotion);
