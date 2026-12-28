"use strict";

// Everything is saved in this browser, on this device, under this name.
const STORAGE_KEY = "shopping-list";
// Version 1 had items only. Version 2 added stores, with one preferred store per
// item. Version 3 allows several preferred stores per item. Version 4 keeps items
// that have been checked off, for "Buy it again". Version 5 adds departments, and
// version 6 adds amounts.
const DATA_VERSION = 6;

// Whether store lists show only preferred items. This is about the screen, not the
// list, so it is saved separately and left out of backups.
const PREFERRED_ONLY_KEY = "shopping-list-preferred-only";

// Shown in Settings. Keep it the same as VERSION in sw.js.
const APP_VERSION = 7;

const NOT_SAVED = "That change could not be saved on this device.";

const byId = (id) => document.getElementById(id);

const countText = byId("count");
const problemText = byId("problem");
const addForm = byId("add-form");
const addName = byId("add-name");
const messageText = byId("message");
const viewMenu = byId("views");
const storeFilter = byId("store-filter");
const showAllButton = byId("show-all");
const showPreferredButton = byId("show-preferred");
const lists = byId("lists");
const emptyText = byId("empty");
const historySection = byId("history");
const historyTitle = byId("history-title");
const historyList = byId("history-list");
const undoBar = byId("undo-bar");
const undoText = byId("undo-text");

const editDialog = byId("edit-dialog");
const editTitle = byId("edit-title");
const editForm = byId("edit-form");
const editName = byId("edit-name");
const editAmount = byId("edit-amount");
const editStores = byId("edit-stores");
const editDepartment = byId("edit-department");
const editNotes = byId("edit-notes");
const editMessage = byId("edit-message");
const cancelButton = byId("cancel-button");
const deleteButton = byId("delete-button");

const bulkDialog = byId("bulk-dialog");
const bulkText = byId("bulk-text");
const bulkPreview = byId("bulk-preview");
const bulkMessage = byId("bulk-message");

const settingsDialog = byId("settings-dialog");
const storeRows = byId("store-rows");
const storeOrderButtons = byId("store-order").querySelectorAll("button");
const storeForm = byId("store-form");
const storeName = byId("store-name");
const storeMessage = byId("store-message");
const importFile = byId("import-file");
const backupMessage = byId("backup-message");

// A store is { id, name }.
// An item is
// { id, name, amount, notes, department, storeIds, preferredStoreIds, onList, lastBought }.
// The amount is for one shopping trip. It is kept in "Buy it again", and cleared when
// the item goes back on the list.
// The department is "" until one is chosen. Until then it is guessed from the name.
// Checking an item off sets onList to false and lastBought to the time. That time is
// kept when the item goes back on the list.
// Stores are kept in the user's own order. storeOrder says whether to show them
// in that order ("manual") or from A to Z ("alphabetical").
let state = { stores: [], items: [], storeOrder: "manual" };
// Stays false if saved data can't be read, so that it is never overwritten.
let canSave = false;
// The store being looked at, or null for the whole list.
let viewStoreId = null;
let preferredOnly = readPreferredOnly();
// The items whose notes and stores are showing.
const openItemIds = new Set();

// ---------- Saving and loading ----------

function showProblem(text) {
  problemText.textContent = text;
  problemText.hidden = text === "";
}


function readPreferredOnly() {
  try {
    return localStorage.getItem(PREFERRED_ONLY_KEY) === "yes";
  } catch (error) {
    return false;
  }
}

function setPreferredOnly(isOn) {
  preferredOnly = isOn;
  try {
    localStorage.setItem(PREFERRED_ONLY_KEY, isOn ? "yes" : "no");
  } catch (error) {
    console.error(error); // The choice still works until the app is closed.
  }
  messageText.textContent = "";
  render();
}

showAllButton.addEventListener("click", () => setPreferredOnly(false));
showPreferredButton.addEventListener("click", () => setPreferredOnly(true));

function readSaved() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === null ? { stores: [], items: [], storeOrder: "manual" } : readData(JSON.parse(saved));
}

