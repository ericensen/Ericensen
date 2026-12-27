import assert from "node:assert/strict";
import { generateBogleBoard, setupBogle } from "../lib/bogle.mjs";

assert.equal(generateBogleBoard().length, 25);
assert.ok(generateBogleBoard().every((letter) => /^[A-Z]$/.test(letter)));
assert.deepEqual(generateBogleBoard(() => 0), Array(25).fill("A"));
assert.deepEqual(generateBogleBoard(() => 0.999), Array(25).fill("Z"));

function element() {
  const classes = new Set();
  return {
    children: [], style: {}, dataset: {}, hidden: true,
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle(name, enabled) { enabled ? classes.add(name) : classes.delete(name); }
    },
    append(child) { this.children.push(child); },
    addEventListener(event, handler) { this[event] = handler; },
    focus() {}
  };
}

const controls = new Map();
const view = element();
view.querySelector = (selector) => {
  if (!controls.has(selector)) controls.set(selector, element());
  return controls.get(selector);
};
const control = (id) => controls.get(id);
const originalNow = Date.now;
const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
let now = 1000;
let tick;
let clearFlash;
let buzzerEnd;
let buzzCount = 0;
let fullscreenRequests = 0;

try {
  Date.now = () => now;
  globalThis.document = {
    body: element(),
    createElement: element,
    addEventListener() {}
  };
  globalThis.window = {
    setInterval(handler) { tick = handler; return 1; },
    clearInterval() { tick = null; },
    setTimeout(handler) { clearFlash = handler; return 2; },
    clearTimeout() { clearFlash = null; },
    AudioContext: class {
      state = "running";
      currentTime = 10;
      createGain() {
        return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} };
      }
      createOscillator() {
        return {
          frequency: {}, connect(node) { return node; },
          start() { buzzCount += 1; },
          stop(time) { buzzerEnd = time; }
        };
      }
    }
  };
  view.requestFullscreen = async () => { fullscreenRequests += 1; };
  const game = setupBogle(view);
  assert.equal(control("#bogle-board").children.length, 25);
  assert.equal(control("#bogle-time").textContent, "1:30");

  control("#bogle-shake").click();
  assert.equal(fullscreenRequests, 1);
  assert.equal(document.body.classList.contains("bogle-playing"), true);
  now += 45_000;
  tick();
  assert.equal(control("#bogle-time").textContent, "0:45");
  control("#bogle-shake").click();
  assert.equal(control("#bogle-time").textContent, "1:30");
  now += 89_999;
  tick();
  assert.equal(buzzCount, 0);
  now += 1;
  tick();
  assert.equal(control("#bogle-time").textContent, "0:00");
  assert.equal(control("#bogle-status").textContent, "Time's up!");
  assert.equal(buzzCount, 1);
  assert.equal(buzzerEnd, 11);
  assert.equal(view.classList.contains("bogle-alarm"), true);
  assert.equal(tick, null);
  clearFlash();
  assert.equal(view.classList.contains("bogle-alarm"), false);
  control("#bogle-shake").click();
  game.setRouteActive(false);
  assert.equal(tick, null);
  assert.equal(document.body.classList.contains("bogle-playing"), false);
} finally {
  Date.now = originalNow;
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
}

console.log("Bogle round tests passed.");
