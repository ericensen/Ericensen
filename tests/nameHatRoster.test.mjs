import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as parser from "../lib/nameParser.mjs";
import * as drawOrder from "../lib/drawOrder.mjs";

function control() {
  return {
    value: "",
    textContent: "",
    set innerHTML(value) { this.children = []; },
    dataset: {},
    style: {},
    children: [],
    hidden: false,
    addEventListener(event, handler) { this[event] = handler; },
    append(child) { this.children.push(child); },
    querySelectorAll() { return []; },
    querySelector(selector) {
      this.controls ||= {};
      return this.controls[selector] ||= control();
    },
    focus() {},
    closest() { return null; }
  };
}

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const rosterCode = source.slice(source.indexOf("function loadNameState()"), source.indexOf("function escapeHtml("));
const elements = new Proxy({}, {
  get(target, key) { return target[key] ||= control(); }
});
const state = { names: [], drawn: [], drawQueue: [], activeDraw: null, hiddenHistory: true };
const recognition = control();
recognition.classList = { add() {}, remove() {} };
recognition.start = () => {};
recognition.stop = () => {};
elements.listenButton.classList = recognition.classList;
elements.listenButton.setAttribute = () => {};
let saved = JSON.stringify({ names: ["Alice", "Ben", "Carmen"], drawn: ["Alice"], drawQueue: ["Ben", "Carmen"] });
runInNewContext(rosterCode + "\nsetupNameHat();", {
  ...parser,
  ...drawOrder,
  elements,
  state,
  storageKey: "test",
  localStorage: {
    getItem: () => saved,
    setItem: (_, value) => { saved = value; }
  },
  document: { createElement: () => control() },
  escapeHtml: (value) => value,
  SpeechRecognition: function () { return recognition; },
  recognition: null,
  isListening: false,
  window: { confirm: () => true }
});

const roster = () => JSON.parse(saved);
const editText = (value) => {
  elements.nameInput.value = value;
  elements.nameInput.input();
};
assert.equal(elements.nameInput.value, "Alice\nBen\nCarmen");

editText("alice\nCarmen\nDev");
assert.equal(elements.drawButton.disabled, true);
elements.parseButton.click();
assert.deepEqual(roster().names, ["alice", "Carmen", "Dev"]);
assert.deepEqual(roster().drawn, ["alice"]);
assert.deepEqual(roster().drawQueue.sort(), ["Carmen", "Dev"]);
assert.equal(elements.drawButton.disabled, false);
elements.parseButton.click();
assert.deepEqual(roster().names, ["alice", "Carmen", "Dev"]);

// Remove and rename from the roster rows, then apply the synchronized text again.
elements.nameList.children.at(-1).querySelector("button").click();
assert.equal(elements.nameInput.value, "alice\nCarmen");
const carmen = elements.nameList.children.at(-1).querySelector("input");
carmen.value = "Casey";
carmen.change();
assert.equal(elements.nameInput.value, "alice\nCasey");
elements.parseButton.click();
assert.deepEqual(roster().names, ["alice", "Casey"]);

editText("Casey");
elements.singleNameInput.value = "Eli";
elements.addNameForm.submit({ preventDefault() {} });
assert.equal(elements.nameInput.value, "Casey\nEli");
assert.deepEqual(roster().names, ["alice", "Casey"]);
recognition.result({
  resultIndex: 0,
  results: [{ 0: { transcript: "Frank" }, isFinal: true }]
});
assert.equal(elements.nameInput.value, "Casey\nEli\nFrank");
assert.deepEqual(roster().names, ["alice", "Casey"]);
elements.discardNameEditsButton.click();
assert.equal(elements.nameInput.value, "alice\nCasey");
editText("");
elements.parseButton.click();
assert.deepEqual(roster().names, []);
assert.deepEqual(roster().drawn, []);
assert.deepEqual(roster().drawQueue, []);
assert.equal(elements.drawButton.disabled, true);

console.log("NameHat roster editing tests passed.");
