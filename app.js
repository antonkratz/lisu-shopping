const STORAGE_KEY = "lissu-shopping-list-v1";
const ACTIVITY_STORAGE_KEY = "lissu-activities-v1";
const USERS = new Set(["おとうさん", "おかあさん", "こども"]);

const tabs = {
  shopping: { tab: document.getElementById("shopping-tab"), panel: document.getElementById("shopping-panel"), form: document.getElementById("shopping-form"), input: document.getElementById("shopping-input"), list: document.getElementById("shopping-list"), empty: document.getElementById("shopping-empty") },
  activities: { tab: document.getElementById("activities-tab"), panel: document.getElementById("activities-panel"), form: document.getElementById("activities-form"), input: document.getElementById("activities-input"), list: document.getElementById("activities-list"), empty: document.getElementById("activities-empty") }
};
const userSelect = document.getElementById("active-user");
const activityParticipantInputs = [...document.querySelectorAll('input[name="activity-participant"]')];
const introEl = document.getElementById("intro");
const lissuMessageEl = document.getElementById("lissu-message");
const historyTitleEl = document.getElementById("history-title");
const historyListEl = document.getElementById("history-list");
const calendarEl = document.getElementById("activity-calendar");
const calendarDaysEl = document.getElementById("calendar-days");
const calendarRangeEl = document.getElementById("calendar-range");
const previousWeekButton = document.getElementById("previous-week");
const nextWeekButton = document.getElementById("next-week");

let activeTab = "shopping";
let shopping = loadShopping();
let activityState = loadActivities();

Object.entries(tabs).forEach(([name, elements]) => {
  elements.tab.addEventListener("click", () => selectTab(name));
  elements.form.addEventListener("submit", (event) => addItem(event, name));
  elements.list.addEventListener("click", (event) => handleListClick(event, name));
});
userSelect.addEventListener("change", () => { shopping.activeUser = userSelect.value; persistShopping(); });
activityParticipantInputs.forEach((input) => input.addEventListener("change", () => {
  activityState.activeParticipants = selectedActivityParticipants();
  persist("activities");
}));
previousWeekButton.addEventListener("click", () => changeWeek(-7));
nextWeekButton.addEventListener("click", () => changeWeek(7));
render();

function selectTab(name) {
  activeTab = name;
  document.body.dataset.theme = name === "shopping" ? "meadow" : "forest";
  Object.entries(tabs).forEach(([tabName, elements]) => {
    const selected = tabName === name;
    elements.tab.classList.toggle("active", selected);
    elements.tab.setAttribute("aria-selected", String(selected));
    elements.panel.hidden = !selected;
  });
  render();
  tabs[name].input.focus();
}

function addItem(event, type) {
  event.preventDefault();
  const input = tabs[type].input;
  const text = input.value.trim();
  if (!text) return;
  const participants = type === "activities" ? selectedActivityParticipants() : [];
  if (type === "activities" && participants.length === 0) {
    lissuMessageEl.textContent = "予定に参加する人を1人以上えらんでね。";
    activityParticipantInputs[0].focus();
    return;
  }
  const item = { id: crypto.randomUUID(), text, done: false, addedBy: type === "shopping" ? shopping.activeUser : participants.join("・"), participants, activityDate: type === "activities" ? activityState.activeDate : "", addedAt: Date.now() };
  if (type === "shopping") shopping.items.unshift(item); else activityState.items.unshift(item);
  persist(type);
  render("added");
  event.currentTarget.reset();
  input.focus();
}

function handleListClick(event, type) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const itemId = target.getAttribute("data-id");
  if (!itemId) return;
  const items = type === "shopping" ? shopping.items : activityState.items;
  if (target.matches(".toggle-btn")) { const item = items.find((entry) => entry.id === itemId); if (item) item.done = !item.done; persist(type); render("completed"); }
  if (target.matches(".delete-btn")) { setItems(type, items.filter((item) => item.id !== itemId)); persist(type); render("removed"); }
}

function render(eventType = "") {
  userSelect.value = shopping.activeUser;
  activityParticipantInputs.forEach((input) => { input.checked = activityState.activeParticipants.includes(input.value); });
  renderList("shopping");
  renderList("activities");
  const isShopping = activeTab === "shopping";
  introEl.textContent = isShopping ? "草原で、買うものを楽しく管理しよう。" : "森のなかで、きょうの予定をゆっくり決めよう。";
  historyTitleEl.textContent = isShopping ? "さいきん追加したもの" : "この日の予定";
  calendarEl.hidden = isShopping;
  if (!isShopping) renderCalendar();
  renderHistory();
  updateLissuMessage(eventType);
}

function renderList(type) {
  const { list, empty } = tabs[type];
  const items = getItems(type);
  list.replaceChildren();
  for (const item of items) {
    const li = document.createElement("li"); li.className = `list-item${item.done ? " done" : ""}`;
    const main = document.createElement("div"); main.className = "item-main";
    const name = document.createElement("p"); name.className = "item-name"; name.textContent = item.text;
    const meta = document.createElement("p"); meta.className = "item-meta"; meta.textContent = type === "shopping" ? `追加: ${item.addedBy}` : `参加: ${formatParticipants(item)}`;
    main.append(name, meta);
    const toggle = document.createElement("button"); toggle.className = "chip-btn toggle-btn"; toggle.dataset.id = item.id; toggle.textContent = item.done ? "未完了に戻す" : "完了";
    const remove = document.createElement("button"); remove.className = "danger-btn delete-btn"; remove.dataset.id = item.id; remove.textContent = "削除";
    li.append(main, toggle, remove); list.append(li);
  }
  empty.hidden = items.length > 0;
}

