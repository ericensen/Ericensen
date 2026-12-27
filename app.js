import {
  dedupeNames,
  normalizeName,
  parseNamesFromSpeech,
  parseNamesFromText
} from "./lib/nameParser.mjs";
import { mergeDrawQueue, shuffleNames } from "./lib/drawOrder.mjs";
import { starHopperLevels } from "./lib/starHopperLevels.mjs";
import {
  applyCelebrityReview,
  chooseNextCelebrity,
  createCelebrityChoices,
  masteryScore
} from "./lib/celebrityLearning.mjs";
import { katchFrazeWords } from "./data/katchFrazeWords.mjs";
import { setupBogle } from "./lib/bogle.mjs?v=2";
import { createScreenWakeLock } from "./lib/screenWakeLock.mjs?v=2";

const routes = new Map([
  ["home", document.querySelector("#home-view")],
  ["namehat", document.querySelector("#namehat-view")],
  ["facecards", document.querySelector("#facecards-view")],
  ["tasha", document.querySelector("#tasha-view")],
  ["ecosystem", document.querySelector("#ecosystem-view")],
  ["katchfraze", document.querySelector("#katchfraze-view")],
  ["bogle", document.querySelector("#bogle-view")],
  ["starhopper", document.querySelector("#starhopper-view")],
  ["blocks", document.querySelector("#blocks-view")]
]);

const appRegistry = [
  {
    id: "namehat",
    title: "NameHat",
    kicker: "Private random picker",
    description: "Voice capture, editable rosters, hidden draws, and no paper slips.",
    accent: "teal"
  },
  {
    id: "facecards",
    title: "FaceCards",
    kicker: "Celebrity memory",
    description: "Learn 1,000 faces familiar to American audiences with smart reviews and two practice modes.",
    accent: "navy"
  },
  {
    id: "tasha",
    title: "Tasha Trivia",
    kicker: "Birthday game",
    description: "A shared quiz with party answers, host controls, and colorful results.",
    accent: "violet"
  },
  {
    id: "ecosystem",
    title: "Eco Lab",
    kicker: "Simulation",
    description: "Tune Eco populations with plant growth, cover, energy, mating, movement, and reproduction.",
    accent: "olive"
  },
  {
    id: "katchfraze",
    title: "Katch Fraze",
    kicker: "Team word game",
    description: "Race a 90-second clock across five clue decks with two-team scoring.",
    accent: "gold"
  },
  {
    id: "bogle",
    title: "Bogle",
    kicker: "Word search",
    description: "Find words in a fresh 5 by 5 letter grid against a 90-second clock.",
    accent: "teal"
  },
  {
    id: "starhopper",
    title: "Star Hopper",
    kicker: "Retro platformer",
    description: "An original moon-runner with pixel art, crystals, zaps, and one level.",
    accent: "sky"
  },
  {
    id: "blocks",
    title: "Block Stack",
    kicker: "Tetris-style game",
    description: "A clean canvas game with keyboard and touch controls.",
    accent: "coral"
  },
  {
    id: "future",
    title: "Next project",
    kicker: "Open slot",
    description: "Add another app by extending the registry in app.js.",
    accent: "gold",
    disabled: true
  }
];

const state = {
  names: [],
  drawn: [],
  drawQueue: [],
  hiddenHistory: true,
  activeDraw: null
};

const storageKey = "ericensen-namehat-state-v1";
const tileStorageKey = "ericensen-namehat-tiles-v1";

const elements = {
  appGrid: document.querySelector("#app-grid"),
  nameInput: document.querySelector("#name-input"),
  singleNameInput: document.querySelector("#single-name-input"),
  addNameForm: document.querySelector("#add-name-form"),
  parseButton: document.querySelector("#parse-button"),
  clearInputButton: document.querySelector("#clear-input-button"),
  discardNameEditsButton: document.querySelector("#discard-name-edits-button"),
  nameEditStatus: document.querySelector("#name-edit-status"),
  listenButton: document.querySelector("#listen-button"),
  voiceStatus: document.querySelector("#voice-status"),
  nameList: document.querySelector("#name-list"),
  emptyList: document.querySelector("#empty-list"),
  nameTotal: document.querySelector("#name-total"),
  remainingTotal: document.querySelector("#remaining-total"),
  drawnTotal: document.querySelector("#drawn-total"),
  resetDrawsButton: document.querySelector("#reset-draws-button"),
  clearRosterButton: document.querySelector("#clear-roster-button"),
  drawButton: document.querySelector("#draw-button"),
  drawMessage: document.querySelector("#draw-message"),
  drawMeterBar: document.querySelector("#draw-meter-bar"),
  toggleHistoryButton: document.querySelector("#toggle-history-button"),
  drawHistory: document.querySelector("#draw-history"),
  drawModal: document.querySelector("#draw-modal"),
  drawnName: document.querySelector("#drawn-name"),
  redrawNameButton: document.querySelector("#redraw-name-button"),
  hideNameButton: document.querySelector("#hide-name-button")
};

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;

function setupRouter() {
  window.addEventListener("hashchange", renderRoute);
  renderRoute();
}

function renderRoute() {
  let route = window.location.hash.replace("#", "") || "home";
  if (route === "quickclues") {
    route = "katchfraze";
    window.history.replaceState(window.history.state, "", "#katchfraze");
  }
  const activeRoute = routes.has(route) ? route : "home";

  for (const [id, view] of routes) {
    view.classList.toggle("active-view", id === activeRoute);
  }

  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === activeRoute);
  });

  document.body.classList.toggle("blocks-route", activeRoute === "blocks");
  tetris.setRouteActive(activeRoute === "blocks");
  starHopper.setRouteActive(activeRoute === "starhopper");
  celebrityTrainer.setRouteActive(activeRoute === "facecards");
  tashaTrivia.setRouteActive(activeRoute === "tasha");
  ecosystemLab.setRouteActive(activeRoute === "ecosystem");
  katchFraze.setRouteActive(activeRoute === "katchfraze");
  bogle.setRouteActive(activeRoute === "bogle");

  if (activeRoute === "blocks") {
    tetris.draw();
  }
  if (activeRoute === "starhopper") {
    starHopper.draw();
  }
  if (activeRoute === "ecosystem") {
    ecosystemLab.draw();
  }
}

function renderAppGrid() {
  elements.appGrid.innerHTML = "";
  for (const app of appRegistry) {
    const node = document.createElement(app.disabled ? "article" : "a");
    node.className = `app-card accent-${app.accent}`;
    if (!app.disabled) {
      node.href = `#${app.id}`;
    }
    node.innerHTML = `
      <span class="app-kicker">${app.kicker}</span>
      <strong>${app.title}</strong>
      <span>${app.description}</span>
    `;
    elements.appGrid.append(node);
  }
}

function loadTileState() {
  try {
    return JSON.parse(localStorage.getItem(tileStorageKey) || "{}");
  } catch {
    return {};
  }
}

function saveTileState(tileState) {
  localStorage.setItem(tileStorageKey, JSON.stringify(tileState));
}

function setTileCollapsed(tile, button, body, collapsed, label) {
  tile.dataset.collapsed = String(collapsed);
  body.hidden = collapsed;
  button.setAttribute("aria-expanded", String(!collapsed));
  button.setAttribute("aria-label", `${collapsed ? "Expand" : "Collapse"} ${label}`);
}

function setupCollapsibleTiles() {
  const savedTileState = loadTileState();

  document.querySelectorAll("[data-collapsible-tile]").forEach((tile, index) => {
    const button = tile.querySelector("[data-tile-toggle]");
    const bodyId = button?.getAttribute("aria-controls");
    const body = bodyId ? document.getElementById(bodyId) : null;
    if (!button || !body) {
      return;
    }

    const label = tile.dataset.tileLabel || "Tile";
    const storageId = bodyId || `tile-${index}`;
    const collapsed = Boolean(savedTileState[storageId]);
    setTileCollapsed(tile, button, body, collapsed, label);

    button.addEventListener("click", () => {
      const nextCollapsed = button.getAttribute("aria-expanded") === "true";
      const nextTileState = loadTileState();
      nextTileState[storageId] = nextCollapsed;
      saveTileState(nextTileState);
      setTileCollapsed(tile, button, body, nextCollapsed, label);
    });
  });
}

function loadNameState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    state.names = Array.isArray(saved.names) ? dedupeNames(saved.names) : [];
    state.drawn = Array.isArray(saved.drawn)
      ? saved.drawn.filter((name) => state.names.includes(name))
      : [];
    state.drawQueue = Array.isArray(saved.drawQueue) ? saved.drawQueue : [];
  } catch {
    state.names = [];
    state.drawn = [];
    state.drawQueue = [];
  }
  syncDrawQueue();
}

function saveNameState() {
  localStorage.setItem(
    storageKey,
    JSON.stringify({ names: state.names, drawn: state.drawn, drawQueue: state.drawQueue })
  );
}

function remainingNames() {
  return state.names.filter((name) => !state.drawn.includes(name));
}

function syncDrawQueue({ reshuffle = false } = {}) {
  const remaining = remainingNames();
  if (reshuffle) {
    state.drawQueue = shuffleNames(remaining);
    return;
  }

  if (state.drawn.length === 0) {
    state.drawQueue = [];
    return;
  }

  state.drawQueue = mergeDrawQueue(state.drawQueue, remaining);
}

function setNames(nextNames) {
  state.names = dedupeNames(nextNames);
  const byName = new Map(state.names.map((name) => [name.toLocaleLowerCase(), name]));
  state.drawn = dedupeNames(state.drawn.map((name) => byName.get(name.toLocaleLowerCase())).filter(Boolean));
  state.drawQueue = state.drawQueue.map((name) => byName.get(name.toLocaleLowerCase())).filter(Boolean);
  if (state.activeDraw) {
    state.activeDraw = byName.get(state.activeDraw.toLocaleLowerCase()) || null;
    if (state.activeDraw) {
      elements.drawnName.textContent = state.activeDraw;
    } else {
      elements.drawModal.hidden = true;
    }
  }
  syncDrawQueue();
  saveNameState();
  elements.nameInput.value = state.names.join("\n");
  renderNames();
}

function hasNameEdits() {
  return elements.nameInput.value !== state.names.join("\n");
}

function renderNameEdits() {
  const pending = hasNameEdits();
  elements.nameEditStatus.textContent = pending
    ? "Unsaved edits. Update List to apply them."
    : `List is up to date. ${state.names.length} ${state.names.length === 1 ? "name" : "names"}.`;
  elements.nameEditStatus.dataset.tone = pending ? "warning" : "success";
  elements.discardNameEditsButton.hidden = !pending;
  elements.nameList.querySelectorAll("input, button").forEach((control) => {
    control.disabled = pending;
  });
  elements.drawButton.disabled = pending || remainingNames().length === 0;
  elements.clearRosterButton.disabled = state.names.length === 0 && !pending;
  if (pending) {
    elements.drawMessage.textContent = "Update List or discard your edits before drawing.";
  } else {
    const remaining = remainingNames().length;
    elements.drawMessage.textContent = state.names.length === 0
      ? "Add names to begin."
      : remaining === 0
        ? "All names have been drawn."
        : `${remaining} ready in a shuffled order.`;
  }
}

function appendNames(names) {
  const pending = hasNameEdits();
  const current = pending ? parseNamesFromText(elements.nameInput.value) : state.names;
  const next = dedupeNames([...current, ...names]);
  if (pending) {
    const known = new Set(current.map((name) => name.toLocaleLowerCase()));
    const additions = next.filter((name) => !known.has(name.toLocaleLowerCase()));
    if (additions.length) {
      elements.nameInput.value = [elements.nameInput.value.trimEnd(), ...additions].filter(Boolean).join("\n");
    }
    renderNameEdits();
  } else {
    setNames(next);
  }
  return next.length - current.length;
}

function renderNames() {
  const remaining = remainingNames();
  elements.nameList.innerHTML = "";
  elements.emptyList.hidden = state.names.length > 0;

  state.names.forEach((name, index) => {
    const item = document.createElement("div");
    item.className = "name-row";
    item.dataset.drawn = String(state.drawn.includes(name));
    item.innerHTML = `
      <span class="name-number">${index + 1}</span>
      <input type="text" value="${escapeHtml(name)}" aria-label="Edit ${escapeHtml(name)}">
      <button type="button" aria-label="Remove ${escapeHtml(name)}">×</button>
    `;

    const input = item.querySelector("input");
    const remove = item.querySelector("button");

    input.addEventListener("change", () => {
      const copy = [...state.names];
      copy[index] = normalizeName(input.value);
      setNames(copy);
    });

    remove.addEventListener("click", () => {
      setNames(state.names.filter((_, itemIndex) => itemIndex !== index));
    });

    elements.nameList.append(item);
  });

  elements.nameTotal.textContent = state.names.length;
  elements.remainingTotal.textContent = remaining.length;
  elements.drawnTotal.textContent = state.drawn.length;
  elements.resetDrawsButton.disabled = state.drawn.length === 0;
  elements.redrawNameButton.disabled = !(state.activeDraw && state.drawQueue.length > 0);
  elements.drawMeterBar.style.width = state.names.length
    ? `${Math.max(4, (remaining.length / state.names.length) * 100)}%`
    : "0%";

  renderHistory();
  renderNameEdits();
}

function renderHistory() {
  elements.drawHistory.innerHTML = "";
  state.drawn.forEach((name, index) => {
    const item = document.createElement("li");
    item.textContent = state.hiddenHistory ? `Draw ${index + 1}` : name;
    elements.drawHistory.append(item);
  });
  elements.toggleHistoryButton.textContent = state.hiddenHistory ? "Show drawn" : "Hide drawn";
}

function setupNameHat() {
  loadNameState();
  elements.nameInput.value = state.names.join("\n");
  renderNames();

  elements.parseButton.addEventListener("click", () => {
    const parsed = parseNamesFromText(elements.nameInput.value);
    setNames(parsed);
    elements.voiceStatus.textContent = "";
  });

  elements.nameInput.addEventListener("input", renderNameEdits);

  elements.clearInputButton.addEventListener("click", () => {
    elements.nameInput.value = "";
    elements.voiceStatus.textContent = "";
    renderNameEdits();
  });

  elements.discardNameEditsButton.addEventListener("click", () => {
    elements.nameInput.value = state.names.join("\n");
    elements.voiceStatus.textContent = "";
    renderNameEdits();
  });

  elements.addNameForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = normalizeName(elements.singleNameInput.value);
    if (!name) {
      return;
    }
    appendNames([name]);
    elements.singleNameInput.value = "";
  });

  elements.resetDrawsButton.addEventListener("click", () => {
    state.drawn = [];
    state.activeDraw = null;
    syncDrawQueue({ reshuffle: true });
    saveNameState();
    renderNames();
  });

  elements.clearRosterButton.addEventListener("click", () => {
    if ((!state.names.length && !hasNameEdits()) || !window.confirm("Clear all names and drawn history?")) {
      return;
    }
    state.names = [];
    state.drawn = [];
    state.drawQueue = [];
    state.activeDraw = null;
    elements.nameInput.value = "";
    elements.voiceStatus.textContent = "Roster cleared.";
    elements.drawModal.hidden = true;
    saveNameState();
    renderNames();
  });

  elements.drawButton.addEventListener("click", drawName);
  elements.redrawNameButton.addEventListener("click", redrawName);
  elements.hideNameButton.addEventListener("click", closeDrawModal);
  elements.drawModal.addEventListener("click", (event) => {
    if (event.target === elements.drawModal) {
      closeDrawModal();
    }
  });

  elements.toggleHistoryButton.addEventListener("click", () => {
    state.hiddenHistory = !state.hiddenHistory;
    elements.drawHistory.hidden = false;
    renderHistory();
  });

  setupVoice();
}