// Checks saved data or a backup file, and brings older versions up to date.
function readData(data) {
  const isNamed = (entry) =>
    entry && typeof entry.id === "string" && typeof entry.name === "string";
  const isValid =
    data &&
    [1, 2, 3, 4, 5, 6].includes(data.version) &&
    Array.isArray(data.items) &&
    data.items.every(isNamed) &&
    (data.version === 1 || (Array.isArray(data.stores) && data.stores.every(isNamed)));
  if (!isValid) throw new Error("The data is not in the expected format");

  const stores =
    data.version === 1 ? [] : data.stores.map(({ id, name }) => ({ id, name }));
  const knownStores = (ids) => stores.map((store) => store.id).filter((id) => ids.includes(id));

  const items = data.items.map((item) => {
    const storeIds = knownStores(item.storeIds || []);
    const preferredStoreIds = item.preferredStoreIds
      ? knownStores(item.preferredStoreIds)
      : withDefaultPreferred(storeIds, knownStores([item.preferredStoreId]));
    return {
      id: item.id,
      name: cleanName(item.name),
      amount: String(item.amount || ""),
      notes: String(item.notes || ""),
      department: DEPARTMENTS.some(({ id }) => id === item.department) ? item.department : "",
      storeIds,
      preferredStoreIds,
      onList: item.onList !== false,
      lastBought: Number.isNaN(Date.parse(item.lastBought)) ? null : item.lastBought,
    };
  });
  // Data saved before the order could be chosen keeps the order it had.
  const storeOrder = data.storeOrder === "alphabetical" ? "alphabetical" : "manual";
  return { stores, items, storeOrder };
}

function load() {
  try {
    state = readSaved();
    canSave = true;
    showProblem("");
  } catch (error) {
    console.error(error);
    state = { stores: [], items: [], storeOrder: "manual" };
    canSave = false;
    showProblem("Your saved list could not be opened. Nothing has been erased, and changes are turned off to protect it.");
  }
}

// Takes the parts that changed, such as { items }.
// Saves first and updates the screen only if saving worked.
function save(changes) {
  if (!saveQuietly(changes)) return false;
  render();
  return true;
}

// Saves without redrawing the list, for use while someone is typing in it.
function saveQuietly(changes) {
  if (!canSave) return false;
  const newState = { ...state, ...changes };
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: DATA_VERSION, ...newState })
    );
  } catch (error) {
    console.error(error);
    showProblem(NOT_SAVED);
    return false;
  }
  state = newState;
  showProblem("");
  hideUndo(); // Undo only ever applies to the latest change.
  return true;
}

// ---------- Undo ----------

const UNDO_SECONDS = 6;

let undoState = null;
let undoTimer = null;

// Offers to go back to an earlier state for a few seconds.
function showUndo(text, earlierState) {
  hideUndo();
  undoState = earlierState;
  undoText.textContent = text;
  undoBar.hidden = false;
  undoTimer = setTimeout(hideUndo, UNDO_SECONDS * 1000);
}

function hideUndo() {
  clearTimeout(undoTimer);
  undoState = null;
  undoBar.hidden = true;
}

byId("undo-close").addEventListener("click", hideUndo);

byId("undo-button").addEventListener("click", () => {
  if (undoState && save(undoState)) messageText.textContent = "Undone.";
});

// ---------- Helpers ----------

// These stay lower case in the middle of a name, as in "Mac and Cheese".
const SMALL_WORDS = new Set(["a", "an", "and", "for", "in", "of", "or", "the", "with"]);

function tidySpaces(text) {
  return text.trim().replace(/\s+/g, " ");
}

