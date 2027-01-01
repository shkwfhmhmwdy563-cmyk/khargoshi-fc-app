import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBj-bVktz5vIputHkNMYVMrRzeAOD5Xtjk",
  authDomain: "hormoz-united.firebaseapp.com",
  projectId: "hormoz-united",
  storageBucket: "hormoz-united.firebasestorage.app",
  messagingSenderId: "309041153806",
  appId: "1:309041153806:web:a3345a2a8416cf964d795f",
  measurementId: "G-4JEBQKCHJR"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- وضعیت شبکه و اعلان ---
const toastEl = document.getElementById("toast");
let toastTimer;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

const netBadge = document.createElement("div");
netBadge.className = "net-badge";
document.body.append(netBadge);
function syncNetworkStatus() {
  const online = navigator.onLine;
  netBadge.textContent = online ? "آنلاین" : "آفلاین — اتصال اینترنت را چک کن";
  netBadge.dataset.state = online ? "online" : "offline";
}
window.addEventListener("online", syncNetworkStatus);
window.addEventListener("offline", syncNetworkStatus);
syncNetworkStatus();

// --- ۱. تب‌ها ---
const tabButtons = document.querySelectorAll(".tab-btn[data-tab]");
const tabPanels = document.querySelectorAll(".tab-panel");

function openTab(tabId) {
  tabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabId));
  tabPanels.forEach((panel) => panel.classList.toggle("active", panel.id === tabId));
}
tabButtons.forEach((btn) => btn.addEventListener("click", () => openTab(btn.dataset.tab)));

// --- ۲. بازیکنان (شماره پیراهن + وضعیت آمادگی) ---
const playerForm = document.getElementById("player-form");
const playerNameInput = document.getElementById("player-name");
const playerPosInput = document.getElementById("player-pos");
const playerSearchInput = document.getElementById("player-search");
const playerCountEl = document.getElementById("player-count");
const posFiltersEl = document.getElementById("pos-filters");
const playerListEl = document.getElementById("player-list");

let playerNumberInput = document.getElementById("player-number");
let playerStatusSelect = document.getElementById("player-status");

if (playerForm && !playerNumberInput) {
  playerNumberInput = document.createElement("input");
  playerNumberInput.id = "player-number";
  playerNumberInput.type = "number";
  playerNumberInput.min = "1";
  playerNumberInput.max = "99";
  playerNumberInput.placeholder = "شماره پیراهن (اختیاری)";

  playerStatusSelect = document.createElement("select");
  playerStatusSelect.id = "player-status";
  ["آماده", "مصدوم", "غایب"].forEach((st) => {
    const opt = document.createElement("option");
    opt.value = st;
    opt.textContent = `وضعیت: ${st}`;
    playerStatusSelect.append(opt);
  });

  const submitBtn = playerForm.querySelector('button[type="submit"]');
  playerForm.insertBefore(playerNumberInput, submitBtn);
  playerForm.insertBefore(playerStatusSelect, submitBtn);
}

const rosterDatalist = document.createElement("datalist");
rosterDatalist.id = "roster-datalist";
document.body.append(rosterDatalist);

let allPlayers = [];
let activePosFilter = "all";

function syncRosterDatalist() {
  rosterDatalist.replaceChildren(
    ...allPlayers.map((p) => {
      const opt = document.createElement("option");
      const numPart = p.number ? `#${p.number} ` : "";
      opt.value = `${numPart}${p.name} (${p.pos})`;
      return opt;
    })
  );
}

function renderPlayers() {
  const q = (playerSearchInput?.value || "").trim().toLowerCase();
  const readyCount = allPlayers.filter((p) => (p.status || "آماده") === "آماده").length;

  const filtered = allPlayers.filter((p) => {
    const posMatch = activePosFilter === "all" || (p.pos || "").includes(activePosFilter);
    const textMatch =
      !q ||
      (p.name || "").toLowerCase().includes(q) ||
      (p.pos || "").toLowerCase().includes(q) ||
      String(p.number || "").includes(q);
    return posMatch && textMatch;
  });

  if (playerCountEl) {
    playerCountEl.textContent = `تعداد بازیکنان: ${filtered.length} | آماده: ${readyCount}`;
  }
  if (!playerListEl) return;

  const nodes = filtered.map((p) => {
    const row = document.createElement("div");
    row.className = "player-row";

    const info = document.createElement("span");
    const numLabel = p.number ? `#${p.number} ` : "";
    info.textContent = `${numLabel}${p.name} — ${p.pos}`;

    const statusSel = document.createElement("select");
    statusSel.className = "status-select";
    ["آماده", "مصدوم", "غایب"].forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      opt.selected = (p.status || "آماده") === st;
      statusSel.append(opt);
    });
    statusSel.addEventListener("change", async () => {
      try {
        await updateDoc(doc(db, "players", p.id), { status: statusSel.value });
        showToast("وضعیت بازیکن به‌روز شد");
      } catch (err) {
        console.error(err);
        showToast("خطا در تغییر وضعیت");
      }
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.textContent = "حذف";
    delBtn.addEventListener("click", async () => {
      try {
        await deleteDoc(doc(db, "players", p.id));
        showToast("بازیکن حذف شد");
      } catch (err) {
        console.error(err);
        showToast("خطا در حذف بازیکن");
      }
    });

    row.append(info, statusSel, delBtn);
    return row;
  });

  playerListEl.replaceChildren(...nodes);
}

playerForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = (playerNameInput?.value || "").trim().slice(0, 60);
  const pos = (playerPosInput?.value || "").trim().slice(0, 40);
  if (!name || !pos) return;

  const rawNum = Number(playerNumberInput?.value || "");
  const number = Number.isInteger(rawNum) && rawNum >= 1 && rawNum <= 99 ? rawNum : null;
  const status = playerStatusSelect?.value || "آماده";

  const submitBtn = playerForm.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  try {
    await addDoc(collection(db, "players"), {
      name,
      pos,
      number,
      status,
      createdAt: serverTimestamp()
    });
    playerForm.reset();
    if (playerStatusSelect) playerStatusSelect.value = "آماده";
    showToast("بازیکن ثبت شد");
  } catch (err) {
    console.error(err);
    showToast("ثبت بازیکن انجام نشد");
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

playerSearchInput?.addEventListener("input", renderPlayers);
posFiltersEl?.addEventListener("click", (e) => {
  const btn = e.target.closest(".chip-btn[data-pos]");
  if (!btn) return;
  activePosFilter = btn.dataset.pos;
  posFiltersEl.querySelectorAll(".chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
  renderPlayers();
});

onSnapshot(
  query(collection(db, "players"), orderBy("createdAt", "desc")),
  (snap) => {
    allPlayers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderPlayers();
    syncRosterDatalist();
  },
  (err) => {
    console.error(err);
    showToast("خطا در دریافت لیست بازیکنان");
  }
);

// --- ۳. ترکیب (انتخاب سریع + خروجی آماده) ---
const formationSelect = document.getElementById("formation-select");
const saveLineupBtn = document.getElementById("save-lineup-btn");
const copyLineupBtn = document.getElementById("copy-lineup-btn");
const lineupStatusEl = document.getElementById("lineup-status");
const pitchSlotsEl = document.getElementById("pitch-slots");

const FORMATIONS = {
  "futsal-5": { title: "فوتسال ۵ نفره", roles: ["دروازه‌بان", "عقب", "بال راست", "بال چپ", "راس"] },
  "field-7": { title: "چمن ۷ نفره", roles: ["دروازه‌بان", "دفاع راست", "دفاع وسط", "دفاع چپ", "هافبک راست", "هافبک چپ", "مهاجم"] },
  "field-11": {
    title: "چمن ۱۱ نفره",
    roles: [
      "دروازه‌بان", "دفاع راست", "قلب دفاع ۱", "قلب دفاع ۲", "دفاع چپ",
      "هافبک دفاعی", "هافبک راست", "هافبک چپ", "وینگر راست", "وینگر چپ", "مهاجم"
    ]
  }
};

let currentSlots = {};

function getFormationMeta() {
  return FORMATIONS[formationSelect?.value || "futsal-5"] || FORMATIONS["futsal-5"];
}

function updateLineupStatus() {
  const { roles } = getFormationMeta();
  const filled = roles.filter((_, i) => (currentSlots[`slot_${i}`] || "").trim().length > 0).length;
  if (lineupStatusEl) lineupStatusEl.textContent = `تکمیل ترکیب: ${filled}/${roles.length}`;
}

function renderPitchSlots() {
  if (!pitchSlotsEl) return;
  const { roles } = getFormationMeta();

  const inputs = roles.map((role, i) => {
    const key = `slot_${i}`;
    const wrap = document.createElement("div");
    wrap.className = "slot-card";

    const label = document.createElement("label");
    label.textContent = role;

    const input = document.createElement("input");
    input.type = "text";
    input.setAttribute("list", "roster-datalist");
    input.placeholder = "انتخاب یا تایپ نام بازیکن";
    input.value = currentSlots[key] || "";
    input.addEventListener("input", () => {
      currentSlots[key] = input.value;
      updateLineupStatus();
    });

    wrap.append(label, input);
    return wrap;
  });

  pitchSlotsEl.replaceChildren(...inputs);
  updateLineupStatus();
}

formationSelect?.addEventListener("change", renderPitchSlots);

const lineupDocRef = doc(db, "lineups", "current");
onSnapshot(
  lineupDocRef,
  (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      if (data.formation && formationSelect) formationSelect.value = data.formation;
      currentSlots = { ...(data.slots || {}) };
    }
    renderPitchSlots();
  },
  (err) => console.error(err)
);

saveLineupBtn?.addEventListener("click", async () => {
  try {
    await setDoc(
      lineupDocRef,
      {
        formation: formationSelect?.value || "futsal-5",
        slots: currentSlots,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    showToast("ترکیب ذخیره شد");
  } catch (err) {
    console.error(err);
    showToast("ذخیره ترکیب انجام نشد");
  }
});

copyLineupBtn?.addEventListener("click", async () => {
  const { title, roles } = getFormationMeta();
  const filled = roles.filter((_, i) => (currentSlots[`slot_${i}`] || "").trim().length > 0).length;
  const lines = roles.map((role, i) => `• ${role}: ${currentSlots[`slot_${i}`] || "-"}`);
  const shareText = `⚽ ترکیب Varzesh-khargoshi46 (${title} | ${filled}/${roles.length})\n${lines.join("\n")}`;

  try {
    await navigator.clipboard.writeText(shareText);
    showToast("متن آماده کپی شد");
  } catch {
    showToast("کپی خودکار در این مرورگر ممکن نشد");
  }
});

// --- ۴. چت تیم (ساعت فارسی + پیام‌های من) ---
const chatMessagesEl = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");

const SENDER_KEY = "vk_sender";
let senderInput = document.getElementById("chat-sender");
if (!senderInput && chatForm) {
  senderInput = document.createElement("input");
  senderInput.id = "chat-sender";
  senderInput.type = "text";
  senderInput.maxLength = 40;
  senderInput.placeholder = "نام شما در چت";
  chatForm.prepend(senderInput);
}
if (senderInput && !senderInput.value) {
  senderInput.value = localStorage.getItem(SENDER_KEY) || "محمد محمودی";
}

function formatMsgTime(ts) {
  const date = ts?.toDate ? ts.toDate() : null;
  if (!date) return "در حال ارسال...";
  return new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(date);
}

chatForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = (chatInput?.value || "").trim().slice(0, 500);
  if (!text) return;

  const sender =
    (senderInput?.value || localStorage.getItem(SENDER_KEY) || "بازیکن")
      .trim()
      .slice(0, 40) || "بازیکن";
  localStorage.setItem(SENDER_KEY, sender);

  const submitBtn = chatForm.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  try {
    await addDoc(collection(db, "messages"), {
      text,
      sender,
      createdAt: serverTimestamp()
    });
    if (chatInput) chatInput.value = "";
  } catch (err) {
    console.error(err);
    showToast("ارسال پیام انجام نشد");
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

onSnapshot(
  query(collection(db, "messages"), orderBy("createdAt", "asc")),
  (snap) => {
    if (!chatMessagesEl) return;
    const currentSender = (localStorage.getItem(SENDER_KEY) || "").trim();
    const shouldStickBottom =
      chatMessagesEl.scrollHeight - chatMessagesEl.scrollTop - chatMessagesEl.clientHeight < 120;

    const rows = snap.docs.map((d) => {
      const msg = d.data();
      const isMine = currentSender && msg.sender === currentSender;

      const row = document.createElement("div");
      row.className = isMine ? "chat-item chat-item--mine" : "chat-item";

      const head = document.createElement("div");
      head.className = "chat-meta";

      const nameEl = document.createElement("strong");
      nameEl.textContent = msg.sender || "ناشناس";

      const timeEl = document.createElement("time");
      timeEl.textContent = formatMsgTime(msg.createdAt);

      head.append(nameEl, timeEl);

      const textEl = document.createElement("p");
      textEl.textContent = msg.text || "";

      row.append(head, textEl);
      return row;
    });

    chatMessagesEl.replaceChildren(...rows);
    if (shouldStickBottom) chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  },
  (err) => console.error(err)
);