function setupVoice() {
  if (!SpeechRecognition) {
    elements.listenButton.disabled = true;
    elements.voiceStatus.textContent = "Voice capture is unavailable in this browser.";
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "en-US";

  recognition.addEventListener("result", (event) => {
    let finalText = "";
    let interimText = "";
    let capturedStatus = "";

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (result.isFinal) {
        finalText += `${result[0].transcript} `;
      } else {
        interimText += result[0].transcript;
      }
    }

    if (finalText) {
      const parsed = parseNamesFromSpeech(finalText);
      if (parsed.length) {
        const capturedCount = appendNames(parsed);
        capturedStatus = capturedCount
          ? `${capturedCount} ${capturedCount === 1 ? "name" : "names"} captured.`
          : "Those names are already on the list.";
      }
    }

    elements.voiceStatus.textContent = interimText || capturedStatus || (isListening ? "Listening..." : "");
  });

  recognition.addEventListener("end", () => {
    isListening = false;
    elements.listenButton.classList.remove("listening");
    elements.listenButton.setAttribute("aria-label", "Start voice capture");
  });

  recognition.addEventListener("error", (event) => {
    isListening = false;
    elements.listenButton.classList.remove("listening");
    elements.voiceStatus.textContent = event.error === "not-allowed"
      ? "Microphone access was blocked."
      : "Voice capture stopped.";
  });

  elements.listenButton.addEventListener("click", () => {
    if (isListening) {
      recognition.stop();
      return;
    }

    elements.voiceStatus.textContent = "Listening...";
    elements.listenButton.classList.add("listening");
    elements.listenButton.setAttribute("aria-label", "Stop voice capture");
    isListening = true;
    recognition.start();
  });
}

function drawName() {
  if (hasNameEdits()) {
    renderNameEdits();
    return;
  }
  if (state.drawQueue.length) {
    syncDrawQueue();
  } else {
    state.drawQueue = shuffleNames(remainingNames());
  }

  if (!state.drawQueue.length) {
    renderNames();
    return;
  }

  const drawn = state.drawQueue.shift();
  state.activeDraw = drawn;
  state.drawn.push(drawn);
  saveNameState();
  elements.drawnName.textContent = drawn;
  elements.drawModal.hidden = false;
  elements.hideNameButton.focus();
  renderNames();
}

function redrawName() {
  const previousDraw = state.activeDraw;
  if (!previousDraw) {
    return;
  }

  syncDrawQueue();
  if (!state.drawQueue.length) {
    renderNames();
    return;
  }

  const previousIndex = state.drawn.lastIndexOf(previousDraw);
  if (previousIndex >= 0) {
    state.drawn.splice(previousIndex, 1);
  }

  const replacement = state.drawQueue.shift();
  const returnIndex = Math.floor(Math.random() * (state.drawQueue.length + 1));
  state.drawQueue.splice(returnIndex, 0, previousDraw);
  state.activeDraw = replacement;
  state.drawn.push(replacement);
  elements.drawnName.textContent = replacement;
  saveNameState();
  renderNames();
  elements.hideNameButton.focus();
}

function closeDrawModal() {
  elements.drawModal.hidden = true;
  state.activeDraw = null;
  if (elements.drawButton.closest("[hidden]")) {
    document.querySelector('[aria-controls="draw-body"]')?.focus();
  } else {
    elements.drawButton.focus();
  }
}

function escapeHtml(value) {
  const span = document.createElement("span");
  span.textContent = value;
  return span.innerHTML;
}

function setShortcutLabel(button, label, shortcut, ariaLabel = label) {
  if (!button) {
    return;
  }
  const labelNode = document.createElement("span");
  labelNode.className = "button-label";
  labelNode.textContent = label;
  const shortcutNode = document.createElement("kbd");
  shortcutNode.textContent = shortcut;
  button.replaceChildren(labelNode, shortcutNode);
  button.setAttribute("aria-label", `${ariaLabel}, keyboard shortcut ${shortcut}`);
}

const celebrityTrainer = (() => {
  const storageKey = "ericensen-facecards-progress-v1";
  const view = document.querySelector("#facecards-view");
  const trainer = view.querySelector(".facecards-trainer");
  const loading = document.querySelector("#facecards-loading");
  const card = document.querySelector("#facecards-card");
  const portrait = document.querySelector("#facecards-portrait");
  const rank = document.querySelector("#facecards-rank");
  const field = document.querySelector("#facecards-field");
  const prompt = document.querySelector("#facecards-prompt");
  const masteryValue = document.querySelector("#facecards-mastery-value");
  const choicePanel = document.querySelector("#facecards-choice-panel");
  const recallPanel = document.querySelector("#facecards-recall-panel");
  const revealButton = document.querySelector("#facecards-reveal");
  const answer = document.querySelector("#facecards-answer");
  const result = document.querySelector("#facecards-result");
  const name = document.querySelector("#facecards-name");
  const knownFor = document.querySelector("#facecards-known-for");
  const gradePanel = document.querySelector("#facecards-grade-panel");
  const nextButton = document.querySelector("#facecards-next");
  const credit = document.querySelector("#facecards-credit");
  const seen = document.querySelector("#facecards-seen");
  const mastered = document.querySelector("#facecards-mastered");
  const due = document.querySelector("#facecards-due");
  const average = document.querySelector("#facecards-average");
  const catalogCount = document.querySelector("#facecards-catalog-count");
  const progressBar = document.querySelector("#facecards-progress-bar");
  const sessionCount = document.querySelector("#facecards-session-count");
  const resetButton = document.querySelector("#facecards-reset");
  const modeButtons = [...document.querySelectorAll("[data-facecards-mode]")];
  const gradeButtons = [...document.querySelectorAll("[data-facecards-grade]")];

  let catalog = [];
  let progressById = {};
  let mode = "choice";
  let current = null;
  let previousId = "";
  let sessionReviews = 0;
  let routeActive = false;
  let loaded = false;
  let answered = false;

  function loadSavedProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      progressById = saved.progressById && typeof saved.progressById === "object"
        ? saved.progressById
        : {};
      mode = saved.mode === "recall" ? "recall" : "choice";
    } catch {
      progressById = {};
      mode = "choice";
    }
  }

  function saveProgress() {
    localStorage.setItem(storageKey, JSON.stringify({ progressById, mode }));
  }

  function briefDescription(value) {
    const compact = String(value || "Known public figure.").replace(/\s+/g, " ").trim();
    if (compact.length <= 310) return compact;
    const shortened = compact.slice(0, 307);
    return `${shortened.slice(0, shortened.lastIndexOf(" "))}...`;
  }

  function renderStats() {
    const progressEntries = Object.values(progressById).filter((item) => item?.reviews);
    const scores = progressEntries.map((item) => masteryScore(item));
    const masteredCount = scores.filter((score) => score >= 75).length;
    const dueCount = progressEntries.filter((item) => item.dueAt <= Date.now()).length;
    const averageScore = scores.length
      ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
      : 0;

    seen.textContent = progressEntries.length.toLocaleString();
    mastered.textContent = masteredCount.toLocaleString();
    due.textContent = dueCount.toLocaleString();
    average.textContent = averageScore;
    catalogCount.textContent = catalog.length.toLocaleString();
    progressBar.style.width = `${catalog.length ? (progressEntries.length / catalog.length) * 100 : 0}%`;
    sessionCount.textContent = `${sessionReviews} reviewed`;
  }

  function renderCredit() {
    credit.replaceChildren();
    if (!current) return;
    const label = document.createElement("span");
    label.textContent = `Portrait: ${current.imageAuthor} · ${current.imageLicense}`;
    const links = document.createElement("span");
    const sourceLink = document.createElement("a");
    sourceLink.href = current.imageSourceUrl;
    sourceLink.target = "_blank";
    sourceLink.rel = "noreferrer";
    sourceLink.textContent = "Image source";
    const separator = document.createTextNode(" · ");
    const articleLink = document.createElement("a");
    articleLink.href = current.wikipediaUrl;
    articleLink.target = "_blank";
    articleLink.rel = "noreferrer";
    articleLink.textContent = "Wikipedia";
    links.append(sourceLink, separator, articleLink);
    credit.append(label, links);
  }

  function revealAnswer(message, tone = "") {
    answer.hidden = false;
    result.textContent = message;
    result.dataset.tone = tone;
    name.textContent = current.name;
    knownFor.textContent = briefDescription(current.knownFor);
    portrait.alt = `Portrait of ${current.name}`;
    renderCredit();
  }

  function recordReview(grade) {
    progressById[current.id] = applyCelebrityReview(progressById[current.id], grade);
    sessionReviews += 1;
    saveProgress();
    masteryValue.textContent = masteryScore(progressById[current.id]);
    renderStats();
  }

  function answerChoice(selectedId) {
    if (answered) return;
    answered = true;
    const correct = selectedId === current.id;
    for (const button of choicePanel.querySelectorAll("button")) {
      button.disabled = true;
      if (button.dataset.celebrityId === current.id) button.classList.add("correct");
      if (button.dataset.celebrityId === selectedId && !correct) button.classList.add("incorrect");
    }
    revealAnswer(correct ? "Correct" : "Not this time", correct ? "" : "miss");
    recordReview(correct ? "good" : "again");
    nextButton.hidden = false;
    nextButton.focus();
  }

  function renderChoices() {
    choicePanel.replaceChildren();
    const choices = createCelebrityChoices(current, catalog);
    choices.forEach((celebrity, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.celebrityId = celebrity.id;
      const label = document.createElement("span");
      label.textContent = celebrity.name;
      const key = document.createElement("kbd");
      key.textContent = String(index + 1);
      button.append(label, key);
      button.addEventListener("click", () => answerChoice(celebrity.id));
      choicePanel.append(button);
    });
  }

  function chooseCard() {
    const options = catalog.length > 1
      ? catalog.filter((celebrity) => celebrity.id !== previousId)
      : catalog;
    current = chooseNextCelebrity(options, progressById);
    if (!current) return;
    previousId = current.id;
    answered = false;
    portrait.src = current.image;
    portrait.alt = "Celebrity portrait";
    rank.textContent = `#${current.rank} of ${catalog.length.toLocaleString()}`;
    field.textContent = current.field;
    masteryValue.textContent = masteryScore(progressById[current.id]);
    prompt.textContent = mode === "choice" ? "Who is this?" : "Do you know this face?";
    choicePanel.hidden = mode !== "choice";
    recallPanel.hidden = mode !== "recall";
    answer.hidden = true;
    gradePanel.hidden = true;
    nextButton.hidden = true;
    credit.replaceChildren();
    if (mode === "choice") renderChoices();
  }

  function advanceCard() {
    chooseCard();
    window.requestAnimationFrame(() => {
      const topbarHeight = document.querySelector(".topbar")?.getBoundingClientRect().height || 0;
      const top = window.scrollY + trainer.getBoundingClientRect().top - topbarHeight - 8;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: "instant"
      });
    });
  }

  function setMode(nextMode) {
    mode = nextMode;
    for (const button of modeButtons) {
      const active = button.dataset.facecardsMode === mode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    saveProgress();
    if (loaded) chooseCard();
  }

  function revealRecall() {
    if (mode !== "recall" || answered) return;
    answered = true;
    recallPanel.hidden = true;
    revealAnswer("Check your answer, then grade yourself");
    gradePanel.hidden = false;
    gradeButtons[2]?.focus();
  }

  function gradeRecall(grade) {
    if (mode !== "recall" || !answered || gradePanel.hidden) return;
    recordReview(grade);
    result.textContent = `${grade[0].toUpperCase()}${grade.slice(1)} saved`;
    gradePanel.hidden = true;
    nextButton.hidden = false;
    nextButton.focus();
  }

  async function loadCatalog() {
    if (loaded) return;
    loadSavedProgress();
    try {
      const response = await fetch("./data/celebrities.json");
      if (!response.ok) throw new Error("Catalog unavailable");
      const payload = await response.json();
      catalog = Array.isArray(payload.celebrities) ? payload.celebrities : [];
      if (!catalog.length) throw new Error("Catalog empty");
      loaded = true;
      loading.hidden = true;
      card.hidden = false;
      renderStats();
      setMode(mode);
    } catch {
      loading.textContent = "The portrait deck could not be loaded. Please refresh and try again.";
    }
  }

  modeButtons.forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.facecardsMode));
  });
  revealButton.addEventListener("click", revealRecall);
  gradeButtons.forEach((button) => {
    button.addEventListener("click", () => gradeRecall(button.dataset.facecardsGrade));
  });
  nextButton.addEventListener("click", advanceCard);
  resetButton.addEventListener("click", () => {
    if (!window.confirm("Reset all FaceCards learning progress on this device?")) return;
    progressById = {};
    sessionReviews = 0;
    saveProgress();
    renderStats();
    chooseCard();
  });
  portrait.addEventListener("error", () => {
    if (!routeActive || !loaded) return;
    window.setTimeout(chooseCard, 150);
  });
  document.addEventListener("keydown", (event) => {
    if (!routeActive || !loaded) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable)) return;
    const key = event.key.toLowerCase();
    if (key === "m") setMode("choice");
    if (key === "r") setMode("recall");
    if (mode === "choice" && !answered && /^[1-4]$/.test(event.key)) {
      event.preventDefault();
      choicePanel.querySelectorAll("button")[Number(event.key) - 1]?.click();
    }
    if (mode === "recall" && !answered && (event.key === " " || event.code === "Space")) {
      event.preventDefault();
      revealRecall();
    }
    const gradeKey = { a: "again", h: "hard", g: "good", e: "easy" }[key];
    if (gradeKey && mode === "recall") gradeRecall(gradeKey);
    if (key === "n" && !nextButton.hidden) advanceCard();
  });

  function setRouteActive(active) {
    routeActive = active;
    if (active) loadCatalog();
  }

  return { setRouteActive };
})();

