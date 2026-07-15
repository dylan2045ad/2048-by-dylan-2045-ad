import { Game2048 } from "./game-engine.js";

const BEST_SCORE_KEY = "dylan-2045-2048-best";
const SOUND_KEY = "dylan-2045-2048-sound";
const numberFormatter = new Intl.NumberFormat("en-US");

const elements = {
  board: document.querySelector("#game-board"),
  gridBackground: document.querySelector("#grid-background"),
  tileLayer: document.querySelector("#tile-layer"),
  score: document.querySelector("#score"),
  bestScore: document.querySelector("#best-score"),
  scoreAddition: document.querySelector("#score-addition"),
  status: document.querySelector("#game-status"),
  undoButton: document.querySelector("#undo-button"),
  newGameButton: document.querySelector("#new-game-button"),
  soundToggle: document.querySelector("#sound-toggle"),
  overlay: document.querySelector("#game-overlay"),
  overlayKicker: document.querySelector("#overlay-kicker"),
  overlayTitle: document.querySelector("#overlay-title"),
  overlayCopy: document.querySelector("#overlay-copy"),
  overlayRestartButton: document.querySelector("#overlay-restart-button"),
  continueButton: document.querySelector("#continue-button"),
};

function readStoredNumber(key, fallback = 0) {
  try {
    const value = Number.parseInt(localStorage.getItem(key) ?? "", 10);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function readStoredBoolean(key, fallback = true) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === "true";
  } catch {
    return fallback;
  }
}

function storeValue(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // The game remains fully playable when storage is unavailable.
  }
}

class NeonAudio {
  constructor(enabled) {
    this.enabled = enabled;
    this.context = null;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    storeValue(SOUND_KEY, enabled);
    if (enabled) this.sequence([330, 494], 0.055, 0.055);
  }

  ensureContext() {
    if (!this.enabled) return null;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!this.context) this.context = new AudioContext();
    if (this.context.state === "suspended") this.context.resume();
    return this.context;
  }

  tone(frequency, duration = 0.06, volume = 0.025, delay = 0) {
    const context = this.ensureContext();
    if (!context) return;

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + delay;
    const end = start + duration;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(70, frequency * 0.83), end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end + 0.01);
  }

  sequence(frequencies, duration = 0.065, spacing = 0.065) {
    frequencies.forEach((frequency, index) => this.tone(frequency, duration, 0.025, index * spacing));
  }

  move(merged) {
    if (merged) this.sequence([220, 440], 0.07, 0.035);
    else this.tone(180, 0.045, 0.018);
  }

  blocked() {
    this.tone(92, 0.07, 0.016);
  }

  win() {
    this.sequence([262, 330, 392, 523, 659], 0.16, 0.1);
  }

  gameOver() {
    this.sequence([220, 165, 110], 0.14, 0.1);
  }
}

const game = new Game2048();
let bestScore = readStoredNumber(BEST_SCORE_KEY);
const audio = new NeonAudio(readStoredBoolean(SOUND_KEY));
let pointerStart = null;
let previousOverlayState = "none";

function buildGridBackground() {
  const cells = Array.from({ length: game.size * game.size }, () => {
    const cell = document.createElement("div");
    cell.className = "grid-cell";
    return cell;
  });
  elements.gridBackground.replaceChildren(...cells);
}

function cellMatches(cell, row, column) {
  return Boolean(cell && cell.row === row && cell.column === column);
}

function isMergedCell(cells, row, column) {
  return cells.some((cell) => cellMatches(cell, row, column));
}

function makeTile(value, row, column, state) {
  const tile = document.createElement("div");
  tile.className = "tile";
  tile.dataset.value = String(value);
  tile.dataset.digits = String(String(value).length);
  tile.style.gridRow = String(row + 1);
  tile.style.gridColumn = String(column + 1);
  tile.textContent = numberFormatter.format(value);

  if (value > game.target) tile.classList.add("tile--super");
  if (cellMatches(state.spawnedCell, row, column)) tile.classList.add("tile--spawn");
  if (isMergedCell(state.mergedCells, row, column)) tile.classList.add("tile--merged");

  return tile;
}

function boardSummary(grid) {
  return grid
    .map((row) => row.map((value) => (value === 0 ? "empty" : value)).join(", "))
    .join("; ");
}

function showScoreGain(scoreGain) {
  if (!scoreGain) return;
  elements.scoreAddition.textContent = `+${numberFormatter.format(scoreGain)}`;
  elements.scoreAddition.classList.remove("is-active");
  requestAnimationFrame(() => elements.scoreAddition.classList.add("is-active"));
}

