export function createScreenWakeLock(page = globalThis.document, device = globalThis.navigator) {
  let active = false;
  let pending = false;
  let lock = null;

  function release() {
    const current = lock;
    lock = null;
    if (current && !current.released) current.release().catch(() => {});
  }

  async function acquire() {
    if (!active || pending || (lock && !lock.released) || page.visibilityState !== "visible" || !device?.wakeLock) {
      return;
    }
    pending = true;
    try {
      const requested = await device.wakeLock.request("screen");
      // A round can end or the page can become hidden before the request resolves.
      if (!active || page.visibilityState !== "visible") {
        requested.release().catch(() => {});
      } else {
        lock = requested;
      }
    } catch {
      // Wake locks may be unavailable in low-power mode or restricted browsers.
    } finally {
      pending = false;
    }
  }

  page.addEventListener("visibilitychange", () => {
    if (page.visibilityState === "visible") {
      void acquire();
    } else {
      release();
    }
  });

  return {
    start() {
      active = true;
      return acquire();
    },
    stop() {
      active = false;
      release();
    }
  };
}
