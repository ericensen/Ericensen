import { createScreenWakeLock } from "./screenWakeLock.mjs?v=2";

const ROUND_MS = 90_000;
const LETTER_WEIGHTS = {
  A: 9, B: 2, C: 3, D: 4, E: 12, F: 2, G: 3, H: 3, I: 9,
  J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6,
  S: 5, T: 6, U: 4, V: 1, W: 2, X: 1, Y: 2, Z: 1
};
const LETTER_POOL = Object.entries(LETTER_WEIGHTS)
  .map(([letter, weight]) => letter.repeat(weight)).join("");

export function generateBogleBoard(random = Math.random) {
  return Array.from({ length: 25 }, () => LETTER_POOL[Math.floor(random() * LETTER_POOL.length)]);
}

export function setupBogle(view) {
  const wakeLock = createScreenWakeLock(document, navigator, view.querySelector("#bogle-wake-status"));
  const board = view.querySelector("#bogle-board");
  const timer = view.querySelector("#bogle-time");
  const status = view.querySelector("#bogle-status");
  const progress = view.querySelector("#bogle-progress");
  const shake = view.querySelector("#bogle-shake");
  const close = view.querySelector("#bogle-close");
  const tiles = Array.from({ length: 25 }, () => {
    const tile = document.createElement("span");
    tile.className = "bogle-letter";
    board.append(tile);
    return tile;
  });

  let running = false;
  let expanded = false;
  let nativeFullscreen = false;
  let deadline = 0;
  let timerId = 0;
  let flashId = 0;
  let audioContext;
  let buzzer;

  function randomize() {
    generateBogleBoard().forEach((letter, index) => {
      tiles[index].textContent = letter;
    });
  }

  function enableAudio() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audioContext ||= new Audio();
      if (audioContext.state !== "running") audioContext.resume().catch(() => {});
    } catch {
      // The visual timer still works if audio is unavailable.
    }
  }

  function stopBuzzer() {
    if (buzzer) {
      buzzer.stop();
      buzzer = null;
    }
  }

  function buzz() {
    if (audioContext?.state !== "running") return;
    const start = audioContext.currentTime;
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    tone.type = "sawtooth";
    tone.frequency.value = 165;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.16, start + 0.02);
    volume.gain.setValueAtTime(0.16, start + 0.92);
    volume.gain.linearRampToValueAtTime(0, start + 1);
    tone.connect(volume).connect(audioContext.destination);
    buzzer = tone;
    tone.onended = () => {
      if (buzzer === tone) buzzer = null;
      tone.disconnect();
      volume.disconnect();
    };
    tone.start(start);
    tone.stop(start + 1);
  }

  function clearAlarm() {
    window.clearTimeout(flashId);
    view.classList.remove("bogle-alarm");
    stopBuzzer();
  }

  function renderTime(milliseconds) {
    const seconds = Math.ceil(milliseconds / 1000);
    timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    progress.style.width = `${milliseconds / ROUND_MS * 100}%`;
    view.classList.toggle("bogle-urgent", milliseconds <= 10_000);
  }

  function stopRound() {
    window.clearInterval(timerId);
    timerId = 0;
    running = false;
    wakeLock.stop();
  }

  function updateTimer() {
    if (!running) return;
    const left = Math.max(0, deadline - Date.now());
    renderTime(left);
    if (left === 0) {
      stopRound();
      status.textContent = "Time's up!";
      view.classList.add("bogle-alarm");
      buzz();
      flashId = window.setTimeout(() => view.classList.remove("bogle-alarm"), 1000);
    } else {
      void wakeLock.refresh();
    }
  }

  function startRound() {
    stopRound();
    clearAlarm();
    enableAudio();
    expanded = true;
    document.body.classList.add("bogle-playing");
    close.hidden = false;
    if (!document.fullscreenElement && view.requestFullscreen) {
      view.requestFullscreen({ navigationUI: "hide" }).then(() => {
        if (!expanded && document.fullscreenElement === view) {
          return document.exitFullscreen();
        }
      }).catch(() => {});
    }
    randomize();
    status.textContent = "Time left";
    deadline = Date.now() + ROUND_MS;
    running = true;
    void wakeLock.start();
    renderTime(ROUND_MS);
    timerId = window.setInterval(updateTimer, 100);
  }

  function leaveGame() {
    if (running) {
      updateTimer();
      if (running) {
        stopRound();
        status.textContent = "Round ended";
      }
    }
    expanded = false;
    clearAlarm();
    document.body.classList.remove("bogle-playing");
    close.hidden = true;
    if (document.fullscreenElement === view) document.exitFullscreen().catch(() => {});
  }

  shake.addEventListener("click", startRound);
  close.addEventListener("click", () => {
    leaveGame();
    shake.focus({ preventScroll: true });
  });
  document.addEventListener("fullscreenchange", () => {
    const wasFullscreen = nativeFullscreen;
    nativeFullscreen = document.fullscreenElement === view;
    if (wasFullscreen && !nativeFullscreen) leaveGame();
  });
  document.addEventListener("visibilitychange", updateTimer);
  randomize();
  renderTime(ROUND_MS);

  return {
    setRouteActive(active) {
      if (!active && expanded) leaveGame();
    }
  };
}