const tashaTrivia = (() => {
  // Paste the deployed Google Apps Script /exec URL here to enable shared party mode.
  const scriptUrl = "https://script.google.com/macros/s/AKfycbx5ATHJbvPvpi-zpwymnjI2vAPl5YBlMeCb4uaRr05dRE65hotmULFrY4wYLk9Of0-N/exec";
  const localHostPin = "tasha";
  const localStorageKey = "ericensen-tasha-trivia-demo-v1";
  const playerStorageKey = "ericensen-tasha-trivia-player-v1";
  const questions = [
    {
      id: "favorite-food",
      prompt: "What is Tasha's favorite food?",
      correct: "c",
      options: [
        { id: "a", label: "Dolma" },
        { id: "b", label: "Sloppy Joes" },
        { id: "c", label: "Kebab" },
        { id: "d", label: "Baklava" }
      ]
    },
    {
      id: "irrational-fear",
      prompt: "What is Tasha irrationally afraid of?",
      correct: "b",
      options: [
        { id: "a", label: "Spiders" },
        { id: "b", label: "Wind" },
        { id: "c", label: "Heights" },
        { id: "d", label: "Germs" }
      ]
    },
    {
      id: "pet-peeve",
      prompt: "What is Tasha's biggest pet peeve?",
      correct: "d",
      options: [
        { id: "a", label: "A dirty house" },
        { id: "b", label: "Loud neighbors" },
        { id: "c", label: "People being late" },
        { id: "d", label: "People chewing with their mouth open" }
      ]
    },
    {
      id: "constant-phrase",
      prompt: "What is a phrase Tasha says constantly?",
      correct: "c",
      options: [
        { id: "a", label: "Utembiesges" },
        { id: "b", label: "\"Whatever.\"" },
        { id: "c", label: "\"Lav eli.\"" },
        { id: "d", label: "\"Don't even start.\"" }
      ]
    },
    {
      id: "dream-trip",
      prompt: "If Tasha could hop on a plane tomorrow, where would she most likely want to go?",
      correct: "b",
      options: [
        { id: "a", label: "Hawaii" },
        { id: "b", label: "Armenia" },
        { id: "c", label: "Mexico" },
        { id: "d", label: "Greece" }
      ]
    },
    {
      id: "not-mad",
      prompt: "What is Tasha most likely to do when she's mad but says she's \"not mad\"?",
      correct: "c",
      options: [
        { id: "a", label: "She starts hugging everyone and apologizing" },
        { id: "b", label: "She goes and takes a nap" },
        { id: "c", label: "She starts cleaning the house" },
        { id: "d", label: "She takes a little \"personal time\" to cool off" }
      ]
    },
    {
      id: "five-minutes",
      prompt: "If Tasha says, \"I'll be ready in five minutes,\" how much time should you actually expect?",
      correct: "b",
      options: [
        { id: "a", label: "5 minutes" },
        { id: "b", label: "10 minutes" },
        { id: "c", label: "20 minutes" },
        { id: "d", label: "30 minutes" }
      ]
    },
    {
      id: "personal-help",
      prompt: "If Tasha could hire someone to permanently do ONE thing for her, what would it be?",
      correct: "b",
      options: [
        { id: "a", label: "Personal chef" },
        { id: "b", label: "Housekeeper" },
        { id: "c", label: "Personal assistant" },
        { id: "d", label: "Chauffeur" }
      ]
    },
    {
      id: "good-mood",
      prompt: "What is the fastest way to put Tasha in a good mood?",
      correct: "d",
      options: [
        { id: "a", label: "Buy her a Gourmandise chocolate mousse cake slice" },
        { id: "b", label: "Give her a hug and lots of kisses" },
        { id: "c", label: "Buy her favorite shoes and a nice bag" },
        { id: "d", label: "All of the above" }
      ]
    },
    {
      id: "warning-label",
      prompt: "If Tasha came with a warning label, what would it say?",
      correct: "b",
      options: [
        { id: "a", label: "Fragile: Handle with care" },
        { id: "b", label: "Under no circumstances say, \"Calm down.\"" },
        { id: "c", label: "Caution: Contents may be under pressure" },
        { id: "d", label: "Do not feed the animals" }
      ]
    }
  ];

  const elements = {
    status: document.querySelector("#tasha-status-value"),
    playerCount: document.querySelector("#tasha-player-count"),
    questionCount: document.querySelector("#tasha-question-count"),
    modePill: document.querySelector("#tasha-mode-pill"),
    playerForm: document.querySelector("#tasha-player-form"),
    playerName: document.querySelector("#tasha-player-name"),
    saveNameButton: document.querySelector("#tasha-save-name-button"),
    questionList: document.querySelector("#tasha-question-list"),
    submitButton: document.querySelector("#tasha-submit-button"),
    playerMessage: document.querySelector("#tasha-player-message"),
    hostPin: document.querySelector("#tasha-host-pin"),
    refreshButton: document.querySelector("#tasha-refresh-button"),
    closeButton: document.querySelector("#tasha-close-button"),
    openButton: document.querySelector("#tasha-open-button"),
    resetButton: document.querySelector("#tasha-reset-button"),
    hostMessage: document.querySelector("#tasha-host-message"),
    reviewCount: document.querySelector("#tasha-review-count"),
    scoreboard: document.querySelector("#tasha-scoreboard"),
    reviewList: document.querySelector("#tasha-review-list")
  };

  const isSharedMode = Boolean(scriptUrl.trim());
  let gameOpen = true;
  let routeActive = false;
  let refreshTimer = 0;

  function loadPlayer() {
    try {
      const stored = JSON.parse(localStorage.getItem(playerStorageKey) || "{}");
      if (stored.id && stored.name) {
        return stored;
      }
    } catch {
      // Ignore malformed local data.
    }
    const randomId = window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `player-${Date.now()}-${Math.random()}`;
    return { id: randomId, name: "" };
  }

  let player = loadPlayer();

  function savePlayer() {
    player.name = elements.playerName.value.trim();
    localStorage.setItem(playerStorageKey, JSON.stringify(player));
  }

  function loadLocalGame() {
    try {
      const stored = JSON.parse(localStorage.getItem(localStorageKey) || "{}");
      return {
        open: stored.open !== false,
        responses: Array.isArray(stored.responses) ? stored.responses : []
      };
    } catch {
      return { open: true, responses: [] };
    }
  }

  function saveLocalGame(game) {
    localStorage.setItem(localStorageKey, JSON.stringify(game));
  }

  function requireLocalPin(pin) {
    if (pin !== localHostPin) {
      return { ok: false, error: "Host PIN did not match." };
    }
    return null;
  }

  function localApi(action, data = {}) {
    const game = loadLocalGame();
    if (action === "state") {
      return Promise.resolve({ ok: true, mode: "demo", open: game.open, responseCount: game.responses.length });
    }
    if (action === "submit") {
      if (!game.open) {
        return Promise.resolve({ ok: false, error: "The game is closed." });
      }
      const nextResponse = {
        playerId: data.playerId,
        playerName: data.playerName,
        answers: data.answers,
        submittedAt: new Date().toISOString()
      };
      const existingIndex = game.responses.findIndex((response) => response.playerId === data.playerId);
      if (existingIndex >= 0) {
        game.responses[existingIndex] = nextResponse;
      } else {
        game.responses.push(nextResponse);
      }
      saveLocalGame(game);
      return Promise.resolve({ ok: true, open: game.open, responseCount: game.responses.length });
    }
    if (["responses", "close", "open", "reset"].includes(action)) {
      const pinError = requireLocalPin(data.pin);
      if (pinError) {
        return Promise.resolve(pinError);
      }
    }
    if (action === "close") {
      game.open = false;
      saveLocalGame(game);
    }
    if (action === "open") {
      game.open = true;
      saveLocalGame(game);
    }
    if (action === "reset") {
      game.responses = [];
      game.open = true;
      saveLocalGame(game);
    }
    if (["responses", "close", "open", "reset"].includes(action)) {
      return Promise.resolve({
        ok: true,
        mode: "demo",
        open: game.open,
        responseCount: game.responses.length,
        responses: game.responses
      });
    }
    return Promise.resolve({ ok: false, error: "Unknown action." });
  }

  function jsonpApi(action, data = {}) {
    return new Promise((resolve, reject) => {
      const callbackName = `tashaTriviaCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const url = new URL(scriptUrl);
      url.searchParams.set("action", action);
      url.searchParams.set("callback", callbackName);
      Object.entries(data).forEach(([key, value]) => {
        url.searchParams.set(key, typeof value === "string" ? value : JSON.stringify(value));
      });

      const script = document.createElement("script");
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error("The Google Apps Script request timed out."));
      }, 12000);

      function cleanup() {
        window.clearTimeout(timeout);
        delete window[callbackName];
        script.remove();
      }

      window[callbackName] = (payload) => {
        cleanup();
        resolve(payload);
      };
      script.onerror = () => {
        cleanup();
        reject(new Error("The Google Apps Script request failed."));
      };
      script.src = url.toString();
      document.body.append(script);
    });
  }

  function api(action, data = {}) {
    return isSharedMode ? jsonpApi(action, data) : localApi(action, data);
  }

  function setPlayerMessage(message, tone = "") {
    elements.playerMessage.textContent = message;
    elements.playerMessage.dataset.tone = tone;
  }

  function setHostMessage(message, tone = "") {
    elements.hostMessage.textContent = message;
    elements.hostMessage.dataset.tone = tone;
  }

  function renderQuestions() {
    elements.questionCount.textContent = questions.length;
    elements.questionList.innerHTML = questions.map((question, questionIndex) => `
      <fieldset class="tasha-question" data-question-id="${question.id}">
        <legend>
          <span>${questionIndex + 1}</span>
          ${escapeHtml(question.prompt)}
        </legend>
        <div class="tasha-options">
          ${question.options.map((option) => `
            <label class="tasha-option">
              <input type="radio" name="tasha-${question.id}" value="${option.id}">
              <span>${escapeHtml(option.label)}</span>
            </label>
          `).join("")}
        </div>
      </fieldset>
    `).join("");
  }

  function setQuizDisabled(disabled) {
    elements.submitButton.disabled = disabled;
    elements.questionList.querySelectorAll("input").forEach((input) => {
      input.disabled = disabled;
    });
  }

  function applyState(payload) {
    if (!payload?.ok) {
      throw new Error(payload?.error || "Could not load game state.");
    }
    gameOpen = payload.open !== false;
    elements.status.textContent = gameOpen ? "Open" : "Closed";
    elements.status.parentElement.dataset.state = gameOpen ? "open" : "closed";
    elements.playerCount.textContent = payload.responseCount || 0;
    elements.modePill.textContent = isSharedMode ? "Shared mode" : "Demo mode";
    setQuizDisabled(!gameOpen);
    if (!gameOpen) {
      setPlayerMessage("The game is closed for review.", "warning");
    } else if (!elements.playerMessage.textContent) {
      setPlayerMessage("");
    }
  }

  async function refreshState() {
    try {
      const payload = await api("state");
      applyState(payload);
    } catch (error) {
      setPlayerMessage(error.message, "error");
    }
  }

  function collectAnswers() {
    const answers = {};
    const missing = [];
    questions.forEach((question) => {
      const checked = elements.questionList.querySelector(`input[name="tasha-${question.id}"]:checked`);
      if (checked) {
        answers[question.id] = checked.value;
      } else {
        missing.push(question.id);
      }
    });
    return { answers, missing };
  }

  function scoreResponse(response) {
    return questions.reduce((score, question) => (
      response.answers?.[question.id] === question.correct ? score + 1 : score
    ), 0);
  }

  function optionLabel(question, optionId) {
    return question.options.find((option) => option.id === optionId)?.label || optionId || "No answer";
  }

  function responseName(response) {
    return response.playerName || "Anonymous";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    savePlayer();
    const playerName = player.name;
    if (!playerName) {
      setPlayerMessage("Add your name first.", "error");
      elements.playerName.focus();
      return;
    }
    const { answers, missing } = collectAnswers();
    if (missing.length) {
      setPlayerMessage(`Answer ${missing.length === 1 ? "one question" : "all questions"} before submitting.`, "error");
      return;
    }
    try {
      elements.submitButton.disabled = true;
      const payload = await api("submit", { playerId: player.id, playerName, answers });
      if (!payload.ok) {
        throw new Error(payload.error || "Could not submit answers.");
      }
      applyState(payload);
      setPlayerMessage("Answers submitted. You are in.", "success");
    } catch (error) {
      setPlayerMessage(error.message, "error");
    } finally {
      if (gameOpen) {
        elements.submitButton.disabled = false;
      }
    }
  }

  function renderScoreboard(responses) {
    if (!responses.length) {
      elements.scoreboard.innerHTML = "";
      return;
    }
    const scored = responses
      .map((response) => ({ ...response, score: scoreResponse(response) }))
      .sort((left, right) => right.score - left.score || responseName(left).localeCompare(responseName(right)));
    elements.scoreboard.innerHTML = scored.map((response, index) => `
      <div class="tasha-score-card">
        <span>${index + 1}</span>
        <strong>${escapeHtml(responseName(response))}</strong>
        <em>${response.score}/${questions.length}</em>
      </div>
    `).join("");
  }

  function renderReview(responses = []) {
    elements.reviewCount.textContent = responses.length
      ? `${responses.length} ${responses.length === 1 ? "response" : "responses"}`
      : "No responses yet";
    renderScoreboard(responses);
    if (!responses.length) {
      elements.reviewList.innerHTML = `<p class="empty-state">No answers loaded yet.</p>`;
      return;
    }

    elements.reviewList.innerHTML = questions.map((question, questionIndex) => {
      const optionRows = question.options.map((option, optionIndex) => {
        const names = responses
          .filter((response) => response.answers?.[question.id] === option.id)
          .map(responseName);
        const percent = responses.length ? (names.length / responses.length) * 100 : 0;
        const isCorrect = option.id === question.correct;
        return `
          <div class="tasha-chart-row ${isCorrect ? "correct" : ""}" style="--bar: ${percent.toFixed(1)}%; --chart-color: var(--tasha-chart-${optionIndex + 1});">
            <div>
              <strong>${escapeHtml(option.label)}</strong>
              <span>${names.length}</span>
            </div>
            <div class="tasha-bar" aria-hidden="true"><span></span></div>
            <p>${names.length ? names.map(escapeHtml).join(", ") : "No guesses"}</p>
          </div>
        `;
      }).join("");
      const correctNames = responses
        .filter((response) => response.answers?.[question.id] === question.correct)
        .map(responseName);
      return `
        <article class="tasha-review-card">
          <header>
            <span>Question ${questionIndex + 1}</span>
            <h3>${escapeHtml(question.prompt)}</h3>
            <p>Answer: <strong>${escapeHtml(optionLabel(question, question.correct))}</strong></p>
          </header>
          <div class="tasha-chart">${optionRows}</div>
          <div class="tasha-correct-list">
            <strong>Correct</strong>
            <span>${correctNames.length ? correctNames.map(escapeHtml).join(", ") : "Nobody yet"}</span>
          </div>
        </article>
      `;
    }).join("");
  }

  function hostPin() {
    return elements.hostPin.value.trim();
  }

  async function refreshReview() {
    try {
      const payload = await api("responses", { pin: hostPin() });
      if (!payload.ok) {
        throw new Error(payload.error || "Could not load responses.");
      }
      applyState(payload);
      renderReview(payload.responses || []);
      setHostMessage("Review loaded.", "success");
    } catch (error) {
      setHostMessage(error.message, "error");
    }
  }

  async function hostAction(action) {
    try {
      const payload = await api(action, { pin: hostPin() });
      if (!payload.ok) {
        throw new Error(payload.error || "Host action failed.");
      }
      applyState(payload);
      renderReview(payload.responses || []);
      const labels = { close: "Game closed.", open: "Game reopened.", reset: "Responses reset." };
      setHostMessage(labels[action] || "Done.", "success");
    } catch (error) {
      setHostMessage(error.message, "error");
    }
  }

  function startRefreshTimer() {
    if (refreshTimer) {
      return;
    }
    refreshTimer = window.setInterval(refreshState, 10000);
  }

  function stopRefreshTimer() {
    window.clearInterval(refreshTimer);
    refreshTimer = 0;
  }

  renderQuestions();
  renderReview([]);
  elements.playerName.value = player.name || "";
  elements.playerForm.addEventListener("submit", handleSubmit);
  elements.saveNameButton.addEventListener("click", () => {
    savePlayer();
    setPlayerMessage(player.name ? "Name saved." : "Add your name first.", player.name ? "success" : "error");
  });
  elements.refreshButton.addEventListener("click", refreshReview);
  elements.closeButton.addEventListener("click", () => hostAction("close"));
  elements.openButton.addEventListener("click", () => hostAction("open"));
  elements.resetButton.addEventListener("click", () => {
    if (window.confirm("Reset all Tasha Trivia responses?")) {
      hostAction("reset");
    }
  });
  refreshState();

  return {
    setRouteActive(isActive) {
      routeActive = isActive;
      if (routeActive) {
        refreshState();
        startRefreshTimer();
      } else {
        stopRefreshTimer();
      }
    }
  };
})();

function setupHubCanvas() {
  const canvas = document.querySelector("#hub-canvas");
  const context = canvas.getContext("2d");
  let frame = 0;

  function paint() {
    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#f8f4ea";
    context.fillRect(0, 0, width, height);

    const points = [
      [120, 150, "#2f8f83"],
      [360, 98, "#d7564a"],
      [540, 220, "#e2a82e"],
      [250, 340, "#24324a"],
      [470, 390, "#6f8a43"]
    ];

    context.lineWidth = 2;
    for (let index = 0; index < points.length; index += 1) {
      const [x1, y1] = points[index];
      const [x2, y2] = points[(index + 2) % points.length];
      context.strokeStyle = "rgba(36, 50, 74, 0.15)";
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
    }

    points.forEach(([x, y, color], index) => {
      const pulse = Math.sin((frame + index * 24) / 24) * 4;
      context.fillStyle = color;
      context.beginPath();
      context.roundRect(x - 48 - pulse / 2, y - 32 - pulse / 2, 96 + pulse, 64 + pulse, 8);
      context.fill();
      context.fillStyle = "rgba(255, 255, 255, 0.82)";
      context.fillRect(x - 24, y - 7, 48, 6);
      context.fillRect(x - 24, y + 7, 32, 6);
    });

    frame += 1;
    requestAnimationFrame(paint);
  }

  paint();
}

const ecosystemLab = (() => {
  const canvas = document.querySelector("#ecosystem-canvas");
  const context = canvas.getContext("2d");
  const graphCanvas = document.querySelector("#eco-graph-canvas");
  const graphContext = graphCanvas.getContext("2d");
  const actionButton = document.querySelector("#ecosystem-action-button");
  const reseedButton = document.querySelector("#ecosystem-reseed-button");
  const timerValue = document.querySelector("#eco-timer");
  const plantCount = document.querySelector("#eco-plant-count");
  const herbivoreCount = document.querySelector("#eco-herbivore-count");
  const predatorCount = document.querySelector("#eco-predator-count");
  const controls = [
    ["startPlants", "#eco-start-plants", "#eco-start-plants-value"],
    ["startHerbivores", "#eco-start-herbivores", "#eco-start-herbivores-value"],
    ["startPredators", "#eco-start-predators", "#eco-start-predators-value"],
    ["plantSpawn", "#eco-plant-spawn", "#eco-plant-spawn-value"],
    ["herbivoreSpeed", "#eco-herbivore-speed", "#eco-herbivore-speed-value"],
    ["herbivoreFear", "#eco-herbivore-fear", "#eco-herbivore-fear-value"],
    ["herbivoreFeed", "#eco-herbivore-feed", "#eco-herbivore-feed-value"],
    ["herbivoreRepro", "#eco-herbivore-repro", "#eco-herbivore-repro-value"],
    ["predatorSpeed", "#eco-predator-speed", "#eco-predator-speed-value"],
    ["predatorStamina", "#eco-predator-stamina", "#eco-predator-stamina-value"],
    ["predatorFeed", "#eco-predator-feed", "#eco-predator-feed-value"],
    ["predatorRepro", "#eco-predator-repro", "#eco-predator-repro-value"]
  ].map(([key, inputSelector, outputSelector]) => ({
    key,
    input: document.querySelector(inputSelector),
    output: document.querySelector(outputSelector)
  }));
  const colors = {
    plant: "#52a85f",
    herbivore: "#2f7ed8",
    predator: "#d7564a"
  };
  const settings = {};
  const world = { width: canvas.width, height: canvas.height };
  const caps = { plants: 700, herbivores: 220, predators: 120 };
  const graphSampleSeconds = 0.5;
  const graphMaxSamples = 3600;
  let routeActive = false;
  let running = true;
  let animationFrame = 0;
  let lastTime = 0;
  let elapsedTime = 0;
  let simulationEnded = false;
  let plantSpawnCarry = 0;
  let graphSampleCarry = 0;
  let graphDirty = true;
  let populationHistory = [];
  let organisms = emptyOrganisms();

  function emptyOrganisms() {
    return { plants: [], herbivores: [], predators: [] };
  }

  function readSettings() {
    controls.forEach(({ key, input, output }) => {
      const value = Number(input.value);
      settings[key] = value;
      output.textContent = Number.isInteger(value) ? String(value) : value.toFixed(1);
    });
  }

  function randomPoint(margin = 10) {
    return {
      x: margin + Math.random() * (world.width - margin * 2),
      y: margin + Math.random() * (world.height - margin * 2)
    };
  }

  function randomDirection() {
    const angle = Math.random() * Math.PI * 2;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }

  function spawnPlant(point = randomPoint(8)) {
    if (organisms.plants.length >= caps.plants) {
      return;
    }
    organisms.plants.push({
      ...point,
      radius: 2.2 + Math.random() * 0.8,
      maxRadius: 5.2 + Math.random() * 1.4,
      growthRate: 0.08 + Math.random() * 0.08,
      age: 0
    });
  }

  function createAnimal(type, point = randomPoint(18)) {
    const direction = randomDirection();
    return {
      ...point,
      type,
      radius: type === "predator" ? 5.4 : 4,
      energy: 68 + Math.random() * 24,
      fedAge: Math.random() * feedNeed(type) * 0.45,
      reproCooldown: Math.random() * reproductionCooldown(type),
      mateDrive: 0,
      stamina: 1,
      exhausted: false,
      fleeing: false,
      mating: false,
      chasing: false,
      wanderTimer: 0,
      vx: direction.x,
      vy: direction.y
    };
  }

  function spawnAnimal(type, point = randomPoint(18)) {
    const list = type === "predator" ? organisms.predators : organisms.herbivores;
    const cap = type === "predator" ? caps.predators : caps.herbivores;
    if (list.length >= cap) {
      return;
    }
    list.push(createAnimal(type, point));
  }

  function seed() {
    readSettings();
    organisms = emptyOrganisms();
    plantSpawnCarry = 0;
    graphSampleCarry = 0;
    graphDirty = true;
    populationHistory = [];
    elapsedTime = 0;
    simulationEnded = false;
    for (let index = 0; index < settings.startPlants; index += 1) {
      spawnPlant();
    }
    for (let index = 0; index < settings.startHerbivores; index += 1) {
      spawnAnimal("herbivore");
    }
    for (let index = 0; index < settings.startPredators; index += 1) {
      spawnAnimal("predator");
    }
    running = hasAnimals();
    simulationEnded = !running;
    recordPopulationSample();
    updateActionButton();
    updateTimer();
    updateCounts();
    draw();
    startLoop();
  }

  function hasAnimals() {
    return organisms.herbivores.length + organisms.predators.length > 0;
  }

  function distanceSquared(left, right) {
    const dx = left.x - right.x;
    const dy = left.y - right.y;
    return dx * dx + dy * dy;
  }

  function nearest(source, candidates, maxDistance) {
    const maxSquared = maxDistance * maxDistance;
    let best = null;
    let bestDistance = maxSquared;
    candidates.forEach((candidate) => {
      const distance = distanceSquared(source, candidate);
      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    });
    return best;
  }

  function feedNeed(type) {
    return type === "predator" ? settings.predatorFeed : settings.herbivoreFeed;
  }

  function movementSpeed(type) {
    return type === "predator" ? settings.predatorSpeed : settings.herbivoreSpeed;
  }

  function reproductionCooldown(type) {
    return type === "predator" ? settings.predatorRepro : settings.herbivoreRepro;
  }

  function steerToward(animal, target, strength = 0.08) {
    const dx = target.x - animal.x;
    const dy = target.y - animal.y;
    const length = Math.hypot(dx, dy) || 1;
    animal.vx += (dx / length) * strength;
    animal.vy += (dy / length) * strength;
  }

  function steerAway(animal, threat, strength = 0.18) {
    const dx = animal.x - threat.x;
    const dy = animal.y - threat.y;
    const length = Math.hypot(dx, dy) || 1;
    animal.vx += (dx / length) * strength;
    animal.vy += (dy / length) * strength;
  }

  function restoreEnergy(animal, type, amount) {
    animal.energy = Math.min(100, animal.energy + amount);
    animal.fedAge = 0;
    animal.mateDrive = 1;
    animal.reproCooldown = Math.min(animal.reproCooldown, reproductionCooldown(type) * 0.18);
  }

  function drainEnergy(animal, type, delta, multiplier = 1) {
    const baseDrain = 100 / Math.max(1, feedNeed(type));
    animal.energy -= baseDrain * multiplier * delta;
    animal.fedAge += delta;
    animal.mateDrive = Math.max(0, animal.mateDrive - delta / Math.max(2.5, feedNeed(type) * 0.55));
    if (animal.energy < 42) {
      animal.mateDrive = 0;
    }
  }

  function foodDrive(animal) {
    return Math.max(0, Math.min(1, (78 - animal.energy) / 34));
  }

  function shouldSeekFood(animal, type) {
    return animal.energy < 44
      || foodDrive(animal) >= Math.max(0.18, animal.mateDrive * 0.95)
      || !recentlyFed(animal, type);
  }

  function shouldEat(animal, type) {
    return shouldSeekFood(animal, type) && (!animal.mating || animal.energy < 50);
  }

  function recentlyFed(animal, type) {
    return animal.fedAge <= feedNeed(type) * 0.7;
  }

  function wantsMate(animal, type) {
    return animal.mateDrive > 0.12
      && animal.energy >= 58
      && recentlyFed(animal, type)
      && !shouldSeekFood(animal, type)
      && animal.reproCooldown <= reproductionCooldown(type) * 0.8;
  }

  function nearestMate(source, type, maxDistance) {
    const list = type === "predator" ? organisms.predators : organisms.herbivores;
    const maxSquared = maxDistance * maxDistance;
    let best = null;
    let bestDistance = maxSquared;
    list.forEach((candidate) => {
      if (candidate === source || !wantsMate(candidate, type)) {
        return;
      }
      const distance = distanceSquared(source, candidate);
      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    });
    return best;
  }

  function canReproduce(animal, type) {
    return animal.reproCooldown <= 0
      && animal.energy >= 64
      && recentlyFed(animal, type);
  }

  function predatorPlantSlowdown(animal) {
    let coverHits = 0;
    for (const plant of organisms.plants) {
      const coverRadius = animal.radius + plant.radius + 8;
      if (distanceSquared(animal, plant) <= coverRadius ** 2) {
        coverHits += 1;
        if (coverHits >= 3) {
          break;
        }
      }
    }
    return coverHits === 0 ? 1 : Math.max(0.46, 1 - coverHits * 0.18);
  }

  function wander(animal, delta) {
    animal.wanderTimer -= delta;
    if (animal.wanderTimer <= 0) {
      const direction = randomDirection();
      animal.vx += direction.x * 0.8;
      animal.vy += direction.y * 0.8;
      animal.wanderTimer = 0.7 + Math.random() * 1.6;
    }
  }

  function normalizeVelocity(animal) {
    const length = Math.hypot(animal.vx, animal.vy) || 1;
    animal.vx /= length;
    animal.vy /= length;
  }

  function containAnimal(animal) {
    if (animal.x < animal.radius) {
      animal.x = animal.radius;
      animal.vx = Math.abs(animal.vx);
    }
    if (animal.x > world.width - animal.radius) {
      animal.x = world.width - animal.radius;
      animal.vx = -Math.abs(animal.vx);
    }
    if (animal.y < animal.radius) {
      animal.y = animal.radius;
      animal.vy = Math.abs(animal.vy);
    }
    if (animal.y > world.height - animal.radius) {
      animal.y = world.height - animal.radius;
      animal.vy = -Math.abs(animal.vy);
    }
  }

  function eatPlants(animal) {
    if (!shouldEat(animal, "herbivore")) {
      return;
    }
    const plantIndex = organisms.plants.findIndex((plant) => (
      distanceSquared(animal, plant) < (animal.radius + plant.radius + 2) ** 2
    ));
    if (plantIndex >= 0) {
      organisms.plants.splice(plantIndex, 1);
      restoreEnergy(animal, "herbivore", 54);
    }
  }

  function eatHerbivores(animal) {
    if (!shouldEat(animal, "predator")) {
      return;
    }
    const herbivoreIndex = organisms.herbivores.findIndex((herbivore) => (
      distanceSquared(animal, herbivore) < (animal.radius + herbivore.radius + 2) ** 2
    ));
    if (herbivoreIndex >= 0) {
      organisms.herbivores.splice(herbivoreIndex, 1);
      restoreEnergy(animal, "predator", 70);
    }
  }

  function updateAnimal(animal, type, delta) {
    const seekingFood = shouldSeekFood(animal, type);
    const hungry = animal.energy < 62;
    let target = null;
    let speedMultiplier = seekingFood ? 1.1 : 0.9;
    let energyMultiplier = seekingFood ? 1.08 : 0.82;

    animal.fleeing = false;
    animal.mating = false;
    animal.chasing = false;

    if (type === "herbivore") {
      const threat = nearest(animal, organisms.predators, settings.herbivoreFear);
      if (threat) {
        steerAway(animal, threat, 0.24);
        animal.fleeing = true;
        speedMultiplier = 1.45;
        energyMultiplier = 1.75;
      } else {
        const mate = !seekingFood && wantsMate(animal, type) ? nearestMate(animal, type, 230) : null;
        if (mate) {
          target = mate;
          animal.mating = true;
          speedMultiplier = 1.26;
          energyMultiplier = 1.02;
        } else if (seekingFood) {
          target = nearest(animal, organisms.plants, hungry ? 190 : 115);
        }
      }
    } else {
      if (animal.exhausted) {
        animal.stamina = Math.min(1, animal.stamina + delta / Math.max(1, settings.predatorStamina * 1.8));
        if (animal.stamina >= 0.68) {
          animal.exhausted = false;
        }
      } else {
        const mate = !seekingFood && wantsMate(animal, type) ? nearestMate(animal, type, 250) : null;
        if (mate) {
          target = mate;
          animal.mating = true;
          speedMultiplier = 1.12;
          energyMultiplier = 0.92;
          animal.stamina = Math.min(1, animal.stamina + delta / Math.max(1, settings.predatorStamina * 2));
        } else if (seekingFood) {
          target = nearest(animal, organisms.herbivores, hungry ? 230 : 130);
        }
        if (target) {
          if (!animal.mating) {
            animal.chasing = true;
            animal.stamina -= delta / Math.max(1, settings.predatorStamina);
            if (animal.stamina <= 0) {
              animal.stamina = 0;
              animal.exhausted = true;
              animal.chasing = false;
              target = null;
            }
          }
        } else {
          animal.stamina = Math.min(1, animal.stamina + delta / Math.max(1, settings.predatorStamina * 2.2));
        }
      }

      if (animal.exhausted) {
        speedMultiplier = 0.58;
        energyMultiplier = 0.62;
      } else if (animal.chasing) {
        speedMultiplier = 1.22;
        energyMultiplier = 1.7;
      }

      const coverSlowdown = predatorPlantSlowdown(animal);
      if (coverSlowdown < 1) {
        speedMultiplier *= coverSlowdown;
        energyMultiplier *= 1 + (1 - coverSlowdown) * 0.35;
      }
    }

    if (target) {
      steerToward(animal, target, animal.mating ? 0.22 : hungry || animal.chasing ? 0.18 : 0.08);
    } else {
      wander(animal, delta);
    }

    drainEnergy(animal, type, delta, energyMultiplier);
    animal.reproCooldown = Math.max(0, animal.reproCooldown - delta);
    normalizeVelocity(animal);
    const speed = movementSpeed(type) * speedMultiplier;
    animal.x += animal.vx * speed * delta;
    animal.y += animal.vy * speed * delta;
    containAnimal(animal);

    if (type === "predator") {
      eatHerbivores(animal);
    } else {
      eatPlants(animal);
    }
  }

  function removeStarved(type) {
    const list = type === "predator" ? organisms.predators : organisms.herbivores;
    const survivors = list.filter((animal) => animal.energy > 0);
    if (type === "predator") {
      organisms.predators = survivors;
    } else {
      organisms.herbivores = survivors;
    }
  }

  function reproduce(type) {
    const list = type === "predator" ? organisms.predators : organisms.herbivores;
    const cap = type === "predator" ? caps.predators : caps.herbivores;
    const newborns = [];
    const cooldown = reproductionCooldown(type);

    for (let leftIndex = 0; leftIndex < list.length; leftIndex += 1) {
      const left = list[leftIndex];
      if (!canReproduce(left, type)) {
        continue;
      }
      for (let rightIndex = leftIndex + 1; rightIndex < list.length; rightIndex += 1) {
        const right = list[rightIndex];
        if (!canReproduce(right, type)) {
          continue;
        }
        if (distanceSquared(left, right) > (left.radius + right.radius + 9) ** 2) {
          continue;
        }
        if (list.length + newborns.length >= cap) {
          return;
        }
        const point = {
          x: (left.x + right.x) / 2 + (Math.random() - 0.5) * 16,
          y: (left.y + right.y) / 2 + (Math.random() - 0.5) * 16
        };
        const newborn = createAnimal(type, point);
        newborn.energy = 58;
        newborn.fedAge = feedNeed(type) * 0.25;
        newborn.mateDrive = 0;
        newborn.reproCooldown = cooldown;
        newborns.push(newborn);
        left.energy -= type === "predator" ? 28 : 22;
        right.energy -= type === "predator" ? 28 : 22;
        left.reproCooldown = cooldown;
        right.reproCooldown = cooldown;
        break;
      }
    }

    list.push(...newborns);
  }

  function plantGrowthRate() {
    const density = organisms.plants.length / caps.plants;
    const openSpace = Math.max(0, 1 - density);
    return settings.plantSpawn * Math.sqrt(openSpace);
  }

  function spawnPlants(delta) {
    plantSpawnCarry += plantGrowthRate() * delta;
    while (plantSpawnCarry >= 1) {
      spawnPlant();
      plantSpawnCarry -= 1;
    }
  }

  function updatePlant(plant, delta) {
    plant.age += delta;
    plant.radius = Math.min(plant.maxRadius, plant.radius + plant.growthRate * delta);
  }

  function update(delta) {
    readSettings();
    elapsedTime += delta;
    spawnPlants(delta);
    organisms.plants.forEach((plant) => updatePlant(plant, delta));
    organisms.herbivores.forEach((animal) => updateAnimal(animal, "herbivore", delta));
    organisms.predators.forEach((animal) => updateAnimal(animal, "predator", delta));
    removeStarved("herbivore");
    removeStarved("predator");
    reproduce("herbivore");
    reproduce("predator");
    finishIfExtinct();
    capturePopulationHistory(delta);
    updateTimer();
    updateCounts();
  }

  function updateCounts() {
    plantCount.textContent = organisms.plants.length;
    herbivoreCount.textContent = organisms.herbivores.length;
    predatorCount.textContent = organisms.predators.length;
  }

  function formatElapsed(seconds) {
    const totalSeconds = Math.floor(seconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const secondsPart = String(totalSeconds % 60).padStart(2, "0");
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${secondsPart}`;
    }
    return `${minutes}:${secondsPart}`;
  }

  function updateTimer() {
    timerValue.textContent = formatElapsed(elapsedTime);
  }

  function capturePopulationHistory(delta) {
    graphSampleCarry += delta;
    while (graphSampleCarry >= graphSampleSeconds) {
      recordPopulationSample();
      graphSampleCarry -= graphSampleSeconds;
    }
  }

  function recordPopulationSample() {
    populationHistory.push({
      time: elapsedTime,
      plants: organisms.plants.length,
      herbivores: organisms.herbivores.length,
      predators: organisms.predators.length
    });
    graphDirty = true;
    if (populationHistory.length > graphMaxSamples) {
      populationHistory = populationHistory.slice(-graphMaxSamples);
    }
  }

  function finishIfExtinct() {
    if (hasAnimals()) {
      return;
    }
    const latestSample = populationHistory[populationHistory.length - 1];
    if (!latestSample || latestSample.time !== elapsedTime) {
      recordPopulationSample();
      graphSampleCarry = 0;
    }
    running = false;
    simulationEnded = true;
    updateActionButton();
  }

  function drawBackground() {
    context.fillStyle = "#f3f8f2";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "rgba(36, 50, 74, 0.055)";
    context.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 48) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, canvas.height);
      context.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 48) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(canvas.width, y);
      context.stroke();
    }
  }

  function drawDot(item, color, radius) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(item.x, item.y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawGraphLine(points, key, color, maxValue, bounds) {
    if (points.length < 2) {
      return;
    }
    graphContext.strokeStyle = color;
    graphContext.lineWidth = 3;
    graphContext.lineJoin = "round";
    graphContext.lineCap = "round";
    graphContext.beginPath();
    points.forEach((point, index) => {
      const x = bounds.left + (index / (points.length - 1)) * bounds.width;
      const y = bounds.top + bounds.height - (point[key] / maxValue) * bounds.height;
      if (index === 0) {
        graphContext.moveTo(x, y);
      } else {
        graphContext.lineTo(x, y);
      }
    });
    graphContext.stroke();
  }

  function drawPopulationGraph() {
    if (!graphDirty) {
      return;
    }
    const width = graphCanvas.width;
    const height = graphCanvas.height;
    const bounds = { left: 46, top: 18, width: width - 66, height: height - 48 };
    let maxValue = 10;
    populationHistory.forEach((point) => {
      maxValue = Math.max(maxValue, point.plants, point.herbivores, point.predators);
    });

    graphContext.clearRect(0, 0, width, height);
    graphContext.fillStyle = "#f8fbf6";
    graphContext.fillRect(0, 0, width, height);
    graphContext.strokeStyle = "rgba(36, 50, 74, 0.09)";
    graphContext.lineWidth = 1;
    for (let index = 0; index <= 4; index += 1) {
      const y = bounds.top + (bounds.height / 4) * index;
      graphContext.beginPath();
      graphContext.moveTo(bounds.left, y);
      graphContext.lineTo(bounds.left + bounds.width, y);
      graphContext.stroke();
    }
    for (let index = 0; index <= 6; index += 1) {
      const x = bounds.left + (bounds.width / 6) * index;
      graphContext.beginPath();
      graphContext.moveTo(x, bounds.top);
      graphContext.lineTo(x, bounds.top + bounds.height);
      graphContext.stroke();
    }

    graphContext.fillStyle = "rgba(23, 32, 47, 0.58)";
    graphContext.font = "700 18px Inter, Arial, sans-serif";
    graphContext.textAlign = "right";
    graphContext.textBaseline = "middle";
    graphContext.fillText(String(maxValue), bounds.left - 10, bounds.top + 2);
    graphContext.fillText("0", bounds.left - 10, bounds.top + bounds.height);
    graphContext.textAlign = "left";
    graphContext.textBaseline = "alphabetic";
    graphContext.fillText(formatElapsed(populationHistory[0] ? populationHistory[0].time : 0), bounds.left, height - 14);
    graphContext.textAlign = "right";
    const latestSample = populationHistory[populationHistory.length - 1];
    graphContext.fillText(formatElapsed(latestSample ? latestSample.time : elapsedTime), bounds.left + bounds.width, height - 14);

    drawGraphLine(populationHistory, "plants", colors.plant, maxValue, bounds);
    drawGraphLine(populationHistory, "herbivores", colors.herbivore, maxValue, bounds);
    drawGraphLine(populationHistory, "predators", colors.predator, maxValue, bounds);
    graphDirty = false;
  }

  function draw() {
    drawBackground();
    organisms.plants.forEach((plant) => drawDot(plant, colors.plant, plant.radius));
    organisms.herbivores.forEach((animal) => drawDot(animal, colors.herbivore, animal.radius));
    organisms.predators.forEach((animal) => drawDot(animal, colors.predator, animal.radius + 1.1));
    drawPopulationGraph();
    updateCounts();
  }

  function updateActionButton() {
    if (simulationEnded) {
      const labelNode = document.createElement("span");
      labelNode.className = "button-label";
      labelNode.textContent = "Ended";
      actionButton.replaceChildren(labelNode);
      actionButton.setAttribute("aria-label", "Simulation ended; reseed Eco to start again");
      actionButton.disabled = true;
      return;
    }
    actionButton.disabled = false;
    setShortcutLabel(actionButton, running ? "Pause" : "Run", "Space", running ? "Pause simulation" : "Run simulation");
  }

  function toggleRunning() {
    if (simulationEnded) {
      return;
    }
    running = !running;
    updateActionButton();
    if (running) {
      startLoop();
    }
  }

  function startLoop() {
    if (!routeActive || animationFrame) {
      return;
    }
    lastTime = performance.now();
    animationFrame = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    }
  }

  function loop(time) {
    animationFrame = 0;
    const delta = Math.min(0.05, (time - lastTime) / 1000 || 0);
    lastTime = time;
    if (running) {
      update(delta);
    }
    draw();
    if (routeActive && running) {
      animationFrame = requestAnimationFrame(loop);
    }
  }

  controls.forEach(({ input }) => {
    input.addEventListener("input", readSettings);
  });
  actionButton.addEventListener("click", toggleRunning);
  reseedButton.addEventListener("click", seed);
  document.addEventListener("keydown", (event) => {
    if (!routes.get("ecosystem").classList.contains("active-view")) {
      return;
    }
    const target = event.target;
    const isTextInput = target instanceof HTMLElement
      && (target.matches("input, textarea, select") || target.isContentEditable);
    const isNativeButtonKey = target instanceof HTMLElement
      && target.closest("button")
      && (event.key === " " || event.key === "Enter");
    if (isTextInput || isNativeButtonKey) {
      return;
    }

    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      toggleRunning();
    }
    if (event.key.toLocaleLowerCase() === "r" && !event.repeat) {
      event.preventDefault();
      seed();
    }
  });

  readSettings();
  setShortcutLabel(reseedButton, "Reseed", "R", "Reseed Eco");
  seed();
  updateActionButton();

  return {
    draw,
    setRouteActive(isActive) {
      routeActive = isActive;
      if (routeActive) {
        draw();
        if (running) {
          startLoop();
        }
      } else {
        stopLoop();
      }
    }
  };
})();