function renderHistory() {
  const items = getItems(activeTab).slice(0, 4);
  historyListEl.replaceChildren();
  if (!items.length) { const li = document.createElement("li"); li.textContent = "まだありません"; historyListEl.append(li); return; }
  for (const item of items) { const li = document.createElement("li"); li.textContent = activeTab === "shopping" ? `${item.text} (${item.addedBy})` : `${item.text} (${formatParticipants(item)})`; historyListEl.append(li); }
}

function renderCalendar() {
  const days = getCalendarDays(activityState.calendarStart);
  calendarRangeEl.textContent = formatCalendarRange(days);
  calendarDaysEl.replaceChildren();
  for (const day of days) {
    const active = day.key === activityState.activeDate;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `calendar-day${active ? " active" : ""}${day.today ? " today" : ""}`;
    button.setAttribute("role", "listitem");
    button.setAttribute("aria-pressed", String(active));
    button.innerHTML = `<span>${day.label}</span><strong>${day.date}</strong>${active ? '<i aria-hidden="true">🐿</i>' : ""}`;
    button.addEventListener("click", () => { activityState.activeDate = day.key; persist("activities"); render(); });
    calendarDaysEl.append(button);
  }
}

function changeWeek(offset) {
  const start = dateFromKey(activityState.calendarStart);
  start.setDate(start.getDate() + offset);
  activityState.calendarStart = dateKey(start);
  activityState.activeDate = getCalendarDays(activityState.calendarStart)[0].key;
  persist("activities");
  render();
}

function updateLissuMessage(eventType) {
  const items = getItems(activeTab);
  const subject = activeTab === "shopping" ? "リスト" : "予定";
  if (!items.length) { lissuMessageEl.textContent = activeTab === "shopping" ? "草原は気持ちいいね。まずは買うものを1つ追加しよう。" : "森でひと休み。きょうやりたいことを1つ決めよう。"; return; }
  if (eventType === "added") { lissuMessageEl.textContent = "いいね。次に思いついたことも追加しよう。"; return; }
  if (eventType === "completed") { lissuMessageEl.textContent = "1つ終わったね。とてもいい調子。"; return; }
  if (eventType === "removed") { lissuMessageEl.textContent = "削除したよ。必要なものだけ残したよ。"; return; }
  const done = items.filter((item) => item.done).length;
  lissuMessageEl.textContent = done ? `${subject}が${done}こ終わったよ。あと${items.length - done}こだね。` : `${subject}を見ながら、きょうを楽しく過ごそう。`;
}

function getItems(type) { return type === "shopping" ? shopping.items : activityState.items.filter((item) => item.activityDate === activityState.activeDate); }
function setItems(type, items) { if (type === "shopping") shopping.items = items; else activityState.items = items; }
function persist(type) { if (type === "shopping") persistShopping(); else localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(activityState)); }
function persistShopping() { localStorage.setItem(STORAGE_KEY, JSON.stringify(shopping)); }
function loadShopping() { const saved = loadRaw(STORAGE_KEY); return { activeUser: USERS.has(saved?.activeUser) ? saved.activeUser : "おとうさん", items: normaliseItems(saved?.items, "おとうさん") }; }
function loadActivities() { const saved = loadRaw(ACTIVITY_STORAGE_KEY); const oldItems = Array.isArray(saved) ? saved : saved?.items; const activeParticipants = Array.isArray(saved?.activeParticipants) ? saved.activeParticipants.filter((participant) => USERS.has(participant)) : saved?.activeUser === "みんな" ? [...USERS] : USERS.has(saved?.activeUser) ? [saved.activeUser] : []; const calendarStart = isDateKey(saved?.calendarStart) ? saved.calendarStart : dateKey(new Date()); const days = getCalendarDays(calendarStart); const activeDate = days.some((day) => day.key === saved?.activeDate) ? saved.activeDate : days[0].key; return { activeParticipants, calendarStart, activeDate, items: normaliseItems(oldItems, "", activeDate) }; }
function loadRaw(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function normaliseItems(value, fallbackUser, fallbackDate = "") { return Array.isArray(value) ? value.filter((item) => item && typeof item.text === "string").map((item) => ({ id: typeof item.id === "string" ? item.id : crypto.randomUUID(), text: item.text.slice(0, 60), done: Boolean(item.done), addedBy: typeof item.addedBy === "string" ? item.addedBy : fallbackUser, participants: Array.isArray(item.participants) ? item.participants.filter((participant) => USERS.has(participant)) : [], activityDate: typeof item.activityDate === "string" ? item.activityDate : fallbackDate, addedAt: typeof item.addedAt === "number" ? item.addedAt : Date.now() })) : []; }
function selectedActivityParticipants() { return activityParticipantInputs.filter((input) => input.checked).map((input) => input.value); }
function formatParticipants(item) { return item.participants?.length ? item.participants.join("・") : item.addedBy || "未設定"; }
function getCalendarDays(startKey) { const labels = ["日", "月", "火", "水", "木", "金", "土"]; const days = []; const start = dateFromKey(startKey); const todayKey = dateKey(new Date()); for (let offset = 0; offset < 7; offset += 1) { const date = new Date(start); date.setDate(start.getDate() + offset); const key = dateKey(date); const today = key === todayKey; days.push({ key, label: today ? "きょう" : labels[date.getDay()], date: date.getDate(), today }); } return days; }
function dateKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function dateFromKey(key) { const [year, month, day] = key.split("-").map(Number); return new Date(year, month - 1, day); }
function isDateKey(value) { return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(dateFromKey(value).getTime()); }
function formatCalendarRange(days) { return `${days[0].date}日から${days[days.length - 1].date}日まで`; }