// Tidies spaces and applies title case: "peanut butter" becomes "Peanut Butter".
// Words that already contain a capital, such as "BBQ", are left as typed.
function cleanName(text) {
  const name = tidySpaces(text);
  return name.replace(/(^|[\s\-\/(])(\p{L}[\p{L}'\u2019]*)/gu, (match, before, word, start) => {
    if (word !== word.toLocaleLowerCase()) return match;
    const isFirst = start === 0;
    const isLast = start + match.length === name.length;
    if (SMALL_WORDS.has(word) && !isFirst && !isLast) return match;
    return before + word[0].toLocaleUpperCase() + word.slice(1);
  });
}

// Works for items and stores. Capitals don't matter.
function findByName(list, name, ignoreId) {
  const wanted = name.toLocaleLowerCase();
  return list.find(
    (entry) => entry.id !== ignoreId && entry.name.toLocaleLowerCase() === wanted
  );
}

// "Onion" and "Onions" count as the same item, so that neither is added twice.
function sameItemKey(name) {
  return plainWords(name).join(" ") || name;
}

function findSameItem(name) {
  const key = sameItemKey(name);
  return (
    findByName(state.items, name) || state.items.find((item) => sameItemKey(item.name) === key)
  );
}

// If an item has only one store, that store is preferred.
// This runs when an item's stores change, so the star can still be turned off.
function withDefaultPreferred(storeIds, preferredStoreIds) {
  return storeIds.length === 1 ? [...storeIds] : preferredStoreIds;
}

// A new item starts on the list, with nothing known about it but its name.
function makeItem(name, storeIds = []) {
  return {
    id: newId(),
    name,
    amount: "",
    notes: "",
    department: "",
    storeIds,
    preferredStoreIds: withDefaultPreferred(storeIds, []),
    onList: true,
    lastBought: null,
  };
}

function newId() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDay(time) {
  return new Date(time).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Says how long ago a day was, such as "yesterday" or "2 months ago".
function describeAge(time) {
  const startOfDay = (date) => new Date(date).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(Date.now()) - startOfDay(time)) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 56) return `${Math.round(days / 7)} weeks ago`;
  if (days < 730) return `${Math.round(days / 30.4)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

// True on a computer with a mouse or trackpad, false on a phone.
function isComputer() {
  return matchMedia("(hover: hover) and (pointer: fine)").matches;
}

// ---------- Showing the list ----------

function compareNames(a, b) {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });
}

function storesInOrder() {
  return state.storeOrder === "alphabetical" ? [...state.stores].sort(compareNames) : state.stores;
}

function describeStores(item) {
  const carrying = storesInOrder().filter((store) => item.storeIds.includes(store.id));
  const line = makeElement("p", "item-stores");
  if (carrying.length === 0) line.textContent = "No store yet";

  // Preferred stores go first, each with a star.
  const isPreferred = (store) => item.preferredStoreIds.includes(store.id);
  for (const store of [
    ...carrying.filter(isPreferred),
    ...carrying.filter((store) => !isPreferred(store)),
  ]) {
    if (line.hasChildNodes()) line.append(" · ");
    line.append(isPreferred(store) ? makeElement("strong", "", `★ ${store.name}`) : store.name);
  }
  return line;
}

function makeButton(className, text, onClick) {
  const button = makeElement("button", className, text);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

// The amount can be filled in without opening the editor. It is saved while typing,
// and the list is not redrawn, so the keyboard stays open.
function makeAmountField(item, amountText) {
  const input = makeElement("input");
  input.type = "text";
  input.maxLength = editAmount.maxLength;
  input.placeholder = editAmount.placeholder;
  input.enterKeyHint = "done";
  input.autocomplete = "off";
  input.value = item.amount;
  input.addEventListener("input", () => {
    const amount = tidySpaces(input.value);
    const items = state.items.map((other) => (other.id === item.id ? { ...other, amount } : other));
    if (saveQuietly({ items })) amountText.textContent = amount;
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) input.blur();
  });
  const label = makeElement("label", "amount-field", "Amount");
  label.append(input);
  return label;
}

// Each row shows the item's name and amount. Tapping the name shows the rest. In "Buy
// it again", the row also shows when the item was last bought.
function makeItemRow(item) {
  const details = makeElement("div", "item-details");
  details.id = `details-${item.id}`;
  details.hidden = !openItemIds.has(item.id);
  const amountText = makeElement("span", "amount", item.amount);
  if (item.onList) details.append(makeAmountField(item, amountText));
  if (item.notes) details.append(makeElement("p", "item-notes", item.notes));
  details.append(describeStores(item));
  const bought =
    item.lastBought && `${formatDay(item.lastBought)} (${describeAge(item.lastBought)})`;
  if (item.onList && bought) {
    details.append(makeElement("p", "last-bought", `Last bought ${bought}`));
  }
  const edit = makeButton("", "Edit", () => openEditor(item.id));
  edit.setAttribute("aria-label", `Edit ${item.name}`);
  details.append(edit);

  const main = makeButton("item-main", undefined, () => {
    details.hidden = !details.hidden;
    main.setAttribute("aria-expanded", String(!details.hidden));
    if (details.hidden) openItemIds.delete(item.id);
    else openItemIds.add(item.id);
  });
  main.setAttribute("aria-expanded", String(!details.hidden));
  main.setAttribute("aria-controls", details.id);
  if (item.onList && item.preferredStoreIds.includes(viewStoreId)) {
    const star = makeElement("span", "star", "★");
    star.setAttribute("role", "img");
    star.setAttribute("aria-label", "Preferred here:");
    main.append(star);
  }
  const name = makeElement("span", "item-name", item.name);
  if (!item.onList && bought) name.append(makeElement("span", "last-bought", bought));
  main.append(name, amountText);
  if (item.storeIds.length === 0) main.append(makeElement("span", "tag", "No store"));
  if (item.notes) main.append(makeElement("span", "tag note", "Note"));

  const line = makeElement("div", "item-row");
  if (item.onList) {
    const check = makeButton("check", undefined, () => checkOff(item.id));
    check.setAttribute("aria-label", `Check off ${item.name}`);
    line.append(check, main);
  } else {
    const add = makeButton("add-back", "Add", () => putBackOnList(item.id));
    add.setAttribute("aria-label", `Add ${item.name} to your list`);
    line.append(main, add);
  }

  const row = makeElement("li");
  row.append(line, details);
  return row;
}

function makeList(items) {
  const list = makeElement("ul", "items");
  list.append(...items.map(makeItemRow));
  return list;
}

function departmentOf(item) {
  return item.department || guessDepartment(item.name);
}

// Every item sold at a store, including those in "Buy it again".
function itemsAt(storeId) {
  return state.items.filter((item) => item.storeIds.includes(storeId));
}

// The menu above the list. Closed, it shows the list being looked at. Open, it
// shows every store, with those that have nothing to buy greyed out at the end.
function renderViewMenu() {
  const countOnList = (items) => items.filter((item) => item.onList).length;
  const stores = storesInOrder().map((store) => ({
    ...store,
    count: countOnList(itemsAt(store.id)),
  }));
  const views = [
    { id: null, name: "All", count: countOnList(state.items) },
    ...stores.filter((store) => store.count > 0),
    ...stores.filter((store) => store.count === 0),
  ];
  const labelFor = (view) => `${view.name} (${view.count})`;
  const wasOpen = isViewMenuOpen();

  const options = makeElement("div");
  options.id = "view-options";
  options.append(
    ...views.map((view) => {
      const isEmpty = view.id !== null && view.count === 0;
      const option = makeButton(isEmpty ? "empty-store" : "", labelFor(view), () => {
        viewStoreId = view.id;
        messageText.textContent = "";
        setViewMenuOpen(false);
        render();
        byId("view-toggle").focus();
      });
      option.setAttribute("aria-pressed", String(view.id === viewStoreId));
      return option;
    })
  );

  const current = views.find((view) => view.id === viewStoreId);
  const toggle = makeButton("", labelFor(current), () => setViewMenuOpen(!isViewMenuOpen()));
  toggle.id = "view-toggle";
  toggle.setAttribute("aria-controls", options.id);

  viewMenu.replaceChildren(toggle, options);
  setViewMenuOpen(wasOpen);
}

function isViewMenuOpen() {
  const options = byId("view-options");
  return options !== null && !options.hidden;
}

function setViewMenuOpen(isOpen) {
  byId("view-options").hidden = !isOpen;
  byId("view-toggle").setAttribute("aria-expanded", String(isOpen));
}

// Tapping anywhere else, or pressing Escape, closes the menu.
document.addEventListener("click", (event) => {
  if (!viewMenu.contains(event.target)) setViewMenuOpen(false);
});
viewMenu.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !isViewMenuOpen()) return;
  setViewMenuOpen(false);
  byId("view-toggle").focus();
});

function render() {
  const viewStore = state.stores.find((store) => store.id === viewStoreId);
  if (!viewStore) viewStoreId = null; // The store may have been removed.
  renderViewMenu();

  const available = (viewStore ? itemsAt(viewStore.id) : [...state.items]).sort(compareNames);
  const isPreferred = (item) => item.preferredStoreIds.includes(viewStoreId);
  const inView = viewStore && preferredOnly ? available.filter(isPreferred) : available;
  const toBuy = inView.filter((item) => item.onList);
  const bought = inView.filter((item) => !item.onList);

  // The counts show whether anything is being left out.
  const availableToBuy = available.filter((item) => item.onList);
  storeFilter.hidden = !viewStore || available.length === 0;
  showAllButton.textContent = `All available (${availableToBuy.length})`;
  showPreferredButton.textContent = `★ Preferred (${availableToBuy.filter(isPreferred).length})`;
  showAllButton.setAttribute("aria-pressed", String(!preferredOnly));
  showPreferredButton.setAttribute("aria-pressed", String(preferredOnly));

  if (viewStore) {
    // Within a department, items preferred at this store come first.
    const ordered = [...toBuy.filter(isPreferred), ...toBuy.filter((item) => !isPreferred(item))];
    lists.replaceChildren(
      ...DEPARTMENTS.flatMap(({ id, name }) => {
        const items = ordered.filter((item) => departmentOf(item) === id);
        return items.length === 0 ? [] : [makeElement("h2", "group-title", name), makeList(items)];
      })
    );
  } else {
    lists.replaceChildren(makeList(toBuy));
  }

  historySection.hidden = bought.length === 0;
  historyTitle.textContent = viewStore
    ? `Buy it again at ${viewStore.name} (${bought.length})`
    : `Buy it again (${bought.length})`;
  historyList.replaceChildren(makeList(bought));

  const count = state.items.filter((item) => item.onList).length;
  countText.textContent = count === 1 ? "1 item" : `${count} items`;
  if (viewStore && availableToBuy.length > toBuy.length) {
    emptyText.textContent = `No preferred items to buy at ${viewStore.name}. Tap All available to see the rest.`;
  } else if (viewStore) {
    emptyText.textContent = `Nothing to buy at ${viewStore.name} right now.`;
  } else if (state.items.length > 0) {
    emptyText.textContent = "Everything is checked off.";
  } else {
    emptyText.textContent =
      state.stores.length === 0
        ? "Welcome! Open Settings to add your stores or load a backup, or add your first item above."
        : "Your list is empty. Add your first item above.";
  }
  emptyText.hidden = toBuy.length > 0 || !canSave;
}

// ---------- Checking off and buying again ----------

let lastCheckTime = 0;

function changeItem(id, changes) {
  return save({
    items: state.items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
  });
}

function checkOff(id) {
  // The next item moves up into the same spot, so ignore an accidental double tap.
  if (Date.now() - lastCheckTime < 400) return;
  const item = state.items.find((candidate) => candidate.id === id);
  if (!item) return;
  const earlierState = state;
  openItemIds.delete(id);
  if (changeItem(id, { onList: false, lastBought: new Date().toISOString() })) {
    lastCheckTime = Date.now();
    messageText.textContent = "";
    showUndo(`Checked off ${item.name}.`, earlierState);
  }
}

// Says where to look when an item at this store is left out of the preferred items.
function filterHint(item) {
  const isLeftOut =
    viewStoreId !== null &&
    preferredOnly &&
    item.storeIds.includes(viewStoreId) &&
    !item.preferredStoreIds.includes(viewStoreId);
  return isLeftOut ? " You can see it under All available." : "";
}

// What changes when an item goes back on the list. Everything else stays as it was.
const BACK_ON_LIST = { onList: true, amount: "" };

// Puts a checked-off item back, and says when it was last bought.
function putBackOnList(id) {
  const item = state.items.find((candidate) => candidate.id === id);
  if (!item) return;
  const earlierState = state;
  const changes = { ...BACK_ON_LIST };
  // It may have been typed in while looking at a store it isn't tagged with.
  if (viewStoreId !== null && !item.storeIds.includes(viewStoreId)) {
    changes.storeIds = [...item.storeIds, viewStoreId];
    changes.preferredStoreIds = withDefaultPreferred(changes.storeIds, item.preferredStoreIds);
  }
  openItemIds.delete(id);
  if (changeItem(id, changes)) {
    messageText.textContent = "";
    const bought = item.lastBought ? ` Last bought ${describeAge(item.lastBought)}.` : "";
    const hint = filterHint({ ...item, ...changes });
    showUndo(`${item.name} is back on your list.${bought}${hint}`, earlierState);
  }
}

// ---------- Adding an item ----------

addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = cleanName(addName.value);
  if (name === "") {
    messageText.textContent = "Type an item name first.";
    return;
  }
  const existing = findSameItem(name);
  if (existing && !existing.onList) {
    putBackOnList(existing.id);
    addName.value = "";
    return;
  }
  if (existing) {
    const isHidden = viewStoreId !== null && !existing.storeIds.includes(viewStoreId);
    messageText.textContent = isHidden
      ? `${existing.name} is already on your list, but isn't tagged with this store. You can find it under All.`
      : `${existing.name} is already on your list.${filterHint(existing)}`;
    return;
  }
  // The item is saved right away, so it is kept even if the details are skipped.
  // One added while looking at a store starts out tagged with that store.
  const item = makeItem(name, viewStoreId === null ? [] : [viewStoreId]);
  if (save({ items: [...state.items, item] })) {
    addName.value = "";
    addName.focus(); // Typing continues here once the details are closed.
    openEditor(item.id, true);
    messageText.textContent = `Added ${name}.`;
  }
});

