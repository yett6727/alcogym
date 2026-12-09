// Cat patrol: a cat strolls the bottom of the page from side to side and
// sometimes a mouse appears — then the cat catches it.
const CAT_ID = "alcogym-cat";
const CAT_MOUSE_ID = "alcogym-cat-mouse";
const CAT_STYLE_ID = "alcogym-cat-style";
const CAT_SPAWN_MIN_MS = 7000;
const CAT_SPAWN_SPREAD_MS = 9000;
const CAT_CATCH_TOLERANCE = 0.5;
const CAT_SPEED_PX = 3;
const CAT_PAUSE_MS = 2500;
const CAT_PATROL_RIGHT_FRACTION = 0.3;
const CAT_HEART_EMOJIS = [
  "❤️", "🧡", "💛", "💚", "💙", "💜",
  "🖤", "🤍", "🤎", "💖", "💗", "💓",
  "💞", "💕", "💘", "💝",
];

/* Cat patrol: bottom-of-screen cat + wandering mouse + catch logic. */
let catEnabled = false;
let cat = null;
let catMouse = null;
let catFrame = 0;
let catX = 0;
let catTargetX = 0;
let catDirection = 1;
let catMovingToMouse = false;
let catMouseX = 0;
let catSpawnTimer = 0;
let catPaused = false;
let catPauseTimer = 0;
let catPatrolSpeed = CAT_SPEED_PX;
let intervalMinorSpeed = -1;

/* ---------------------------------------------------------------- */
/* Cat patrol: bottom-of-screen cat that walks side to side           */
/* ---------------------------------------------------------------- */

