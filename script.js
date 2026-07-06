const WORD_BANK = [
  "cat", "dog", "sun", "run", "sky", "red", "sea", "ice", "fox", "owl",
  "code", "game", "star", "moon", "wind", "fire", "leaf", "rock", "wave", "bird",
  "cloud", "spark", "storm", "flame", "ghost", "magic", "swift", "shine", "grove", "quest",
  "dragon", "wizard", "planet", "castle", "shadow", "portal", "engine", "signal", "cipher", "rocket",
  "keyboard", "computer", "asteroid", "labyrinth", "electric", "phantom", "voltage", "guardian",
  "algorithm", "supernova", "avalanche", "telescope", "chameleon", "hurricane"
];

const gameArea = document.getElementById("game-area");
const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const livesEl = document.getElementById("lives");
const typedTextEl = document.getElementById("typed-text");
const startScreen = document.getElementById("start-screen");
const gameoverScreen = document.getElementById("gameover-screen");
const finalScoreEl = document.getElementById("final-score");
const finalLevelEl = document.getElementById("final-level");
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");

let audioCtx = null;
function beep(freq, duration, type = "sine", volume = 0.15) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) { /* audio not available */ }
}

let state = {
  running: false,
  score: 0,
  level: 1,
  lives: 3,
  typed: "",
  words: [],
  spawnTimer: 0,
  spawnInterval: 1800,
  elapsed: 0,
  lastTime: 0,
};

function resetState() {
  state = {
    running: true,
    score: 0,
    level: 1,
    lives: 3,
    typed: "",
    words: [],
    spawnTimer: 0,
    spawnInterval: 1800,
    elapsed: 0,
    lastTime: performance.now(),
  };
  gameArea.innerHTML = "";
  updateHud();
  updateTypedDisplay();
}

function updateHud() {
  scoreEl.textContent = state.score;
  levelEl.textContent = state.level;
  livesEl.textContent = "❤".repeat(Math.max(state.lives, 0)) + "🖤".repeat(Math.max(3 - state.lives, 0));
}

function updateTypedDisplay() {
  typedTextEl.textContent = state.typed;
}

function randomWord() {
  const idx = Math.floor(Math.random() * WORD_BANK.length);
  return WORD_BANK[idx];
}

function spawnWord() {
  const text = randomWord();
  const el = document.createElement("div");
  el.className = "word";
  el.innerHTML = renderWordHtml(text, "");
  const areaWidth = gameArea.clientWidth;
  const estWidth = 20 + text.length * 16;
  const x = Math.random() * Math.max(areaWidth - estWidth - 20, 20) + 10;
  el.style.left = x + "px";
  el.style.top = "-40px";
  gameArea.appendChild(el);

  const baseSpeed = 40 + state.level * 8;
  const speed = baseSpeed + Math.random() * 20;

  state.words.push({
    text,
    el,
    top: -40,
    speed,
  });
}

function renderWordHtml(text, typedPrefix) {
  if (typedPrefix && text.toLowerCase().startsWith(typedPrefix.toLowerCase())) {
    const matched = text.slice(0, typedPrefix.length);
    const rest = text.slice(typedPrefix.length);
    return `<span class="matched">${matched}</span>${rest}`;
  }
  return text;
}

function refreshWordDisplays() {
  for (const w of state.words) {
    const isArmed = state.typed.length > 0 && w.text.toLowerCase().startsWith(state.typed.toLowerCase());
    w.el.classList.toggle("armed", isArmed);
    w.el.innerHTML = renderWordHtml(w.text, isArmed ? state.typed : "");
  }
}

function destroyWord(word, hit) {
  state.words = state.words.filter((w) => w !== word);
  if (hit) {
    word.el.classList.add("exploding");
    setTimeout(() => word.el.remove(), 250);
  } else {
    word.el.remove();
  }
}

function onImpact() {
  state.lives -= 1;
  updateHud();
  gameArea.classList.remove("shake");
  void gameArea.offsetWidth;
  gameArea.classList.add("shake");
  beep(110, 0.3, "sawtooth", 0.2);
  if (state.lives <= 0) {
    endGame();
  }
}

function endGame() {
  state.running = false;
  finalScoreEl.textContent = state.score;
  finalLevelEl.textContent = state.level;
  gameoverScreen.classList.remove("hidden");
}

function handleKeydown(e) {
  if (!state.running) return;

  if (e.key === "Backspace") {
    state.typed = state.typed.slice(0, -1);
    refreshWordDisplays();
    updateTypedDisplay();
    return;
  }

  if (e.key.length !== 1 || !/[a-zA-Z]/.test(e.key)) return;

  const candidate = state.typed + e.key.toLowerCase();
  const candidates = state.words.filter((w) => w.text.toLowerCase().startsWith(candidate));

  if (candidates.length === 0) {
    return;
  }

  state.typed = candidate;
  updateTypedDisplay();

  const exactMatch = candidates.find((w) => w.text.toLowerCase() === candidate);
  if (exactMatch) {
    state.score += exactMatch.text.length * 10;
    state.level = 1 + Math.floor(state.score / 300);
    destroyWord(exactMatch, true);
    beep(660, 0.12, "square", 0.15);
    state.typed = "";
    updateTypedDisplay();
    updateHud();
  }

  refreshWordDisplays();
}

function tick(now) {
  if (!state.running) return;
  const dt = Math.min((now - state.lastTime) / 1000, 0.1);
  state.lastTime = now;
  state.elapsed += dt;

  state.spawnTimer += dt * 1000;
  const targetInterval = Math.max(1800 - state.level * 90, 550);
  if (state.spawnTimer >= targetInterval) {
    state.spawnTimer = 0;
    spawnWord();
  }

  const areaHeight = gameArea.clientHeight;
  for (const w of [...state.words]) {
    w.top += w.speed * dt;
    w.el.style.top = w.top + "px";
    if (w.top > areaHeight) {
      destroyWord(w, false);
      onImpact();
    }
  }

  requestAnimationFrame(tick);
}

function startGame() {
  startScreen.classList.add("hidden");
  gameoverScreen.classList.add("hidden");
  resetState();
  requestAnimationFrame(tick);
}

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    if (!startScreen.classList.contains("hidden")) {
      startGame();
      return;
    }
    if (!gameoverScreen.classList.contains("hidden")) {
      startGame();
      return;
    }
  }
  handleKeydown(e);
});