// ---------- Adding several items at once ----------

// Works out what adding the pasted text would do, without changing anything.
function planBulkAdd(text) {
  const plan = { added: [], returning: [], already: [], tooLong: [] };
  const seen = new Set();

  for (const line of text.split(/\r?\n/)) {
    // Drops bullets, numbering and tick boxes, such as "- ", "1. " and "[ ] ".
    const name = cleanName(line.replace(/^\s*(?:[-*•‣–]\s+|\d+[.)]\s+)?(?:\[[ xX]?\]\s*|[☐☑]\s*)?/, ""));
    // Skips blank lines and headings, such as "# Dinner" and "Produce:".
    if (name === "" || name.startsWith("#") || name.endsWith(":")) continue;
    if (name.length > addName.maxLength) {
      plan.tooLong.push(`${name.slice(0, 30)}…`);
      continue;
    }
    const existing = findSameItem(name);
    const key = existing ? existing.id : sameItemKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!existing) plan.added.push(name);
    else if (existing.onList) plan.already.push(existing);
    else plan.returning.push(existing);
  }
  return plan;
}

function showBulkPreview() {
  const plan = planBulkAdd(bulkText.value);
  const names = (items) => items.map((item) => item.name);
  const lines = [
    ["New", plan.added],
    [
      "Back from Buy it again",
      plan.returning.map(({ name, lastBought }) =>
        lastBought ? `${name} (last bought ${describeAge(lastBought)})` : name
      ),
    ],
    ["Already on your list", names(plan.already)],
    ["Too long to add", plan.tooLong],
  ];
  bulkPreview.replaceChildren(
    ...lines
      .filter(([, found]) => found.length > 0)
      .map(([title, found]) => {
        const line = makeElement("p");
        line.append(makeElement("strong", "", `${title} (${found.length}): `), found.join(", "));
        return line;
      })
  );
  bulkMessage.textContent = "";
}

