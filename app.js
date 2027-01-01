import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBj-bVktz5vIputHkNMYVMrRzeAOD5Xtjk",
  authDomain: "hormoz-united.firebaseapp.com",
  projectId: "hormoz-united",
  storageBucket: "hormoz-united.firebasestorage.app",
  messagingSenderId: "309041153806",
  appId: "1:309041153806:web:a3345a2a8416cf964d795f"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- Tabs ---
const tabBtns = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.tab;
    tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
    tabPanels.forEach((p) => p.classList.toggle("active", p.id === targetId));
  });
});

// --- Toast ---
const toastEl = document.getElementById("toast");
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  setTimeout(() => toastEl.classList.remove("show"), 2500);
}

// --- Players ---
const playerForm = document.getElementById("player-form");
const playerNameInput = document.getElementById("player-name");
const playerPosInput = document.getElementById("player-pos");
const playerSearchInput = document.getElementById("player-search");
const playerCountEl = document.getElementById("player-count");
const posFiltersEl = document.getElementById("pos-filters");
const playerListEl = document.getElementById("player-list");

let playersCache = [];
let activePosFilter = "all";

if (posFiltersEl) {
  posFiltersEl.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip-btn");
    if (!chip) return;
    activePosFilter = chip.dataset.pos || "all";
    posFiltersEl.querySelectorAll(".chip-btn").forEach((c) => c.classList.toggle("active", c === chip));
    renderPlayers();
  });
}

if (playerSearchInput) {
  playerSearchInput.addEventListener("input", renderPlayers);
}

function renderPlayers() {
  if (!playerListEl) return;
  const term = (playerSearchInput?.value || "").trim().toLowerCase();

  const filtered = playersCache.filter((p) => {
    const matchesPos = activePosFilter === "all" || (p.pos || "").includes(activePosFilter);
    const matchesTerm =
      !term ||
      (p.name || "").toLowerCase().includes(term) ||
      (p.pos || "").toLowerCase().includes(term);
    return matchesPos && matchesTerm;
  });

  if (playerCountEl) {
    playerCountEl.textContent = `تعداد بازیکنان: ${playersCache.length}`;
  }

  playerListEl.innerHTML = "";
  filtered.forEach((p) => {
    const row = document.createElement("div");
    row.className = "player-item";

    const info = document.createElement("span");
    info.textContent = `${p.name} — ${p.pos || ""}`;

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

    row.append(info, delBtn);
    playerListEl.appendChild(row);
  });

  renderLineupSlots();
}

if (playerForm) {
  playerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = playerNameInput?.value.trim() || "";
    const pos = playerPosInput?.value.trim() || "";
    if (!name || !pos) return;

    try {
      await addDoc(collection(db, "players"), {
        name,
        pos,
        createdAt: serverTimestamp()
      });
      playerNameInput.value = "";
      playerPosInput.value = "";
      showToast("بازیکن ثبت شد");
    } catch (err) {
      console.error(err);
      showToast("خطا در ثبت بازیکن (قوانین Firestore را چک کنید)");
    }
  });
}

const qPlayers = query(collection(db, "players"), orderBy("createdAt", "desc"));
onSnapshot(
  qPlayers,
  (snap) => {
    playersCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderPlayers();
  },
  (err) => {
    console.error(err);
    showToast("خطا در دریافت لیست بازیکنان");
  }
);

// --- Lineup ---
const FORMATIONS = {
  "futsal-5": ["دروازه‌بان", "عقب‌گیر", "بال راست", "بال چپ", "راس"],
  "field-7": ["دروازه‌بان", "مدافع راست", "مدافع چپ", "هافبک وسط", "وینگر راست", "وینگر چپ", "مهاجم"],
  "field-11": [
    "دروازه‌بان", "دفاع راست", "دفاع وسط ۱", "دفاع وسط ۲", "دفاع چپ",
    "هافبک دفاعی", "هافبک وسط ۱", "هافبک وسط ۲", "وینگر راست", "وینگر چپ", "مهاجم"
  ]
};

