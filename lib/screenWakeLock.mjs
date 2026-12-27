export function createScreenWakeLock(page = globalThis.document, device = globalThis.navigator, indicator = null) {
  const retryDelay = 3000;
  let active = false;
  let pending = false;
  let lock = null;
  let retryAt = 0;

  function showStatus(status, detail = "") {
    if (!indicator) return;
    const labels = {
      idle: "",
      requesting: "Keeping screen awake...",
      awake: "Screen awake",
      blocked: "Screen may sleep",
      unsupported: "Wake lock unavailable"
    };
    if (indicator.dataset.state === status && !detail) return;
    indicator.hidden = status === "idle";
    indicator.textContent = labels[status];
    indicator.dataset.state = status;
    indicator.title = detail || labels[status];
  }

  function release() {
    const current = lock;
    lock = null;
    if (current && !current.released) current.release().catch(() => {});
  }

  async function acquire() {
    if (!active || pending || (lock && !lock.released) || page.visibilityState !== "visible") {
      return;
    }
    if (!device?.wakeLock) {
      showStatus("unsupported", "Open the HTTPS game link in a browser that supports screen wake lock.");
      return;
    }
    if (Date.now() < retryAt) return;
    pending = true;
    retryAt = Date.now() + retryDelay;
    if (indicator?.dataset.state !== "blocked") showStatus("requesting");
    try {
      const requested = await device.wakeLock.request("screen");
      // A round can end or the page can become hidden before the request resolves.
      if (!active || page.visibilityState !== "visible") {
        requested.release().catch(() => {});
      } else {
        lock = requested;
        requested.addEventListener("release", () => {
          if (lock !== requested) return;
          lock = null;
          if (active) showStatus("blocked", "The phone released the wake lock. Retrying automatically.");
        });
        showStatus(requested.released ? "blocked" : "awake");
      }
    } catch (error) {
      if (active) showStatus("blocked", error?.message || "The browser denied the wake lock.");
    } finally {
      pending = false;
    }
  }

  page.addEventListener("visibilitychange", () => {
    if (page.visibilityState === "visible") {
      retryAt = 0;
      void acquire();
    } else {
      release();
      if (active) showStatus("blocked");
    }
  });

  return {
    start() {
      active = true;
      retryAt = 0;
      return acquire();
    },
    refresh: acquire,
    stop() {
      active = false;
      release();
      showStatus("idle");
    }
  };
}