byId("bulk-button").addEventListener("click", () => {
  bulkText.value = "";
  messageText.textContent = "";
  showBulkPreview();
  bulkDialog.showModal();
  bulkText.focus();
});

bulkText.addEventListener("input", showBulkPreview);
byId("bulk-cancel").addEventListener("click", () => bulkDialog.close());

byId("bulk-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const { added, returning } = planBulkAdd(bulkText.value);
  if (added.length + returning.length === 0) {
    bulkMessage.textContent = "There is nothing new to add here.";
    return;
  }
  const earlierState = state;
  const returningIds = new Set(returning.map((item) => item.id));
  const items = [
    ...state.items.map((item) => (returningIds.has(item.id) ? { ...item, ...BACK_ON_LIST } : item)),
    ...added.map((name) => makeItem(name)),
  ];
  const earlierView = viewStoreId;
  viewStoreId = null; // New items have no store yet, so only All shows them.
  if (!save({ items })) {
    viewStoreId = earlierView;
    bulkMessage.textContent = NOT_SAVED;
    return;
  }
  bulkDialog.close();
  const total = added.length + returning.length;
  showUndo(`Added ${total === 1 ? "1 item" : `${total} items`} to your list.`, earlierState);
});

// ---------- Editing and deleting an item ----------

let editingId = null;
// The store choices on screen, which are not saved until Save is pressed.
let chosenStoreIds = new Set();
let chosenPreferredIds = new Set();

