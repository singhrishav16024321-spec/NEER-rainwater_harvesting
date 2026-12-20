const hero = document.querySelector(".hero");
const toggle = hero.querySelector(".motion-toggle");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let paused = false;

function updateMotion() {
  hero.dataset.motion = reducedMotion.matches ? "off" : paused ? "paused" : "playing";
  toggle.hidden = reducedMotion.matches;
  toggle.textContent = paused ? "Play motion" : "Pause motion";
  if (paused || reducedMotion.matches) {
    // Show the complete heading immediately if motion is interrupted.
    delete hero.dataset.intro;
  }
}

if (!reducedMotion.matches) hero.dataset.intro = "true";
updateMotion();

toggle.addEventListener("click", () => {
  paused = !paused;
  updateMotion();
});
reducedMotion.addEventListener("change", updateMotion);