function injectCatStyle() {
  if (document.getElementById(CAT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = CAT_STYLE_ID;
  style.textContent = `
    .alcogym-cat,
    .alcogym-cat-mouse {
      position: fixed;
      left: 0;
      bottom: 8px;
      line-height: 1;
      pointer-events: none;
      user-select: none;
      z-index: 2147483000;
    }
    .alcogym-cat {
      font-size: 30px;
      will-change: transform;
      pointer-events: auto;
      cursor: pointer;
    }
    .alcogym-cat-mouse {
      font-size: 24px;
      opacity: 0;
      transition: opacity 0.25s ease;
    }
    .alcogym-cat-heart {
      position: fixed;
      left: 0;
      top: 0;
      line-height: 1;
      pointer-events: none;
      user-select: none;
      z-index: 2147483001;
      will-change: transform, opacity;
    }
  `;
  (document.head || document.documentElement).append(style);
}

function catPatrolMaxX() {
  if (!cat) return 0;
  const width = cat.getBoundingClientRect().width || 30;
  const boundary = Math.max(0, window.innerWidth * CAT_PATROL_RIGHT_FRACTION);
  return Math.max(0, boundary - width - 8);
}

function catPatrolSpeedForLeg() {
  // Random per-leg speed so the patrol feels playful instead of robotic.
  catPatrolSpeed = 1 + Math.random();
  // console.log(catPatrolSpeed);
  return catPatrolSpeed;
}

function minorChangeCatSpeed() {
  catPatrolSpeed += 0.2 * [1, -1][Number(Math.random() > 0.5)];
  catPatrolSpeed = Math.min(Math.max(catPatrolSpeed, 0.5), 1.5);
  // console.log(catPatrolSpeed);
}

function startCatPatrol() {
  if (catEnabled) return;
  if (!document.body) {
    // Still at document_start: wait for the body before marking the patrol as
    // started, otherwise the guard above aborts the deferred retry.
    document.addEventListener("DOMContentLoaded", startCatPatrol, { once: true });
    return;
  }
  catEnabled = true;
  injectCatStyle();
  cat = document.getElementById(CAT_ID);
  if (!cat) {
    cat = document.createElement("div");
    cat.id = CAT_ID;
    cat.className = "alcogym-cat";
    cat.textContent = "🐈";
    cat.setAttribute("aria-hidden", "true");
    document.body.append(cat);
  }
  if (cat.dataset.alcogymHearts !== "1") {
    cat.dataset.alcogymHearts = "1";
    cat.addEventListener("click", catHandleClick);
  }
  catX = 0;
  catDirection = Math.random() < 0.5 ? -1 : 1;
  catMovingToMouse = false;
  catMouseX = 0;
  catPatrolSpeed = catPatrolSpeedForLeg();
  intervalMinorSpeed = setInterval(minorChangeCatSpeed, 1000);
  catTargetX = catDirection === 1 ? catPatrolMaxX() : 0;
  cat.style.transform = catDirection === 1 ? `translateX(${catX}px) scaleX(-1)` : `translateX(${catX}px)`;
  catFrame = requestAnimationFrame(catTick);
  scheduleCatMouse();
}

function stopCatPatrol() {
  catEnabled = false;
  if (catFrame) cancelAnimationFrame(catFrame);
  catFrame = 0;
  if (catSpawnTimer) clearTimeout(catSpawnTimer);
  catSpawnTimer = 0;
  if (catPauseTimer) clearTimeout(catPauseTimer);
  catPauseTimer = 0;
  catPaused = false;
  cat?.remove();
  cat = null;
  catMouse?.remove();
  for (const heart of document.querySelectorAll(".alcogym-cat-heart")) {
    heart.remove();
  }
  if (intervalMinorSpeed !== -1) {
    clearInterval(intervalMinorSpeed);
    intervalMinorSpeed = -1;
  }
  catMouse = null;
}

function catHandleClick(event) {
  spawnCatHearts(event.clientX, event.clientY);
}

function spawnCatHearts(x, y) {
  if (!document.body) return;
  const count = 3 + Math.floor(Math.random() * 2);
  for (let i = 0; i < count; i++) {
    const heart = document.createElement("span");
    heart.className = "alcogym-cat-heart";
    heart.textContent =
      CAT_HEART_EMOJIS[Math.floor(Math.random() * CAT_HEART_EMOJIS.length)];
    heart.setAttribute("aria-hidden", "true");
    heart.style.left = `${x + (Math.random() - 0.5) * 26}px`;
    heart.style.top = `${y + (Math.random() - 0.5) * 12}px`;
    heart.style.fontSize = `${18 + Math.round(Math.random() * 12)}px`;
    document.body.append(heart);

    const driftX = (Math.random() - 0.5) * 90;
    const driftY = -60 - Math.random() * 70;
    const rotate = (Math.random() - 0.5) * 70;
    const keyframes = [
      { transform: "translate(-50%, -50%) scale(0.5)", opacity: 1 },
      {
        transform: `translate(calc(-50% + ${driftX}px), calc(-50% + ${driftY}px)) scale(1.2) rotate(${rotate}deg)`,
        opacity: 0,
      },
    ];
    const options = {
      duration: 700 + Math.random() * 500,
      easing: "cubic-bezier(.2,.7,.3,1)",
    };
    if (typeof heart.animate === "function") {
      const animation = heart.animate(keyframes, options);
      animation.onfinish = () => heart.remove();
      animation.oncancel = () => heart.remove();
    } else {
      setTimeout(() => heart.remove(), options.duration);
    }
  }
}

function catTick() {
  if (!cat || !catEnabled) {
    catFrame = 0;
    return;
  }
  if (catPaused) {
    catFrame = requestAnimationFrame(catTick);
    return;
  }
  const target = catMovingToMouse ? catMouseX : catTargetX;
  const diff = target - catX;
  const step =
    Math.abs(diff) < CAT_CATCH_TOLERANCE
      ? diff
      : Math.sign(diff) * Math.min(Math.abs(diff), catMovingToMouse ? CAT_SPEED_PX : catPatrolSpeed);
  catX += step;
  cat.style.transform = step > 0 ? `translateX(${catX}px) scaleX(-1)` : `translateX(${catX}px)`;
  if (Math.abs(target - catX) < CAT_CATCH_TOLERANCE) {
    if (catMovingToMouse) {
      catchCatMouse();
      // Restart the patrol loop so the cat keeps strolling afterwards.
      catFrame = requestAnimationFrame(catTick);
      return;
    }
    catDirection *= -1;
    catPatrolSpeed = catPatrolSpeedForLeg();
    catTargetX = catDirection === 1 ? catPatrolMaxX() : 0;
  }
  catFrame = requestAnimationFrame(catTick);
}

function catchCatMouse() {
  catMovingToMouse = false;
  if (catMouse) {
    catMouse.remove();
    catMouse = null;
  }
  if (cat) cat.textContent = "😼";
  catDirection = Math.random() < 0.5 ? -1 : 1;
  catPatrolSpeed = catPatrolSpeedForLeg();
  catTargetX = catDirection === 1 ? catPatrolMaxX() : 0;
  catPaused = true;
  if (catPauseTimer) clearTimeout(catPauseTimer);
  catPauseTimer = setTimeout(() => {
    // The animation loop keeps running while paused, so just clear the flag.
    // Scheduling another frame here used to add a second concurrent loop on
    // every catch, making the cat accelerate without any speed change.
    catPaused = false;
    if (cat && catEnabled) cat.textContent = "🐈";
  }, CAT_PAUSE_MS);
}

function scheduleCatMouse() {
  if (catSpawnTimer) clearTimeout(catSpawnTimer);
  catSpawnTimer = setTimeout(() => {
    catSpawnTimer = 0;
    if (!catEnabled) return;
    spawnCatMouse();
    scheduleCatMouse();
  }, CAT_SPAWN_MIN_MS + Math.random() * CAT_SPAWN_SPREAD_MS);
}

function spawnCatMouse() {
  if (!cat) return;
  const boundary = window.innerWidth * CAT_PATROL_RIGHT_FRACTION;
  const minX = Math.min(40, Math.max(0, boundary - 40));
  const maxX = Math.max(boundary - 40, minX + 40);
  catMouseX = minX + Math.random() * Math.max(0, maxX - minX);
  if (!catMouse) {
    catMouse = document.createElement("div");
    catMouse.id = CAT_MOUSE_ID;
    catMouse.className = "alcogym-cat-mouse";
    catMouse.textContent = "🐭";
    catMouse.setAttribute("aria-hidden", "true");
    document.body.append(catMouse);
  }
  catMouse.style.transform = `translateX(${catMouseX}px)`;
  catMouse.style.opacity = "1";
  catMovingToMouse = true;
  catTargetX = catMouseX;
}

window.alcogymCatPatrol = { start: startCatPatrol, stop: stopCatPatrol };