function openEditor(id, isNew = false) {
  const item = state.items.find((candidate) => candidate.id === id);
  if (!item) return;
  editingId = id;
  chosenStoreIds = new Set(item.storeIds);
  chosenPreferredIds = new Set(item.preferredStoreIds);
  editTitle.textContent = isNew ? "Item added. Any details?" : "Edit item";
  cancelButton.textContent = isNew ? "Skip" : "Cancel";
  deleteButton.hidden = isNew;
  editName.value = item.name;
  editAmount.value = item.amount;
  // In "Buy it again" an amount would only be cleared when the item is added back.
  byId("edit-amount-field").hidden = !item.onList;
  showDepartmentChoices(item.department);
  editNotes.value = item.notes;
  editMessage.textContent = "";
  messageText.textContent = "";
  buildStoreChoices();
  editDialog.showModal();
  // Starting on the title keeps a phone's keyboard from covering the stores.
  editTitle.focus();
  editDialog.scrollTop = 0;
}

// The first choice leaves it to the app, and says what the app would pick.
function showDepartmentChoices(chosen) {
  const guess = DEPARTMENTS.find(({ id }) => id === guessDepartment(editName.value));
  editDepartment.replaceChildren(
    new Option(`Automatic (${guess.name})`, ""),
    ...DEPARTMENTS.map(({ id, name }) => new Option(name, id))
  );
  editDepartment.value = chosen;
}

editName.addEventListener("input", () => showDepartmentChoices(editDepartment.value));

function buildStoreChoices() {
  byId("edit-no-stores").hidden = state.stores.length > 0;
  editStores.replaceChildren(
    ...storesInOrder().map((store) => {
      const checkbox = makeElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.storeId = store.id;
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          chosenStoreIds.add(store.id);
        } else {
          chosenStoreIds.delete(store.id);
          chosenPreferredIds.delete(store.id);
        }
        chosenPreferredIds = new Set(
          withDefaultPreferred([...chosenStoreIds], [...chosenPreferredIds])
        );
        showStoreChoices();
      });

      const label = makeElement("label");
      label.append(checkbox, store.name);

      const star = makeElement("button");
      star.type = "button";
      star.dataset.storeId = store.id;
      star.setAttribute("aria-label", `Prefer ${store.name}`);
      star.addEventListener("click", () => {
        if (chosenPreferredIds.has(store.id)) {
          chosenPreferredIds.delete(store.id);
        } else {
          chosenPreferredIds.add(store.id);
          chosenStoreIds.add(store.id);
        }
        showStoreChoices();
      });

      const row = makeElement("div", "store-choice");
      row.append(label, star);
      return row;
    })
  );
  showStoreChoices();
}

function showStoreChoices() {
  for (const checkbox of editStores.querySelectorAll("input")) {
    checkbox.checked = chosenStoreIds.has(checkbox.dataset.storeId);
  }
  for (const star of editStores.querySelectorAll("button")) {
    const isPreferred = chosenPreferredIds.has(star.dataset.storeId);
    star.setAttribute("aria-pressed", String(isPreferred));
    star.textContent = isPreferred ? "★ Preferred" : "☆ Prefer";
  }
}

