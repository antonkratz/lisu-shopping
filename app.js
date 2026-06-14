const STORAGE_KEY = "lissu-shopping-list-v1";

const form = document.getElementById("item-form");
const input = document.getElementById("item-input");
const listEl = document.getElementById("shopping-list");
const emptyStateEl = document.getElementById("empty-state");
const userSelect = document.getElementById("active-user");
const lissuMessageEl = document.getElementById("lissu-message");
const historyListEl = document.getElementById("history-list");

const messagePool = {
  empty: [
    "リストが空だよ。まずは1つ、思いついたものを追加しよう。",
    "きょうの買い物はなにかな。最初の1つを入れてみよう。"
  ],
  added: [
    "いいね。次も思いついたらどんどん追加しよう。",
    "その調子。みんなで協力すると早いね。"
  ],
  completed: [
    "1つ終わったね。買い物じょうず。",
    "完了できたね。このペースでいこう。"
  ],
  removed: [
    "削除したよ。リストがすっきりしたね。",
    "わかったよ。いま必要なものだけ残したよ。"
  ]
};

let state = loadState();

render();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    return;
  }

  const item = {
    id: crypto.randomUUID(),
    text,
    done: false,
    addedBy: state.activeUser,
    addedAt: Date.now()
  };

  state.items.unshift(item);
  persistState();
  render("added");
  form.reset();
  input.focus();
});

userSelect.addEventListener("change", () => {
  state.activeUser = userSelect.value;
  persistState();
});

listEl.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const itemId = target.getAttribute("data-id");
  if (!itemId) {
    return;
  }

  if (target.matches(".toggle-btn")) {
    toggleItem(itemId);
    return;
  }

  if (target.matches(".delete-btn")) {
    deleteItem(itemId);
  }
});

function toggleItem(itemId) {
  state.items = state.items.map((item) => {
    if (item.id !== itemId) {
      return item;
    }
    return { ...item, done: !item.done };
  });
  persistState();
  render("completed");
}

function deleteItem(itemId) {
  state.items = state.items.filter((item) => item.id !== itemId);
  persistState();
  render("removed");
}

function render(eventType = "") {
  userSelect.value = state.activeUser;
  listEl.innerHTML = "";

  for (const item of state.items) {
    const li = document.createElement("li");
    li.className = `shopping-item${item.done ? " done" : ""}`;

    const main = document.createElement("div");
    main.className = "item-main";

    const name = document.createElement("p");
    name.className = "item-name";
    name.textContent = item.text;

    const meta = document.createElement("p");
    meta.className = "item-meta";
    meta.textContent = `追加: ${item.addedBy}`;

    main.append(name, meta);

    const toggleBtn = document.createElement("button");
    toggleBtn.className = "chip-btn toggle-btn";
    toggleBtn.setAttribute("data-id", item.id);
    toggleBtn.textContent = item.done ? "未完了に戻す" : "完了";

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "danger-btn delete-btn";
    deleteBtn.setAttribute("data-id", item.id);
    deleteBtn.textContent = "削除";

    li.append(main, toggleBtn, deleteBtn);
    listEl.append(li);
  }

  emptyStateEl.hidden = state.items.length > 0;
  renderHistory();
  updateLissuMessage(eventType);
}

function renderHistory() {
  historyListEl.innerHTML = "";
  const recent = state.items.slice(0, 4);

  if (recent.length === 0) {
    const li = document.createElement("li");
    li.textContent = "まだありません";
    historyListEl.append(li);
    return;
  }

  for (const item of recent) {
    const li = document.createElement("li");
    li.textContent = `${item.text} (${item.addedBy})`;
    historyListEl.append(li);
  }
}

function updateLissuMessage(eventType) {
  if (state.items.length === 0) {
    lissuMessageEl.textContent = pickMessage("empty");
    return;
  }

  if (eventType && messagePool[eventType]) {
    lissuMessageEl.textContent = pickMessage(eventType);
    return;
  }

  const doneCount = state.items.filter((item) => item.done).length;
  if (doneCount > 0) {
    lissuMessageEl.textContent = `${doneCount}こ完了しているよ。あと${state.items.length - doneCount}こだね。`;
    return;
  }

  lissuMessageEl.textContent = "リストが増えてきたね。買い忘れがないように見てみよう。";
}

function pickMessage(type) {
  const messages = messagePool[type];
  const idx = Math.floor(Math.random() * messages.length);
  return messages[idx];
}

function loadState() {
  const base = {
    activeUser: "おとうさん",
    items: []
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return base;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.items) || typeof parsed.activeUser !== "string") {
      return base;
    }

    const validUsers = new Set(["おとうさん", "おかあさん", "こども"]);
    const activeUser = validUsers.has(parsed.activeUser) ? parsed.activeUser : "おとうさん";

    const items = parsed.items
      .filter((item) => item && typeof item.text === "string" && typeof item.addedBy === "string")
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : crypto.randomUUID(),
        text: item.text.slice(0, 60),
        done: Boolean(item.done),
        addedBy: validUsers.has(item.addedBy) ? item.addedBy : "おとうさん",
        addedAt: typeof item.addedAt === "number" ? item.addedAt : Date.now()
      }));

    return { activeUser, items };
  } catch {
    return base;
  }
}

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