const katchFraze = (() => {
  const view = document.querySelector("#katchfraze-view");
  const wakeLock = createScreenWakeLock(document, navigator, view.querySelector("#katchfraze-wake-status"));
  const storageKey = "ericensen-katchfraze-v1";
  const legacyStorageKey = "ericensen-quickclues-v1";
  const roundSeconds = 90;
  const categories = [
    { id: "food", label: "Food" },
    { id: "famousPeople", label: "Famous people" },
    { id: "geography", label: "Geography" },
    { id: "animals", label: "Animals" },
    { id: "movies", label: "Popular movies" }
  ];
  const elements = {
    teamButtons: [
      document.querySelector("#katchfraze-team-one"),
      document.querySelector("#katchfraze-team-two")
    ],
    scoreValues: [
      document.querySelector("#katchfraze-score-one"),
      document.querySelector("#katchfraze-score-two")
    ],
    previousCategory: document.querySelector("#katchfraze-category-previous"),
    nextCategory: document.querySelector("#katchfraze-category-next"),
    categoryValue: document.querySelector("#katchfraze-category-value"),
    categoryCount: document.querySelector("#katchfraze-category-count"),
    clock: document.querySelector("#katchfraze-clock"),
    clockProgress: document.querySelector("#katchfraze-clock-progress"),
    time: document.querySelector("#katchfraze-time"),
    clockLabel: document.querySelector("#katchfraze-clock-label"),
    roundLabel: document.querySelector("#katchfraze-round-label"),
    word: document.querySelector("#katchfraze-word"),
    roundScore: document.querySelector("#katchfraze-round-score"),
    nextWord: document.querySelector("#katchfraze-next-word"),
    close: document.querySelector("#katchfraze-close"),
    status: document.querySelector("#katchfraze-status"),
    reset: document.querySelector("#katchfraze-reset")
  };
  const state = {
    categoryIndex: 0,
    scores: [0, 0],
    wordsShown: 0,
    running: false,
    endAt: 0,
    timerId: 0,
    nextBeepAt: 0,
    nativeFullscreen: false,
    loadToken: 0
  };
  const wordCache = new Map();
  const decks = new Map();
  let audioContext;

  function loadState() {
    try {
      const current = localStorage.getItem(storageKey);
      const legacy = current === null ? localStorage.getItem(legacyStorageKey) : null;
      const saved = JSON.parse(current ?? legacy ?? "{}");
      if (Array.isArray(saved.scores) && saved.scores.length === 2) {
        state.scores = saved.scores.map((score) => Math.max(0, Number(score) || 0));
      }
      if (Number.isInteger(saved.categoryIndex)) {
        state.categoryIndex = ((saved.categoryIndex % categories.length) + categories.length) % categories.length;
      }
      if (legacy !== null) {
        saveState();
      }
    } catch {
      // Start fresh if saved game data is unavailable.
    }
  }

  function saveState() {
    localStorage.setItem(storageKey, JSON.stringify({
      scores: state.scores,
      categoryIndex: state.categoryIndex
    }));
  }

  function shuffle(values) {
    const copy = [...values];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
    }
    return copy;
  }

  async function getWords(category) {
    if (wordCache.has(category.id)) {
      return wordCache.get(category.id);
    }
    let words;
    if (category.id === "famousPeople") {
      const response = await fetch("./data/celebrities.json");
      if (!response.ok) throw new Error("Celebrity deck could not be loaded.");
      const data = await response.json();
      words = data.celebrities.slice(0, 300).map((person) => person.name);
    } else {
      words = katchFrazeWords[category.id];
    }
    wordCache.set(category.id, words);
    return words;
  }

  function renderScoreboard() {
    elements.scoreValues.forEach((element, index) => {
      element.textContent = state.scores[index];
    });
    elements.clockLabel.textContent = state.running ? "Time left" : "Start round";
  }

  async function renderCategory() {
    const token = ++state.loadToken;
    const category = categories[state.categoryIndex];
    elements.categoryValue.textContent = category.label;
    elements.categoryCount.textContent = "Loading clues";
    elements.clock.disabled = true;
    try {
      const words = await getWords(category);
      if (token !== state.loadToken) return;
      elements.categoryCount.textContent = `${words.length} clues`;
      if (!state.running) elements.word.textContent = category.label;
      elements.clock.disabled = false;
    } catch {
      if (token !== state.loadToken) return;
      elements.categoryCount.textContent = "Deck unavailable";
      elements.status.textContent = "This clue deck could not be loaded. Try another category.";
      elements.clock.disabled = true;
    }
  }

  function setCategory(offset) {
    if (state.running) return;
    state.categoryIndex = (state.categoryIndex + offset + categories.length) % categories.length;
    saveState();
    renderCategory();
  }

  function drawWord() {
    const category = categories[state.categoryIndex];
    const words = wordCache.get(category.id);
    let deck = decks.get(category.id);
    if (!deck?.length) {
      deck = shuffle(words);
      decks.set(category.id, deck);
    }
    elements.word.textContent = deck.pop();
  }

  function formatTime(seconds) {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function renderWordsShown() {
    const noun = state.wordsShown === 1 ? "word" : "words";
    elements.roundScore.textContent = `${state.wordsShown} ${noun} shown`;
  }

  function enableAudio() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audioContext ||= new Audio();
      if (audioContext.state !== "running") audioContext.resume().catch(() => {});
    } catch {
      // Silent play is available when the browser blocks audio.
    }
  }

  function playTimerSound(buzz = false) {
    if (audioContext?.state !== "running") return;
    const start = audioContext.currentTime;
    const end = start + (buzz ? 0.55 : 0.075);
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    tone.type = buzz ? "sawtooth" : "sine";
    tone.frequency.value = buzz ? 145 : 880;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(buzz ? 0.12 : 0.2, start + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(volume).connect(audioContext.destination);
    tone.onended = () => {
      tone.disconnect();
      volume.disconnect();
    };
    tone.start(start);
    tone.stop(end);
  }

  function updateTimer() {
    const now = performance.now();
    const millisecondsLeft = Math.max(0, state.endAt - now);
    const secondsLeft = Math.ceil(millisecondsLeft / 1000);
    elements.time.textContent = formatTime(secondsLeft);
    const elapsedRatio = 1 - millisecondsLeft / (roundSeconds * 1000);
    elements.clockProgress.style.strokeDashoffset = String(Math.max(0, Math.min(100, elapsedRatio * 100)));
    if (millisecondsLeft <= 0) {
      finishRound(false);
      return;
    }
    void wakeLock.refresh();
    if (now >= state.nextBeepAt) {
      playTimerSound();
      state.nextBeepAt = now + 160 + 1840 * (1 - elapsedRatio) ** 1.5;
    }
  }

  function setRoundControls(running) {
    elements.nextWord.disabled = !running;
    elements.close.hidden = !running;
    elements.clock.disabled = running;
    elements.previousCategory.disabled = running;
    elements.nextCategory.disabled = running;
    elements.reset.disabled = running;
  }

  function startRound() {
    if (state.running || !wordCache.get(categories[state.categoryIndex].id)?.length) return;
    enableAudio();
    state.running = true;
    state.wordsShown = 1;
    state.nextBeepAt = performance.now() + 500;
    state.endAt = performance.now() + roundSeconds * 1000;
    void wakeLock.start();
    elements.roundLabel.textContent = "Round in progress";
    renderWordsShown();
    setRoundControls(true);
    renderScoreboard();
    document.body.classList.add("katchfraze-playing");
    view.requestFullscreen?.({ navigationUI: "hide" }).then(() => {
      if (!state.running && document.fullscreenElement === view) {
        return document.exitFullscreen();
      }
    }).catch(() => {});
    drawWord();
    updateTimer();
    state.timerId = window.setInterval(updateTimer, 50);
    elements.nextWord.focus({ preventScroll: true });
  }

  function advanceWord() {
    if (!state.running) return;
    if (performance.now() >= state.endAt) {
      finishRound(false);
      return;
    }
    drawWord();
    state.wordsShown += 1;
    renderWordsShown();
  }

  function finishRound(endedEarly) {
    if (!state.running) return;
    window.clearInterval(state.timerId);
    state.running = false;
    wakeLock.stop();
    state.timerId = 0;
    document.body.classList.remove("katchfraze-playing");
    elements.time.textContent = formatTime(roundSeconds);
    elements.clockProgress.style.strokeDashoffset = "0";
    elements.roundLabel.textContent = endedEarly ? "Round ended" : "Time";
    elements.word.textContent = `${state.wordsShown} words shown`;
    elements.status.textContent = "Round over. Add team points manually, then start another round.";
    if (!endedEarly) {
      playTimerSound(true);
      navigator.vibrate?.([180, 80, 180]);
    }
    if (document.fullscreenElement === view) document.exitFullscreen().catch(() => {});
    setRoundControls(false);
    renderScoreboard();
  }

  function addPoint(index) {
    state.scores[index] += 1;
    saveState();
    renderScoreboard();
    elements.status.textContent = `Point added to Team ${index + 1}.`;
  }

  function resetScores() {
    if (state.running || !window.confirm("Reset both Katch Fraze team scores?")) return;
    state.scores = [0, 0];
    state.wordsShown = 0;
    saveState();
    renderScoreboard();
    renderWordsShown();
    elements.status.textContent = "Both team scores are back to zero.";
  }

  elements.previousCategory.addEventListener("click", () => setCategory(-1));
  elements.nextCategory.addEventListener("click", () => setCategory(1));
  elements.teamButtons.forEach((button, index) => button.addEventListener("click", () => addPoint(index)));
  elements.clock.addEventListener("click", startRound);
  elements.nextWord.addEventListener("click", advanceWord);
  elements.close.addEventListener("click", () => {
    finishRound(true);
    elements.clock.focus({ preventScroll: true });
  });
  elements.reset.addEventListener("click", resetScores);

  document.addEventListener("fullscreenchange", () => {
    const wasFullscreen = state.nativeFullscreen;
    state.nativeFullscreen = document.fullscreenElement === view;
    if (wasFullscreen && !state.nativeFullscreen) finishRound(true);
  });

  loadState();
  renderScoreboard();
  renderWordsShown();
  setRoundControls(false);
  renderCategory();

  return {
    setRouteActive(active) {
      if (!active && state.running) finishRound(true);
    }
  };
})();