// On a computer, Enter in the notes saves, and Shift+Enter starts a new line.
// On a phone, Enter always starts a new line.
editNotes.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey || event.isComposing || !isComputer()) return;
  event.preventDefault();
  editForm.requestSubmit();
});

editForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = cleanName(editName.value);
  if (name === "") {
    editMessage.textContent = "The item needs a name.";
    return;
  }
  const existing = findByName(state.items, name, editingId);
  if (existing) {
    const place = existing.onList ? "on your list" : 'in "Buy it again"';
    editMessage.textContent = `${existing.name} is already ${place}.`;
    return;
  }
  const details = {
    name,
    amount: tidySpaces(editAmount.value),
    notes: editNotes.value.trim(),
    department: editDepartment.value,
    storeIds: [...chosenStoreIds],
    preferredStoreIds: [...chosenPreferredIds],
  };
  const items = state.items.map((item) =>
    item.id === editingId ? { ...item, ...details } : item
  );
  // If saving fails, stay open so that nothing typed is lost.
  if (!save({ items })) {
    editMessage.textContent = NOT_SAVED;
    return;
  }
  messageText.textContent = `Saved ${name}.`;
  editDialog.close();
});

cancelButton.addEventListener("click", () => editDialog.close());

deleteButton.addEventListener("click", () => {
  const item = state.items.find((candidate) => candidate.id === editingId);
  if (item && !confirm(`Delete ${item.name} for good, including its notes?`)) return;
  if (item && save({ items: state.items.filter((candidate) => candidate !== item) })) {
    messageText.textContent = `Deleted ${item.name}.`;
  }
  editDialog.close();
});

// ---------- Managing stores ----------

byId("settings-button").addEventListener("click", () => {
  storeName.value = "";
  backupMessage.textContent = "";
  storeMessage.textContent = "";
  messageText.textContent = "";
  showStoreRows();
  settingsDialog.showModal();
  byId("settings-title").focus();
  settingsDialog.scrollTop = 0;
});

byId("settings-done").addEventListener("click", () => settingsDialog.close());

function showStoreRows() {
  for (const button of storeOrderButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.order === state.storeOrder));
  }
  storeRows.replaceChildren(
    ...storesInOrder().map((store, index) => {
      const input = makeElement("input");
      input.type = "text";
      input.maxLength = 50;
      input.value = store.name;
      input.setAttribute("aria-label", "Store name");
      input.addEventListener("change", () => renameStore(store.id, input));

      const row = makeElement("li");
      row.dataset.storeId = store.id;
      row.append(input);
      if (state.storeOrder === "manual") {
        const up = makeButton("", "↑", () => moveStore(store.id, -1));
        up.setAttribute("aria-label", `Move ${store.name} up`);
        up.disabled = index === 0;
        const down = makeButton("", "↓", () => moveStore(store.id, 1));
        down.setAttribute("aria-label", `Move ${store.name} down`);
        down.disabled = index === state.stores.length - 1;
        row.append(up, down);
      }

      const remove = makeButton("danger", "✕", () => removeStore(store.id));
      remove.setAttribute("aria-label", `Remove ${store.name}`);
      row.append(remove);
      return row;
    })
  );
}

for (const button of storeOrderButtons) {
  button.addEventListener("click", () => {
    storeMessage.textContent = save({ storeOrder: button.dataset.order }) ? "" : NOT_SAVED;
    showStoreRows();
  });
}

// Moves a store one place up (-1) or down (1).
function moveStore(id, step) {
  const stores = [...state.stores];
  const from = stores.findIndex((store) => store.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= stores.length) return;
  [stores[from], stores[to]] = [stores[to], stores[from]];
  storeMessage.textContent = save({ stores }) ? "" : NOT_SAVED;
  showStoreRows();

  // Stay on the store that moved, so that the keyboard can move it again.
  const row = [...storeRows.children].find((candidate) => candidate.dataset.storeId === id);
  const [up, down] = row.querySelectorAll("button");
  const same = step < 0 ? up : down;
  (same.disabled ? (step < 0 ? down : up) : same).focus();
}

function renameStore(id, input) {
  const store = state.stores.find((candidate) => candidate.id === id);
  if (!store) return;
  const name = tidySpaces(input.value);
  const existing = findByName(state.stores, name, id);

  if (name === "") {
    storeMessage.textContent = "A store needs a name, so the old one was kept.";
  } else if (existing) {
    storeMessage.textContent = `You already have ${existing.name}, so the old name was kept.`;
  } else if (name !== store.name) {
    const stores = state.stores.map((candidate) =>
      candidate.id === id ? { ...candidate, name } : candidate
    );
    storeMessage.textContent = save({ stores }) ? `Renamed ${store.name} to ${name}.` : NOT_SAVED;
  }
  input.value = state.stores.find((candidate) => candidate.id === id).name;
}