function setOverlay(state) {
  let overlayState = "none";

  if (state.won && !state.keepPlaying) overlayState = "won";
  else if (state.over) overlayState = "over";

  elements.overlay.hidden = overlayState === "none";

  if (overlayState === "won") {
    elements.overlayKicker.textContent = "CORE ONLINE";
    elements.overlayTitle.textContent = "2048 REACHED";
    elements.overlayCopy.textContent = "The neon core is stable. Keep building or start a fresh run.";
    elements.continueButton.hidden = false;
    elements.overlayRestartButton.textContent = "NEW RUN";
  }

  if (overlayState === "over") {
    elements.overlayKicker.textContent = "SYSTEM NOTICE";
    elements.overlayTitle.textContent = "GRID LOCKED";
    elements.overlayCopy.textContent = `No more moves remain. Final score: ${numberFormatter.format(state.score)}.`;
    elements.continueButton.hidden = true;
    elements.overlayRestartButton.textContent = "RUN IT BACK";
  }

  if (overlayState !== previousOverlayState && overlayState !== "none") {
    if (overlayState === "won") audio.win();
    else audio.gameOver();

    requestAnimationFrame(() => {
      const focusTarget = overlayState === "won" ? elements.continueButton : elements.overlayRestartButton;
      focusTarget.focus({ preventScroll: true });
    });
  }

  previousOverlayState = overlayState;
}

function render(state, { announce = false } = {}) {
  const tiles = [];

  state.grid.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => {
      if (value !== 0) tiles.push(makeTile(value, rowIndex, columnIndex, state));
    });
  });

  elements.tileLayer.replaceChildren(...tiles);
  elements.score.textContent = numberFormatter.format(state.score);
  elements.bestScore.textContent = numberFormatter.format(bestScore);
  elements.undoButton.disabled = !state.canUndo;
  elements.board.setAttribute(
    "aria-label",
    `2048 game board. Score ${state.score}. Rows: ${boardSummary(state.grid)}. Use arrow keys or W A S D to move.`,
  );
  elements.soundToggle.textContent = audio.enabled ? "SOUND ON" : "SOUND OFF";
  elements.soundToggle.setAttribute("aria-pressed", String(audio.enabled));
  setOverlay(state);

  if (announce) {
    if (state.won && !state.keepPlaying) elements.status.textContent = `2048 reached. Score ${state.score}.`;
    else if (state.over) elements.status.textContent = `Game over. Final score ${state.score}.`;
    else if (state.lastScoreGain) {
      elements.status.textContent = `Tiles merged for ${state.lastScoreGain} points. Score ${state.score}.`;
    } else {
      elements.status.textContent = `Move complete. Score ${state.score}.`;
    }
  }
}

function performMove(direction) {
  if (!elements.overlay.hidden) return;

  const state = game.move(direction);

  if (!state.moved) {
    audio.blocked();
    render(state, { announce: state.over });
    return;
  }

  if (state.score > bestScore) {
    bestScore = state.score;
    storeValue(BEST_SCORE_KEY, bestScore);
  }

  audio.move(state.lastScoreGain > 0);
  showScoreGain(state.lastScoreGain);
  render(state, { announce: true });
}

function startNewGame() {
  previousOverlayState = "none";
  const state = game.start();
  render(state);
  elements.status.textContent = "New neon grid initialized.";
  elements.board.focus({ preventScroll: true });
  audio.sequence([196, 294, 392], 0.065, 0.055);
}

function undoMove() {
  if (!game.undo()) return;
  render(game.snapshot());
  elements.status.textContent = "Last move reversed.";
  elements.board.focus({ preventScroll: true });
  audio.sequence([330, 220], 0.055, 0.045);
}

const keyDirections = new Map([
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["w", "up"],
  ["W", "up"],
  ["s", "down"],
  ["S", "down"],
  ["a", "left"],
  ["A", "left"],
  ["d", "right"],
  ["D", "right"],
]);

window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = keyDirections.get(event.key);
  if (!direction) return;
  event.preventDefault();
  performMove(direction);
});

elements.board.addEventListener("pointerdown", (event) => {
  if (!elements.overlay.hidden) return;
  pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  elements.board.setPointerCapture(event.pointerId);
});

elements.board.addEventListener("pointerup", (event) => {
  if (!pointerStart || pointerStart.id !== event.pointerId) return;

  const deltaX = event.clientX - pointerStart.x;
  const deltaY = event.clientY - pointerStart.y;
  const threshold = Math.max(28, elements.board.clientWidth * 0.055);
  pointerStart = null;

  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < threshold) return;

  const direction = Math.abs(deltaX) > Math.abs(deltaY)
    ? deltaX > 0 ? "right" : "left"
    : deltaY > 0 ? "down" : "up";

  performMove(direction);
});

elements.board.addEventListener("pointercancel", () => {
  pointerStart = null;
});

document.querySelectorAll("[data-direction]").forEach((button) => {
  button.addEventListener("click", () => performMove(button.dataset.direction));
});

elements.newGameButton.addEventListener("click", startNewGame);
elements.overlayRestartButton.addEventListener("click", startNewGame);
elements.undoButton.addEventListener("click", undoMove);

elements.continueButton.addEventListener("click", () => {
  game.continueAfterWin();
  previousOverlayState = "none";
  render(game.snapshot());
  elements.board.focus({ preventScroll: true });
  elements.status.textContent = "Endless mode activated.";
});

elements.soundToggle.addEventListener("click", () => {
  audio.setEnabled(!audio.enabled);
  render(game.snapshot());
  elements.status.textContent = `Sound ${audio.enabled ? "enabled" : "disabled"}.`;
});

elements.scoreAddition.addEventListener("animationend", () => {
  elements.scoreAddition.classList.remove("is-active");
});

buildGridBackground();
bestScore = Math.max(bestScore, game.score);
render(game.snapshot());