const bogle = setupBogle(routes.get("bogle"));

const starHopper = (() => {
  const canvas = document.querySelector("#starhopper-canvas");
  const context = canvas.getContext("2d");
  const overlay = document.querySelector("#starhopper-overlay");
  const overlayTitle = document.querySelector("#starhopper-overlay-title");
  const overlaySubtitle = document.querySelector("#starhopper-overlay-subtitle");
  const actionButton = document.querySelector("#starhopper-action-button");
  const restartButton = document.querySelector("#starhopper-restart-button");
  const pogoButton = document.querySelector('[data-star-control="pogo"]');
  const scoreValue = document.querySelector("#starhopper-score-value");
  const crystalValue = document.querySelector("#starhopper-crystal-value");
  const healthValue = document.querySelector("#starhopper-health-value");
  const bestValue = document.querySelector("#starhopper-best-value");
  const statusValue = document.querySelector("#starhopper-status-value");
  const progressBar = document.querySelector("#starhopper-progress-bar");
  const level = starHopperLevels[0];
  const tileSize = level.tileSize;
  const bestKey = "ericensen-starhopper-best-v1";
  const gravity = 1900;
  const runSpeed = 260;
  const jumpVelocity = -660;
  const pogoBounceVelocities = [-540, -720, -900];
  const pogoSettleVelocities = [-420, -260];
  const zapSpeed = 680;
  const playerWidth = 24;
  const playerHeight = 44;
  const controls = { left: false, right: false };

  let routeActive = false;
  let animationFrame = 0;
  let lastTime = 0;
  let game = createGameState();

  function createGameState() {
    const world = parseLevel(level);
    return {
      ...world,
      mode: "ready",
      score: 0,
      health: 3,
      crystalsCollected: 0,
      hasKey: false,
      pogoActive: false,
      pogoBounceCount: 0,
      pogoSettleBounces: 0,
      pogoPulse: 0,
      cameraX: 0,
      time: 0,
      pulses: [],
      particles: [],
      player: {
        x: world.spawn.x,
        y: world.spawn.y,
        vx: 0,
        vy: 0,
        width: playerWidth,
        height: playerHeight,
        facing: 1,
        grounded: false,
        coyote: 0,
        invulnerable: 0,
        zapCooldown: 0
      }
    };
  }

  function parseLevel(levelData) {
    const solids = [];
    const hazards = [];
    const crystals = [];
    const enemies = [];
    let spawn = { x: tileSize * 2, y: tileSize * 10 };
    let key = null;
    let exit = null;

    levelData.rows.forEach((rowText, rowIndex) => {
      [...rowText].forEach((tile, columnIndex) => {
        const x = columnIndex * tileSize;
        const y = rowIndex * tileSize;
        if (tile === "#") {
          solids.push({
            x,
            y,
            width: tileSize,
            height: tileSize,
            type: tile
          });
        }
        if (tile === "=") {
          solids.push({
            x,
            y: y + 8,
            width: tileSize,
            height: 16,
            type: tile
          });
        }
        if (tile === "^") {
          hazards.push({
            x: x + 3,
            y: y + 10,
            width: tileSize - 6,
            height: tileSize - 10
          });
        }
        if (tile === "*") {
          crystals.push({
            x: x + 9,
            y: y + 8,
            width: 14,
            height: 16,
            collected: false
          });
        }
        if (tile === "P") {
          spawn = { x: x + 4, y: y - playerHeight + tileSize };
        }
        if (tile === "K") {
          key = {
            x: x + 7,
            y: y + 3,
            width: 18,
            height: 26,
            collected: false
          };
        }
        if (tile === "X") {
          exit = {
            x: x - 8,
            y: y - 48,
            width: 48,
            height: 80
          };
        }
        if (tile === "M") {
          enemies.push({
            kind: "crawler",
            x: x + 2,
            y: y + 8,
            width: 28,
            height: 24,
            vx: 48,
            vy: 0,
            originX: x,
            active: true
          });
        }
        if (tile === "D") {
          enemies.push({
            kind: "drifter",
            x: x,
            y: y,
            width: 30,
            height: 28,
            originX: x,
            originY: y,
            phase: columnIndex * 0.4,
            active: true
          });
        }
      });
    });

    return {
      width: levelData.width * tileSize,
      height: levelData.rows.length * tileSize,
      solids,
      hazards,
      crystals,
      enemies,
      spawn,
      key,
      exit
    };
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function rectsOverlap(left, right) {
    return left.x < right.x + right.width
      && left.x + left.width > right.x
      && left.y < right.y + right.height
      && left.y + left.height > right.y;
  }

  function solidAt(rect) {
    return game.solids.find((solid) => rectsOverlap(rect, solid));
  }

  function updateOverlay(title, subtitle, buttonLabel) {
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = subtitle;
    setShortcutLabel(actionButton, buttonLabel, "Enter", `${buttonLabel} Star Hopper`);
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function showOverlay(title, subtitle, buttonLabel) {
    updateOverlay(title, subtitle, buttonLabel);
    overlay.hidden = false;
  }

  function readBest() {
    const saved = Number(localStorage.getItem(bestKey) || "0");
    return Number.isFinite(saved) ? saved : 0;
  }

  function saveBest() {
    if (game.score > readBest()) {
      localStorage.setItem(bestKey, String(game.score));
    }
  }

  function statusLabel() {
    if (game.mode === "won") {
      return "Clear";
    }
    if (game.mode === "over") {
      return "Down";
    }
    if (game.pogoActive) {
      return `Pogo ${Math.min(Math.max(game.pogoBounceCount, 1), 3)}`;
    }
    if (game.hasKey) {
      return "Gate";
    }
    return game.mode === "playing" ? "Run" : "Ready";
  }

  function updateHud() {
    scoreValue.textContent = game.score;
    crystalValue.textContent = `${game.crystalsCollected}/${game.crystals.length}`;
    healthValue.textContent = game.health;
    bestValue.textContent = Math.max(readBest(), game.score);
    statusValue.textContent = statusLabel();
    const progress = clamp((game.player.x / Math.max(1, game.width - canvas.width)) * 100, 0, 100);
    progressBar.style.width = `${progress}%`;
  }

  function updatePogoButton() {
    pogoButton?.setAttribute("aria-pressed", String(game.pogoActive));
  }

  function start() {
    game = createGameState();
    game.mode = "playing";
    controls.left = false;
    controls.right = false;
    updatePogoButton();
    hideOverlay();
    updateHud();
    canvas.focus({ preventScroll: true });
    startLoop();
  }

  function endGame() {
    game.mode = "over";
    saveBest();
    showOverlay("Signal Lost", "Crater Run", "Try Again");
    updateHud();
  }

  function winGame() {
    if (game.mode !== "playing") {
      return;
    }
    game.mode = "won";
    game.score += 500 + game.health * 120;
    saveBest();
    showOverlay("Level Clear", "Crater Run", "Play Again");
    updateHud();
  }

  function resetPlayer() {
    game.player.x = game.spawn.x;
    game.player.y = game.spawn.y;
    game.player.vx = 0;
    game.player.vy = 0;
    game.player.invulnerable = 1.2;
    game.cameraX = 0;
  }

  function damagePlayer() {
    if (game.mode !== "playing" || game.player.invulnerable > 0) {
      return;
    }
    game.health -= 1;
    game.player.vy = -420;
    game.player.vx = -game.player.facing * 180;
    game.player.invulnerable = 1.1;
    if (game.health <= 0) {
      endGame();
      return;
    }
    resetPlayer();
  }

  function jump() {
    if (game.mode !== "playing") {
      return;
    }
    if (game.pogoActive) {
      pogoSpring();
      return;
    }
    if (game.player.grounded || game.player.coyote > 0) {
      game.player.vy = jumpVelocity;
      game.player.grounded = false;
      game.player.coyote = 0;
      sparkle(
        game.player.x + 12,
        game.player.y + game.player.height,
        "#f2d16b",
        5
      );
    }
  }

  function pogoSpring({ settling = false } = {}) {
    if (game.mode !== "playing" || !(game.player.grounded || game.player.coyote > 0)) {
      return;
    }
    const bounceIndex = Math.min(game.pogoBounceCount, pogoBounceVelocities.length - 1);
    const settleIndex = Math.max(0, pogoSettleVelocities.length - game.pogoSettleBounces);
    const velocity = settling
      ? pogoSettleVelocities[Math.min(settleIndex, pogoSettleVelocities.length - 1)]
      : pogoBounceVelocities[bounceIndex];

    game.player.vy = velocity;
    game.player.grounded = false;
    game.player.coyote = 0;
    game.pogoPulse = 1;

    if (settling) {
      game.pogoSettleBounces = Math.max(0, game.pogoSettleBounces - 1);
    } else {
      game.pogoBounceCount += 1;
    }

    sparkle(
      game.player.x + 12,
      game.player.y + game.player.height,
      settling ? "#c8b6ff" : "#b48dff",
      settling ? 5 : 8 + bounceIndex * 2
    );
  }

  function togglePogo() {
    if (game.mode !== "playing") {
      return;
    }
    game.pogoActive = !game.pogoActive;
    if (game.pogoActive) {
      game.pogoSettleBounces = 0;
      pogoSpring();
    } else {
      game.pogoSettleBounces = Math.min(2, game.pogoBounceCount);
      game.pogoBounceCount = 0;
    }
    updatePogoButton();
    updateHud();
    sparkle(game.player.x + 12, game.player.y + game.player.height, "#b48dff", 6);
  }

  function zap() {
    if (game.mode !== "playing" || game.player.zapCooldown > 0) {
      return;
    }
    const x = game.player.facing > 0
      ? game.player.x + game.player.width
      : game.player.x - 12;
    game.pulses.push({
      x,
      y: game.player.y + 18,
      width: 12,
      height: 8,
      vx: game.player.facing * zapSpeed,
      life: 0.9
    });
    game.player.zapCooldown = 0.24;
  }

  function sparkle(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      game.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 130,
        vy: -60 - Math.random() * 130,
        life: 0.35 + Math.random() * 0.35,
        color
      });
    }
  }

  function resolveHorizontal(entity) {
    const hit = solidAt(entity);
    if (!hit) {
      return false;
    }
    if (entity.vx > 0) {
      entity.x = hit.x - entity.width;
    } else if (entity.vx < 0) {
      entity.x = hit.x + hit.width;
    }
    entity.vx = 0;
    return true;
  }

  function resolveVertical(entity) {
    const hit = solidAt(entity);
    if (!hit) {
      return false;
    }
    if (entity.vy > 0) {
      entity.y = hit.y - entity.height;
      entity.grounded = true;
      entity.coyote = 0.1;
    } else if (entity.vy < 0) {
      entity.y = hit.y + hit.height;
    }
    entity.vy = 0;
    return true;
  }

  function updatePlayer(delta) {
    const player = game.player;
    const direction = Number(controls.right) - Number(controls.left);
    player.vx = direction * runSpeed;
    if (direction !== 0) {
      player.facing = direction;
    }
    player.vy += gravity * delta;
    player.zapCooldown = Math.max(0, player.zapCooldown - delta);
    player.invulnerable = Math.max(0, player.invulnerable - delta);
    game.pogoPulse = Math.max(0, game.pogoPulse - delta * 4.8);

    player.x += player.vx * delta;
    resolveHorizontal(player);
    player.x = clamp(player.x, 0, game.width - player.width);

    const wasGrounded = player.grounded;
    const wasFalling = player.vy >= 0;
    player.grounded = false;
    player.y += player.vy * delta;
    resolveVertical(player);
    const landed = player.grounded && (!wasGrounded || wasFalling);
    if (!player.grounded) {
      player.coyote = Math.max(0, player.coyote - delta);
    } else if (landed && game.pogoActive) {
      pogoSpring();
    } else if (landed && game.pogoSettleBounces > 0) {
      pogoSpring({ settling: true });
    } else if (landed) {
      game.pogoBounceCount = 0;
    }

    if (player.y > game.height + 120) {
      damagePlayer();
    }
  }

  function updateEnemies(delta) {
    game.enemies.forEach((enemy) => {
      if (!enemy.active) {
        return;
      }
      if (enemy.kind === "drifter") {
        enemy.x = enemy.originX + Math.sin(game.time * 1.35 + enemy.phase) * 62;
        enemy.y = enemy.originY + Math.sin(game.time * 2.2 + enemy.phase) * 18;
        return;
      }

      enemy.vy += gravity * delta;
      const previousVx = enemy.vx;
      enemy.x += enemy.vx * delta;
      if (resolveHorizontal(enemy)) {
        enemy.vx = -previousVx;
      }
      if (Math.abs(enemy.x - enemy.originX) > 126) {
        enemy.vx = enemy.x > enemy.originX ? -Math.abs(enemy.vx) : Math.abs(enemy.vx);
      }
      enemy.grounded = false;
      enemy.y += enemy.vy * delta;
      resolveVertical(enemy);

      const probeX = enemy.vx > 0 ? enemy.x + enemy.width + 3 : enemy.x - 3;
      const groundProbe = {
        x: probeX,
        y: enemy.y + enemy.height + 4,
        width: 4,
        height: 6
      };
      if (!solidAt(groundProbe)) {
        enemy.vx *= -1;
      }
    });
  }

  function updatePulses(delta) {
    game.pulses.forEach((pulse) => {
      pulse.x += pulse.vx * delta;
      pulse.life -= delta;
      if (solidAt(pulse)) {
        pulse.life = 0;
      }

      game.enemies.forEach((enemy) => {
        if (!enemy.active || pulse.life <= 0 || !rectsOverlap(pulse, enemy)) {
          return;
        }
        enemy.active = false;
        pulse.life = 0;
        game.score += 150;
        sparkle(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, "#8ef0ff", 9);
      });
    });
    game.pulses = game.pulses.filter((pulse) => pulse.life > 0);
  }

  function updateParticles(delta) {
    game.particles.forEach((particle) => {
      particle.life -= delta;
      particle.vy += 420 * delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
    });
    game.particles = game.particles.filter((particle) => particle.life > 0);
  }

  function collectItems() {
    game.crystals.forEach((crystal) => {
      if (crystal.collected || !rectsOverlap(game.player, crystal)) {
        return;
      }
      crystal.collected = true;
      game.crystalsCollected += 1;
      game.score += 50;
      sparkle(crystal.x + 7, crystal.y + 8, "#f2d16b", 8);
    });

    if (game.key && !game.key.collected && rectsOverlap(game.player, game.key)) {
      game.key.collected = true;
      game.hasKey = true;
      game.score += 250;
      sparkle(game.key.x + 9, game.key.y + 13, "#b48dff", 12);
    }
  }

  function checkThreats() {
    if (game.hazards.some((hazard) => rectsOverlap(game.player, hazard))) {
      damagePlayer();
      return;
    }
    if (game.enemies.some((enemy) => enemy.active && rectsOverlap(game.player, enemy))) {
      damagePlayer();
    }
  }

  function checkExit() {
    if (game.exit && game.hasKey && rectsOverlap(game.player, game.exit)) {
      winGame();
    }
  }

  function updateCamera() {
    const target = game.player.x - canvas.width * 0.42;
    game.cameraX += (target - game.cameraX) * 0.12;
    game.cameraX = clamp(game.cameraX, 0, Math.max(0, game.width - canvas.width));
  }

  function update(delta) {
    if (game.mode !== "playing") {
      return;
    }
    game.time += delta;
    updatePlayer(delta);
    updateEnemies(delta);
    updatePulses(delta);
    updateParticles(delta);
    collectItems();
    checkThreats();
    checkExit();
    updateCamera();
    updateHud();
  }

  function startLoop() {
    if (!routeActive || animationFrame) {
      return;
    }
    lastTime = performance.now();
    animationFrame = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    }
  }

  function loop(time) {
    animationFrame = 0;
    const delta = Math.min(0.033, (time - lastTime) / 1000 || 0);
    lastTime = time;
    update(delta);
    draw();
    if (routeActive) {
      animationFrame = requestAnimationFrame(loop);
    }
  }

  function drawBackground() {
    const sky = context.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, "#121a3d");
    sky.addColorStop(0.52, "#263876");
    sky.addColorStop(1, "#5d477e");
    context.fillStyle = sky;
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.fillStyle = "rgba(255, 255, 255, 0.72)";
    for (let index = 0; index < 54; index += 1) {
      const x = (index * 173 - game.cameraX * 0.18) % canvas.width;
      const y = 22 + ((index * 47) % 210);
      const size = index % 7 === 0 ? 3 : 2;
      context.fillRect((x + canvas.width) % canvas.width, y, size, size);
    }

    context.fillStyle = "#e9d77a";
    context.fillRect(760 - game.cameraX * 0.08, 58, 72, 72);
    context.fillStyle = "rgba(255, 255, 255, 0.18)";
    context.fillRect(780 - game.cameraX * 0.08, 74, 16, 16);
    context.fillRect(814 - game.cameraX * 0.08, 100, 10, 10);

    drawParallaxHills("#27375e", 0.24, 326, 84);
    drawParallaxHills("#1e2d48", 0.42, 378, 112);
  }

  function drawParallaxHills(color, speed, baseY, height) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, canvas.height);
    for (let x = -80; x <= canvas.width + 120; x += 120) {
      const worldX = x + (game.cameraX * speed) % 120;
      context.lineTo(worldX, baseY);
      context.lineTo(worldX + 60, baseY - height);
      context.lineTo(worldX + 120, baseY);
    }
    context.lineTo(canvas.width, canvas.height);
    context.closePath();
    context.fill();
  }

  function drawSolid(tile) {
    const x = tile.x;
    const y = tile.y;
    if (tile.type === "=") {
      context.fillStyle = "#f2b45f";
      context.fillRect(x, y, tileSize, 16);
      context.fillStyle = "#ffdc8f";
      context.fillRect(x + 2, y + 1, tileSize - 4, 4);
      context.fillStyle = "#9a5d3d";
      context.fillRect(x, y + 14, tileSize, 4);
      return;
    }

    context.fillStyle = "#704b86";
    context.fillRect(x, y, tileSize, tileSize);
    context.fillStyle = "#9b6fbb";
    context.fillRect(x + 2, y + 2, tileSize - 4, 6);
    context.fillStyle = "#4c355f";
    context.fillRect(x + 5, y + 18, 8, 5);
    context.fillRect(x + 22, y + 12, 5, 9);
  }

  function drawHazard(hazard) {
    context.fillStyle = "#f66b5b";
    context.beginPath();
    context.moveTo(hazard.x - 1, hazard.y + hazard.height);
    context.lineTo(hazard.x + hazard.width / 2, hazard.y);
    context.lineTo(hazard.x + hazard.width + 1, hazard.y + hazard.height);
    context.closePath();
    context.fill();
    context.fillStyle = "#ffd3c2";
    context.fillRect(hazard.x + hazard.width / 2 - 1, hazard.y + 8, 2, 9);
  }

  function drawCrystal(crystal) {
    if (crystal.collected) {
      return;
    }
    const bob = Math.sin(game.time * 5 + crystal.x * 0.02) * 3;
    const x = crystal.x;
    const y = crystal.y + bob;
    context.fillStyle = "#ffe88a";
    context.fillRect(x + 4, y, 6, 4);
    context.fillRect(x + 2, y + 4, 10, 6);
    context.fillRect(x + 5, y + 10, 4, 6);
    context.fillStyle = "#fff8c7";
    context.fillRect(x + 5, y + 3, 3, 3);
  }

  function drawKey() {
    if (!game.key || game.key.collected) {
      return;
    }
    const bob = Math.sin(game.time * 4) * 4;
    const x = game.key.x;
    const y = game.key.y + bob;
    context.fillStyle = "#b48dff";
    context.fillRect(x + 6, y, 6, 22);
    context.fillRect(x, y + 2, 18, 8);
    context.fillStyle = "#f3e8ff";
    context.fillRect(x + 3, y + 4, 5, 3);
    context.fillRect(x + 12, y + 16, 5, 4);
  }

  function drawExit() {
    if (!game.exit) {
      return;
    }
    const x = game.exit.x;
    const y = game.exit.y;
    context.fillStyle = game.hasKey ? "#5ce1c7" : "#556178";
    context.fillRect(x + 4, y + 8, 40, 72);
    context.fillStyle = "#18213f";
    context.fillRect(x + 12, y + 18, 24, 52);
    context.fillStyle = game.hasKey ? "rgba(92, 225, 199, 0.48)" : "rgba(255, 255, 255, 0.16)";
    context.fillRect(x + 16, y + 22, 16, 44);
    context.fillStyle = "#f2d16b";
    context.fillRect(x + 18, y, 12, 12);
  }

  function drawEnemy(enemy) {
    if (!enemy.active) {
      return;
    }
    if (enemy.kind === "drifter") {
      context.fillStyle = "#80e6ff";
      context.fillRect(enemy.x + 5, enemy.y + 7, 20, 14);
      context.fillStyle = "#d5fbff";
      context.fillRect(enemy.x + 9, enemy.y + 10, 5, 4);
      context.fillRect(enemy.x + 18, enemy.y + 10, 5, 4);
      context.fillStyle = "#35507d";
      context.fillRect(enemy.x, enemy.y + 12, 5, 5);
      context.fillRect(enemy.x + 25, enemy.y + 12, 5, 5);
      return;
    }

    context.fillStyle = "#78d45e";
    context.fillRect(enemy.x + 2, enemy.y + 8, 24, 14);
    context.fillStyle = "#b8f49d";
    context.fillRect(enemy.x + 7, enemy.y + 4, 14, 8);
    context.fillStyle = "#20283f";
    context.fillRect(enemy.x + (enemy.vx > 0 ? 19 : 7), enemy.y + 7, 3, 3);
    context.fillStyle = "#4a8e3d";
    context.fillRect(enemy.x + 5, enemy.y + 22, 7, 3);
    context.fillRect(enemy.x + 17, enemy.y + 22, 7, 3);
  }

  function drawPulse(pulse) {
    context.fillStyle = "#8ef0ff";
    context.fillRect(pulse.x, pulse.y, pulse.width, pulse.height);
    context.fillStyle = "#ffffff";
    context.fillRect(pulse.x + 2, pulse.y + 2, pulse.width - 4, 2);
  }

  function drawParticle(particle) {
    context.globalAlpha = clamp(particle.life * 2, 0, 1);
    context.fillStyle = particle.color;
    context.fillRect(particle.x, particle.y, 4, 4);
    context.globalAlpha = 1;
  }

  function drawPlayer() {
    const player = game.player;
    if (player.invulnerable > 0 && Math.floor(game.time * 18) % 2 === 0) {
      return;
    }
    const x = Math.round(player.x);
    const y = Math.round(player.y);
    const faceOffset = player.facing > 0 ? 11 : 4;

    context.fillStyle = "#ffcf6d";
    context.fillRect(x + 4, y + 2, 16, 16);
    context.fillStyle = "#f5f0cf";
    context.fillRect(x + faceOffset, y + 6, 8, 5);
    context.fillStyle = "#17202f";
    context.fillRect(x + faceOffset + (player.facing > 0 ? 5 : 0), y + 8, 2, 2);
    context.fillStyle = "#42d3c7";
    context.fillRect(x + 5, y + 18, 14, 18);
    context.fillStyle = "#2b8f8d";
    context.fillRect(x + 3, y + 22, 4, 12);
    context.fillRect(x + 18, y + 22, 4, 12);
    context.fillStyle = "#fb6f69";
    context.fillRect(x + 2, y + 36, 8, 6);
    context.fillRect(x + 14, y + 36, 8, 6);
    const pogoVisible = game.pogoActive || game.pogoSettleBounces > 0 || game.pogoPulse > 0;
    if (pogoVisible) {
      const springLength = 14 + Math.round((1 - game.pogoPulse) * 9);
      const footY = y + 33 + springLength;
      context.fillStyle = "#f3e8ff";
      context.fillRect(x + 11, y + 27, 3, springLength);
      context.fillStyle = "#b48dff";
      context.fillRect(x + 7, y + 34, 11, 3);
      context.fillRect(x + 8, footY - 4, 9, 3);
      context.fillStyle = "#17202f";
      context.fillRect(x + 5, footY, 15, 4);
    }
  }

  function drawWorld() {
    drawBackground();
    context.save();
    context.translate(-Math.round(game.cameraX), 0);

    const minX = game.cameraX - tileSize;
    const maxX = game.cameraX + canvas.width + tileSize;
    game.solids.forEach((solid) => {
      if (solid.x + solid.width >= minX && solid.x <= maxX) {
        drawSolid(solid);
      }
    });
    game.hazards.forEach((hazard) => {
      if (hazard.x + hazard.width >= minX && hazard.x <= maxX) {
        drawHazard(hazard);
      }
    });
    drawExit();
    game.crystals.forEach(drawCrystal);
    drawKey();
    game.enemies.forEach(drawEnemy);
    game.pulses.forEach(drawPulse);
    game.particles.forEach(drawParticle);
    drawPlayer();
    context.restore();
  }

  function draw() {
    context.imageSmoothingEnabled = false;
    drawWorld();
    updateHud();
  }

  function handleKeyboard(event, isDown) {
    if (!routes.get("starhopper").classList.contains("active-view")) {
      return;
    }
    const target = event.target;
    const isTextInput = target instanceof HTMLElement
      && (target.matches("input, textarea, select") || target.isContentEditable);
    if (isTextInput) {
      return;
    }
    const isNativeButtonKey = target instanceof HTMLElement
      && target.closest("button")
      && (event.key === " " || event.key === "Enter");
    if (isNativeButtonKey) {
      return;
    }

    const key = event.key.toLowerCase();
    if (event.key === "ArrowLeft" || key === "a") {
      event.preventDefault();
      controls.left = isDown;
    }
    if (event.key === "ArrowRight" || key === "d") {
      event.preventDefault();
      controls.right = isDown;
    }
    if (isDown && (event.key === "ArrowUp" || key === "w" || event.key === " ")) {
      event.preventDefault();
      jump();
    }
    if (isDown && key === "c" && !event.repeat) {
      event.preventDefault();
      togglePogo();
    }
    if (isDown && (key === "z" || key === "x" || key === "k")) {
      event.preventDefault();
      zap();
    }
    if (isDown && event.key === "Enter" && game.mode !== "playing") {
      event.preventDefault();
      start();
    }
    if (isDown && key === "r" && !event.repeat) {
      event.preventDefault();
      start();
    }
  }

  function activateStarControl(control) {
    if (control === "left" || control === "right") {
      controls[control] = true;
      window.setTimeout(() => {
        controls[control] = false;
      }, 120);
    }
    if (control === "jump") {
      jump();
    }
    if (control === "pogo") {
      togglePogo();
    }
    if (control === "zap") {
      zap();
    }
  }

  function bindTouchControls() {
    document.querySelectorAll("[data-star-control]").forEach((button) => {
      const control = button.dataset.starControl;
      let ignoreClickUntil = 0;

      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        button.setPointerCapture?.(event.pointerId);
        ignoreClickUntil = performance.now() + 450;
        if (control === "left" || control === "right") {
          controls[control] = true;
          return;
        }
        activateStarControl(control);
      });
      const release = () => {
        if (control === "left" || control === "right") {
          controls[control] = false;
        }
      };
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("pointerleave", release);
      button.addEventListener("lostpointercapture", release);
      button.addEventListener("click", (event) => {
        event.preventDefault();
        if (performance.now() < ignoreClickUntil) {
          return;
        }
        activateStarControl(control);
      });
    });
  }

  actionButton.addEventListener("click", start);
  restartButton.addEventListener("click", start);
  document.addEventListener("keydown", (event) => handleKeyboard(event, true));
  document.addEventListener("keyup", (event) => handleKeyboard(event, false));
  bindTouchControls();
  setShortcutLabel(restartButton, "Restart", "R", "Restart Star Hopper");
  updatePogoButton();
  showOverlay("Star Hopper", "Level 1: Crater Run", "Start");
  updateHud();
  draw();

  return {
    draw,
    setRouteActive(isActive) {
      routeActive = isActive;
      if (routeActive) {
        draw();
        startLoop();
      } else {
        stopLoop();
        controls.left = false;
        controls.right = false;
      }
    }
  };
})();

