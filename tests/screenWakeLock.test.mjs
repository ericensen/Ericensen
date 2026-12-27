import assert from "node:assert/strict";
import { createScreenWakeLock } from "../lib/screenWakeLock.mjs";

const page = {
  visibilityState: "visible",
  addEventListener(event, handler) { this[event] = handler; }
};
const requests = [];
const device = {
  wakeLock: {
    request(type) {
      assert.equal(type, "screen");
      return new Promise((resolve) => requests.push(resolve));
    }
  }
};
function sentinel() {
  return {
    released: false,
    addEventListener(event, handler) { this[event + "Handler"] = handler; },
    async release() {
      this.released = true;
      this.releaseHandler?.();
    }
  };
}
const keepAwake = createScreenWakeLock(page, device);
const first = sentinel();
const starting = keepAwake.start();
await keepAwake.start();
assert.equal(requests.length, 1);
requests.shift()(first);
await starting;
assert.equal(first.released, false);

page.visibilityState = "hidden";
page.visibilitychange();
assert.equal(first.released, true);
assert.equal(requests.length, 0);

page.visibilityState = "visible";
page.visibilitychange();
assert.equal(requests.length, 1);
const second = sentinel();
requests.shift()(second);
await Promise.resolve();
assert.equal(second.released, false);
keepAwake.stop();
assert.equal(second.released, true);
page.visibilitychange();
assert.equal(requests.length, 0);

// Ending a round while the browser is still granting the request must release it.
const third = sentinel();
const startingAgain = keepAwake.start();
keepAwake.stop();
requests.shift()(third);
await startingAgain;
assert.equal(third.released, true);

// An unsupported or denied API must never prevent gameplay.
await createScreenWakeLock(page, {}).start();
await createScreenWakeLock(page, {
  wakeLock: { request: async () => { throw new Error("Denied"); } }
}).start();

// A revoked or rejected lock is retried even if visibility never changes.
const indicator = { dataset: {} };
const originalNow = Date.now;
let now = 1000;
try {
  Date.now = () => now;
  const granted = sentinel();
  const replacement = sentinel();
  let attempts = 0;
  const retrying = createScreenWakeLock(page, {
    wakeLock: {
      async request() {
        attempts += 1;
        if (attempts === 1) throw new Error("Temporary denial");
        return attempts === 2 ? granted : replacement;
      }
    }
  }, indicator);
  await retrying.start();
  assert.equal(indicator.dataset.state, "blocked");
  await retrying.refresh();
  assert.equal(attempts, 1);
  now += 3000;
  await retrying.refresh();
  assert.equal(indicator.dataset.state, "awake");
  await granted.release();
  assert.equal(indicator.dataset.state, "blocked");
  now += 3000;
  await retrying.refresh();
  assert.equal(indicator.dataset.state, "awake");
  assert.equal(attempts, 3);
  retrying.stop();
  assert.equal(replacement.released, true);
  assert.equal(indicator.hidden, true);
  now += 3000;
  await retrying.refresh();
  assert.equal(attempts, 3);
} finally {
  Date.now = originalNow;
}

console.log("Screen wake lock tests passed.");