const formationSelect = document.getElementById("formation-select");
const pitchSlotsEl = document.getElementById("pitch-slots");
const lineupStatusEl = document.getElementById("lineup-status");
const saveLineupBtn = document.getElementById("save-lineup-btn");
const copyLineupBtn = document.getElementById("copy-lineup-btn");

let currentSlots = {};

function renderLineupSlots() {
  if (!formationSelect || !pitchSlotsEl) return;
  const mode = formationSelect.value;
  const roles = FORMATIONS[mode] || FORMATIONS["futsal-5"];
  const savedForMode = currentSlots[mode] || {};

  pitchSlotsEl.innerHTML = "";
  let filled = 0;

  roles.forEach((role, idx) => {
    const slotWrap = document.createElement("div");
    slotWrap.className = "pitch-slot";

    const label = document.createElement("label");
    label.textContent = role;

    const select = document.createElement("select");
    const emptyOpt = document.createElement("option");
    emptyOpt.value = "";
    emptyOpt.textContent = "انتخاب بازیکن...";
    select.appendChild(emptyOpt);

    playersCache.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.name;
      opt.textContent = `${p.name} (${p.pos || ""})`;
      if (savedForMode[idx] === p.name) opt.selected = true;
      select.appendChild(opt);
    });

    if (savedForMode[idx]) filled++;

    select.addEventListener("change", () => {
      currentSlots[mode] = currentSlots[mode] || {};
      currentSlots[mode][idx] = select.value;
      renderLineupSlots();
    });

    slotWrap.append(label, select);
    pitchSlotsEl.appendChild(slotWrap);
  });

  if (lineupStatusEl) {
    lineupStatusEl.textContent = `تکمیل ترکیب: ${filled}/${roles.length}`;
  }
}

onSnapshot(doc(db, "lineups", "current"), (snap) => {
  if (snap.exists()) {
    currentSlots = snap.data().slots || {};
    renderLineupSlots();
  }
});

if (formationSelect) {
  formationSelect.addEventListener("change", renderLineupSlots);
}

if (saveLineupBtn) {
  saveLineupBtn.addEventListener("click", async () => {
    try {
      await setDoc(doc(db, "lineups", "current"), {
        slots: currentSlots,
        updatedAt: serverTimestamp()
      });
      showToast("ترکیب ذخیره شد");
    } catch (err) {
      console.error(err);
      showToast("خطا در ذخیره ترکیب");
    }
  });
}

if (copyLineupBtn) {
  copyLineupBtn.addEventListener("click", async () => {
    const mode = formationSelect?.value || "futsal-5";
    const roles = FORMATIONS[mode] || [];
    const saved = currentSlots[mode] || {};
    const text = roles.map((r, i) => `${r}: ${saved[i] || "—"}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("ترکیب کپی شد");
    } catch {
      showToast("کپی انجام نشد");
    }
  });
}

// --- Chat ---
const chatMessagesEl = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");

if (chatForm) {
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = chatInput?.value.trim() || "";
    if (!text) return;
    try {
      await addDoc(collection(db, "messages"), {
        text,
        createdAt: serverTimestamp()
      });
      chatInput.value = "";
    } catch (err) {
      console.error(err);
      showToast("خطا در ارسال پیام");
    }
  });
}

const qMessages = query(collection(db, "messages"), orderBy("createdAt", "asc"));
onSnapshot(
  qMessages,
  (snap) => {
    if (!chatMessagesEl) return;
    chatMessagesEl.innerHTML = "";
    snap.forEach((d) => {
      const item = document.createElement("div");
      item.className = "chat-msg";
      item.textContent = d.data().text || "";
      chatMessagesEl.appendChild(item);
    });
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  },
  (err) => {
    console.error(err);
    showToast("خطا در دریافت پیام‌ها");
  }
);

renderLineupSlots();