const tetris = (() => {
  const boardCanvas = document.querySelector("#tetris-board");
  const nextCanvas = document.querySelector("#next-board");
  const fullscreenNextCanvas = document.querySelector("#fullscreen-next-board");
  const boardContext = boardCanvas.getContext("2d");
  const nextContext = nextCanvas.getContext("2d");
  const fullscreenNextContext = fullscreenNextCanvas.getContext("2d");
  const overlay = document.querySelector("#game-overlay");
  const scoreValue = document.querySelector("#score-value");
  const linesValue = document.querySelector("#lines-value");
  const levelValue = document.querySelector("#level-value");
  const fullscreenScoreValue = document.querySelector("#fullscreen-score-value");
  const fullscreenLinesValue = document.querySelector("#fullscreen-lines-value");
  const fullscreenLevelValue = document.querySelector("#fullscreen-level-value");
  const gameActionButton = document.querySelector("#game-action-button");
  const fullscreenActionButton = document.querySelector("#fullscreen-action-button");
  const fullscreenToggleButton = document.querySelector("#fullscreen-toggle-button");
  const actionButtons = [gameActionButton, fullscreenActionButton];
  const gameView = document.querySelector("#blocks-view");
  const gameStage = document.querySelector("#blocks-view .game-stage");
  const finalScorePanel = document.querySelector("#final-score-panel");
  const finalScoreValue = document.querySelector("#final-score-value");
  const scoreForm = document.querySelector("#score-form");
  const playerNameInput = document.querySelector("#player-name-input");
  const leaderboardList = document.querySelector("#leaderboard-list");
  const leaderboardEmpty = document.querySelector("#leaderboard-empty");
  const clearScoresButton = document.querySelector("#clear-scores-button");
  const leaderboardKey = "ericensen-block-stack-leaderboard-v1";
  const playerNameKey = "ericensen-block-stack-player-name-v1";
  const width = 10;
  const height = 20;
  const cell = 30;
  const colors = {
    I: "#2f8f83",
    J: "#31588f",
    L: "#d7564a",
    O: "#e2a82e",
    S: "#6f8a43",
    T: "#8c5fbf",
    Z: "#b6425b"
  };
  const shapes = {
    I: [[1, 1, 1, 1]],
    J: [[1, 0, 0], [1, 1, 1]],
    L: [[0, 0, 1], [1, 1, 1]],
    O: [[1, 1], [1, 1]],
    S: [[0, 1, 1], [1, 1, 0]],
    T: [[0, 1, 0], [1, 1, 1]],
    Z: [[1, 1, 0], [0, 1, 1]]
  };
  let board = createBoard();
  let piece = null;
  let nextPiece = createPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropCounter = 0;
  let lastTime = 0;
  let animationFrame = 0;
  let running = false;
  let paused = false;
  let gameOver = false;
  let routeActive = false;
  let scoreSaved = false;

  function createBoard() {
    return Array.from({ length: height }, () => Array(width).fill(""));
  }

  function createPiece() {
    const keys = Object.keys(shapes);
    const type = keys[Math.floor(Math.random() * keys.length)];
    return {
      type,
      shape: shapes[type].map((row) => [...row]),
      x: Math.floor(width / 2) - 1,
      y: 0
    };
  }

  function updatePlayingClass() {
    const fullscreenActive = document.fullscreenElement === gameView;
    document.body.classList.toggle("blocks-playing", routeActive && running && !gameOver);
    document.body.classList.toggle("blocks-fullscreen-active", fullscreenActive);
    gameView.classList.toggle("fullscreen-active", fullscreenActive);
    updateActionButtons();
    updateFullscreenToggle();
  }

  function setRouteActive(isActive) {
    routeActive = isActive;
    updatePlayingClass();
  }

  function updateActionButtons() {
    const label = !running || gameOver ? "Start" : paused ? "Resume" : "Pause";
    const ariaLabel = label === "Start" ? "Start game" : `${label} game`;
    const shortcut = label === "Start" ? "Enter" : "P / Enter";
    actionButtons.forEach((button) => {
      setShortcutLabel(button, label, shortcut, ariaLabel);
    });
  }

  function updateFullscreenToggle() {
    const fullscreenActive = document.fullscreenElement === gameView;
    const label = fullscreenActive ? "Exit" : "Full";
    const ariaLabel = fullscreenActive ? "Exit fullscreen" : "Enter fullscreen";
    setShortcutLabel(fullscreenToggleButton, label, "F", ariaLabel);
    fullscreenToggleButton.title = `${ariaLabel} (F)`;
  }

  function loadLeaderboard() {
    try {
      const saved = JSON.parse(localStorage.getItem(leaderboardKey) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveLeaderboard(scores) {
    localStorage.setItem(leaderboardKey, JSON.stringify(scores.slice(0, 12)));
  }

  function formatScoreDate(value) {
    return new Date(value).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function renderLeaderboard() {
    const scores = loadLeaderboard().sort((left, right) => right.score - left.score).slice(0, 10);
    leaderboardList.innerHTML = "";
    leaderboardEmpty.hidden = scores.length > 0;
    clearScoresButton.disabled = scores.length === 0;

    scores.forEach((entry, index) => {
      const item = document.createElement("li");
      item.innerHTML = `
        <span class="score-rank">${index + 1}</span>
        <span class="score-player">${escapeHtml(entry.name)}</span>
        <span class="score-date">${formatScoreDate(entry.date)}</span>
        <strong>${entry.score}</strong>
      `;
      leaderboardList.append(item);
    });
  }

  function saveScore(name) {
    if (scoreSaved || score <= 0) {
      return;
    }

    const playerName = normalizeName(name) || "Player";
    const scores = loadLeaderboard();
    scores.push({
      name: playerName,
      date: new Date().toISOString(),
      score,
      lines,
      level
    });
    scores.sort((left, right) => right.score - left.score);
    saveLeaderboard(scores);
    localStorage.setItem(playerNameKey, playerName);
    scoreSaved = true;
    finalScorePanel.hidden = true;
    renderLeaderboard();
  }

  function showFinalScore() {
    finalScoreValue.textContent = score;
    finalScorePanel.hidden = score <= 0 || scoreSaved;
    if (!finalScorePanel.hidden) {
      playerNameInput.value = localStorage.getItem(playerNameKey) || "";
      window.setTimeout(() => playerNameInput.focus(), 50);
    }
  }

  function finishGame() {
    running = false;
    gameOver = true;
    updatePlayingClass();
    overlay.hidden = false;
    overlay.querySelector("strong").textContent = "Game Over";
    overlay.querySelector("span").textContent = "Start again";
    updateActionButtons();
    showFinalScore();
  }

  function enterFullscreen() {
    if (document.fullscreenElement || !gameView.requestFullscreen) {
      document.body.classList.toggle("blocks-fullscreen-unavailable", !gameView.requestFullscreen);
      return;
    }

    gameView.requestFullscreen({ navigationUI: "hide" }).then(() => {
      document.body.classList.remove("blocks-fullscreen-unavailable");
      screen.orientation?.lock?.("portrait").catch(() => {});
    }).catch(() => {
      document.body.classList.add("blocks-fullscreen-unavailable");
    });
  }

  function exitFullscreen() {
    if (document.fullscreenElement === gameView && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement === gameView) {
      exitFullscreen();
      return;
    }
    enterFullscreen();
  }

  function rotate(shape) {
    return shape[0].map((_, column) => shape.map((row) => row[column]).reverse());
  }

  function collides(testPiece = piece) {
    return testPiece.shape.some((row, y) =>
      row.some((value, x) => {
        if (!value) {
          return false;
        }
        const boardX = testPiece.x + x;
        const boardY = testPiece.y + y;
        return boardX < 0 || boardX >= width || boardY >= height || Boolean(board[boardY]?.[boardX]);
      })
    );
  }

  function merge() {
    piece.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value) {
          board[piece.y + y][piece.x + x] = piece.type;
        }
      });
    });
  }

  function clearLines() {
    let cleared = 0;
    board = board.filter((row) => {
      if (row.every(Boolean)) {
        cleared += 1;
        return false;
      }
      return true;
    });

    while (board.length < height) {
      board.unshift(Array(width).fill(""));
    }

    if (cleared) {
      lines += cleared;
      score += [0, 100, 300, 500, 800][cleared] * level;
      level = Math.floor(lines / 8) + 1;
      updateScore();
    }
  }

  function spawn() {
    piece = nextPiece;
    piece.x = Math.floor(width / 2) - Math.ceil(piece.shape[0].length / 2);
    piece.y = 0;
    nextPiece = createPiece();
    drawNext();

    if (collides(piece)) {
      finishGame();
    }
  }

  function drop() {
    if (!piece || paused || !running) {
      return;
    }

    piece.y += 1;
    if (collides()) {
      piece.y -= 1;
      merge();
      clearLines();
      spawn();
    }
    dropCounter = 0;
  }

  function hardDrop() {
    if (!running || paused || !piece) {
      return;
    }
    while (!collides({ ...piece, y: piece.y + 1 })) {
      piece.y += 1;
      score += 2;
    }
    drop();
    updateScore();
  }

  function move(direction) {
    if (!running || paused || !piece) {
      return;
    }
    piece.x += direction;
    if (collides()) {
      piece.x -= direction;
    }
    draw();
  }

  function turn() {
    if (!running || paused || !piece) {
      return;
    }
    const currentShape = piece.shape;
    piece.shape = rotate(piece.shape);
    if (collides()) {
      piece.x += piece.x < width / 2 ? 1 : -1;
      if (collides()) {
        piece.shape = currentShape;
      }
    }
    draw();
  }

  function update(time = 0) {
    if (!running) {
      draw();
      return;
    }

    const delta = time - lastTime;
    lastTime = time;
    if (!paused) {
      dropCounter += delta;
      if (dropCounter > Math.max(120, 760 - level * 55)) {
        drop();
      }
    }
    draw();
    animationFrame = requestAnimationFrame(update);
  }

  function drawCell(context, x, y, type, size = cell) {
    context.fillStyle = colors[type] || "#24324a";
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    context.fillStyle = "rgba(255, 255, 255, 0.2)";
    context.fillRect(x * size + 4, y * size + 4, size - 8, 4);
  }

  function draw() {
    boardContext.fillStyle = "#111827";
    boardContext.fillRect(0, 0, boardCanvas.width, boardCanvas.height);
    boardContext.strokeStyle = "rgba(255,255,255,0.06)";
    boardContext.lineWidth = 1;
    for (let x = 0; x <= width; x += 1) {
      boardContext.beginPath();
      boardContext.moveTo(x * cell, 0);
      boardContext.lineTo(x * cell, boardCanvas.height);
      boardContext.stroke();
    }
    for (let y = 0; y <= height; y += 1) {
      boardContext.beginPath();
      boardContext.moveTo(0, y * cell);
      boardContext.lineTo(boardCanvas.width, y * cell);
      boardContext.stroke();
    }
    board.forEach((row, y) => {
      row.forEach((type, x) => {
        if (type) {
          drawCell(boardContext, x, y, type);
        }
      });
    });
    if (piece) {
      piece.shape.forEach((row, y) => {
        row.forEach((value, x) => {
          if (value) {
            drawCell(boardContext, piece.x + x, piece.y + y, piece.type);
          }
        });
      });
    }
  }

  function drawNextPreview(context, canvas, size) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#f8f4ea";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const offsetX = Math.floor((5 - nextPiece.shape[0].length) / 2);
    const offsetY = Math.floor((5 - nextPiece.shape.length) / 2);
    nextPiece.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value) {
          drawCell(context, x + offsetX, y + offsetY, nextPiece.type, size);
        }
      });
    });
  }

  function drawNext() {
    drawNextPreview(nextContext, nextCanvas, 24);
    drawNextPreview(fullscreenNextContext, fullscreenNextCanvas, 16);
  }

  function updateScore() {
    scoreValue.textContent = score;
    linesValue.textContent = lines;
    levelValue.textContent = level;
    fullscreenScoreValue.textContent = score;
    fullscreenLinesValue.textContent = lines;
    fullscreenLevelValue.textContent = level;
  }

  function start() {
    enterFullscreen();
    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
    }
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    nextPiece = createPiece();
    running = true;
    paused = false;
    gameOver = false;
    scoreSaved = false;
    updatePlayingClass();
    overlay.hidden = true;
    finalScorePanel.hidden = true;
    updateActionButtons();
    updateScore();
    spawn();
    lastTime = 0;
    animationFrame = requestAnimationFrame(update);
    boardCanvas.focus({ preventScroll: true });
  }

  function togglePause() {
    if (!running || gameOver) {
      return;
    }
    paused = !paused;
    overlay.hidden = !paused;
    overlay.querySelector("strong").textContent = "Paused";
    overlay.querySelector("span").textContent = "Press Pause";
    updatePlayingClass();
  }

  function handleGameAction() {
    if (!running || gameOver) {
      start();
      return;
    }
    togglePause();
  }

  function bindGameControl(selector, action, options = {}) {
    const button = document.querySelector(selector);
    let repeatDelay = 0;
    let repeatInterval = 0;
    let ignoreClickUntil = 0;

    const stopRepeat = () => {
      window.clearTimeout(repeatDelay);
      window.clearInterval(repeatInterval);
      repeatDelay = 0;
      repeatInterval = 0;
    };

    button.addEventListener("pointerdown", (event) => {
      if (button.disabled) {
        return;
      }
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      ignoreClickUntil = performance.now() + 450;
      action();

      if (options.repeat) {
        repeatDelay = window.setTimeout(() => {
          repeatInterval = window.setInterval(action, options.interval ?? 85);
        }, options.delay ?? 210);
      }
    });

    button.addEventListener("pointerup", stopRepeat);
    button.addEventListener("pointercancel", stopRepeat);
    button.addEventListener("pointerleave", stopRepeat);
    button.addEventListener("lostpointercapture", stopRepeat);
    button.addEventListener("click", (event) => {
      if (performance.now() < ignoreClickUntil) {
        event.preventDefault();
        return;
      }
      action();
    });
  }

  function setupBoardGestures() {
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let didGesture = false;

    gameStage.addEventListener("pointerdown", (event) => {
      if (!running || paused || (event.target !== boardCanvas && event.target !== gameStage)) {
        return;
      }
      event.preventDefault();
      gameStage.setPointerCapture?.(event.pointerId);
      startX = event.clientX;
      startY = event.clientY;
      lastX = event.clientX;
      didGesture = false;
    });

    gameStage.addEventListener("pointermove", (event) => {
      if (!running || paused || (event.target !== boardCanvas && event.target !== gameStage)) {
        return;
      }
      event.preventDefault();
      const totalX = event.clientX - startX;
      const totalY = event.clientY - startY;
      const stepX = event.clientX - lastX;

      if (Math.abs(totalY) > 34 && Math.abs(totalY) > Math.abs(totalX) * 1.1) {
        didGesture = true;
        return;
      }

      if (Math.abs(stepX) > 30 && Math.abs(totalX) > 24) {
        didGesture = true;
        move(Math.sign(stepX));
        lastX = event.clientX;
      }
    });

    gameStage.addEventListener("pointerup", (event) => {
      if (!running || paused) {
        return;
      }
      event.preventDefault();
      if (!didGesture) {
        turn();
      }
    });

    gameStage.addEventListener("pointercancel", () => {
      didGesture = false;
    });
  }

  gameActionButton.addEventListener("click", handleGameAction);
  fullscreenActionButton.addEventListener("click", handleGameAction);
  fullscreenToggleButton.addEventListener("click", toggleFullscreen);
  bindGameControl("#move-left", () => move(-1), { repeat: true });
  bindGameControl("#move-right", () => move(1), { repeat: true });
  bindGameControl("#rotate-piece", turn);
  bindGameControl("#drop-piece", drop, { repeat: true, delay: 170, interval: 70 });
  bindGameControl("#hard-drop-piece", hardDrop);
  bindGameControl("#fullscreen-drop-piece", drop, { repeat: true, delay: 170, interval: 70 });
  bindGameControl("#fullscreen-hard-drop-piece", hardDrop);
  setupBoardGestures();
  scoreForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveScore(playerNameInput.value);
  });
  clearScoresButton.addEventListener("click", () => {
    if (!loadLeaderboard().length || !window.confirm("Clear the Blocks leaderboard?")) {
      return;
    }
    saveLeaderboard([]);
    renderLeaderboard();
  });
  document.addEventListener("fullscreenchange", updatePlayingClass);
  document.addEventListener("keydown", (event) => {
    if (!routes.get("blocks").classList.contains("active-view")) {
      return;
    }
    const target = event.target;
    const isTextInput = target instanceof HTMLElement
      && (target.matches("input, textarea, select") || target.isContentEditable);

    if (isTextInput) {
      return;
    }
    const isNativeButtonKey = target instanceof HTMLElement
      && target.closest("button")
      && (event.key === " " || event.key === "Enter");
    if (isNativeButtonKey) {
      return;
    }

    const key = event.key.toLocaleLowerCase();

    if (key === "f") {
      event.preventDefault();
      toggleFullscreen();
    }
    if (event.key === "Enter") {
      event.preventDefault();
      handleGameAction();
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      drop();
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      turn();
    }
    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      hardDrop();
    }
    if (key === "p") {
      event.preventDefault();
      togglePause();
    }
  });

  drawNext();
  draw();
  renderLeaderboard();

  return { draw, setRouteActive };
})();

renderAppGrid();
setupRouter();
setupCollapsibleTiles();
setupNameHat();
setupHubCanvas();
