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
    async release() { this.released = true; }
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

console.log("Screen wake lock tests passed.");