function removeStore(id) {
  const store = state.stores.find((candidate) => candidate.id === id);
  if (!store) return;
  const tagged = itemsAt(id).length;
  const effect =
    tagged === 0
      ? "None of your items are tagged with it."
      : `It will be taken off ${tagged === 1 ? "1 item" : `${tagged} items`}, but no items will be deleted.`;
  if (!confirm(`Remove ${store.name}? ${effect}`)) return;

  const saved = save({
    stores: state.stores.filter((candidate) => candidate.id !== id),
    items: state.items.map((item) => {
      if (!item.storeIds.includes(id)) return item;
      const storeIds = item.storeIds.filter((storeId) => storeId !== id);
      const preferred = item.preferredStoreIds.filter((storeId) => storeId !== id);
      return { ...item, storeIds, preferredStoreIds: withDefaultPreferred(storeIds, preferred) };
    }),
  });
  storeMessage.textContent = saved ? `Removed ${store.name}.` : NOT_SAVED;
  showStoreRows();
}

storeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = tidySpaces(storeName.value);
  if (name === "") {
    storeMessage.textContent = "Type a store name first.";
    return;
  }
  const existing = findByName(state.stores, name);
  if (existing) {
    storeMessage.textContent = `You already have ${existing.name}.`;
    return;
  }
  if (!save({ stores: [...state.stores, { id: newId(), name }] })) {
    storeMessage.textContent = NOT_SAVED;
    return;
  }
  storeMessage.textContent = `Added ${name}.`;
  storeName.value = "";
  showStoreRows();
});

// ---------- Backup ----------

byId("export-button").addEventListener("click", () => {
  if (!canSave) {
    backupMessage.textContent = "Your saved list could not be opened, so there is nothing to back up.";
    return;
  }
  const now = new Date();
  const backup = { version: DATA_VERSION, savedAt: now.toISOString(), ...state };
  const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

  const link = makeElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `shopping-list-backup-${day}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  backupMessage.textContent = `Look for ${link.download} in your Downloads folder.`;
});

byId("import-button").addEventListener("click", () => importFile.click());

importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  if (!file) return;
  let backup;
  let savedAt;
  try {
    const data = JSON.parse(await file.text());
    backup = readData(data);
    savedAt = data.savedAt;
  } catch (error) {
    console.error(error);
    backupMessage.textContent = "That file isn't a backup from this app. Your list has not changed.";
    return;
  } finally {
    importFile.value = ""; // So that the same file can be chosen again.
  }

  const from = savedAt ? ` from ${formatDay(savedAt)}` : "";
  const question =
    `Replace everything in the app with this backup${from}?\n\n` +
    `In the app now: ${describeSize(state)}\nIn the backup: ${describeSize(backup)}`;
  if (!confirm(question)) {
    backupMessage.textContent = "Your list has not changed.";
    return;
  }

  const earlierState = canSave ? state : null;
  if (!canSave) {
    // The saved list could not be read. Set it aside, so the backup can be used.
    try {
      localStorage.setItem(`${STORAGE_KEY}-unreadable`, localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      console.error(error);
      backupMessage.textContent = NOT_SAVED;
      return;
    }
    canSave = true;
  }
  viewStoreId = null;
  openItemIds.clear();
  if (!save(backup)) {
    canSave = earlierState !== null;
    backupMessage.textContent = NOT_SAVED;
    return;
  }
  settingsDialog.close();
  if (earlierState) {
    showUndo("Backup loaded.", earlierState);
  } else {
    messageText.textContent = "Backup loaded.";
  }
});

function describeSize({ items, stores }) {
  const active = items.filter((item) => item.onList).length;
  return `${active} on the list, ${items.length - active} in "Buy it again", ${stores.length} stores`;
}

// ---------- Starting up ----------

// If the app is open in two tabs, keep them showing the same list.
window.addEventListener("storage", (event) => {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  if (editDialog.open) editDialog.close();
  if (settingsDialog.open) settingsDialog.close();
  hideUndo();
  load();
  render();
});

// The app may stay open for days, so bring "2 days ago" up to date on returning to it.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !lists.contains(document.activeElement)) render();
});

byId("app-version").textContent = `App version ${APP_VERSION}`;
load();
render();

// Once the app is online, sw.js keeps a copy on the device so that it opens
// without a connection. Neither step applies when index.html is opened as a file.
if (location.protocol.startsWith("http")) {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch((error) => console.error(error));
  }
  // Asks the browser not to clear the list when the device runs low on space.
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch((error) => console.error(error));
  }
}