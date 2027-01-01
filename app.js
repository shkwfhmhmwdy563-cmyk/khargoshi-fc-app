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
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// پیام کوتاه (Toast)
const toastEl = document.getElementById("toast");
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("show"), 1800);
}

// تب‌ها
const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");
tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabButtons.forEach((b) => b.classList.remove("active"));
    tabPanels.forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab)?.classList.add("active");
  });
});

// چت تیم
const chatList = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");

if (chatForm && chatInput && chatList) {
  const q = query(collection(db, "messages"), orderBy("createdAt", "asc"));
  onSnapshot(q, (snapshot) => {
    chatList.innerHTML = "";
    snapshot.forEach((docSnap) => {
      const item = document.createElement("div");
      item.className = "chat-msg";
      item.textContent = docSnap.data().text || "";
      chatList.appendChild(item);
    });
    chatList.scrollTop = chatList.scrollHeight;
  });

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    await addDoc(collection(db, "messages"), { text, createdAt: serverTimestamp() });
    chatInput.value = "";
    showToast("پیام ارسال شد");
  });
}

// بازیکنان + جستجو + فیلتر پست + حذف
const playerForm = document.getElementById("player-form");
const playerName = document.getElementById("player-name");
const playerPos = document.getElementById("player-pos");
const playerList = document.getElementById("player-list");
const playerSearchInput = document.getElementById("player-search");
const playerCountEl = document.getElementById("player-count");
const posFiltersEl = document.getElementById("pos-filters");

let playersCache = [];
let activePosFilter = "all";

function applyPlayerSearchFilter() {
  const q = (playerSearchInput?.value || "").trim().toLowerCase();
  let visibleCount = 0;

  playerList?.querySelectorAll(".player-item").forEach((row) => {
    const posText = (row.dataset.pos || "").toLowerCase();
    const matchesText = !q || row.textContent.toLowerCase().includes(q);
    const matchesPos =
      activePosFilter === "all" || posText.includes(activePosFilter.toLowerCase());
    const show = matchesText && matchesPos;
    row.style.display = show ? "" : "none";
    if (show) visibleCount++;
  });

  if (playerCountEl) {
    playerCountEl.textContent = `تعداد بازیکنان: ${visibleCount}`;
  }
}

playerSearchInput?.addEventListener("input", applyPlayerSearchFilter);

posFiltersEl?.addEventListener("click", (e) => {
  const btn = e.target.closest(".chip-btn");
  if (!btn) return;
  posFiltersEl.querySelectorAll(".chip-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  activePosFilter = btn.dataset.pos || "all";
  applyPlayerSearchFilter();
});

if (playerForm && playerList) {
  const pq = query(collection(db, "players"), orderBy("name", "asc"));
  onSnapshot(pq, (snapshot) => {
    playersCache = [];
    playerList.innerHTML = "";

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      playersCache.push({ id: docSnap.id, ...data });

      const row = document.createElement("div");
      row.className = "player-item";
      row.dataset.pos = data.pos || "";
      row.innerHTML = `
        <div class="player-info">
          <strong>${data.name || ""}</strong>
          <span>${data.pos || ""}</span>
        </div>
        <button type="button" class="remove-btn" data-id="${docSnap.id}">حذف</button>
      `;

      row.querySelector(".remove-btn")?.addEventListener("click", async () => {
        await deleteDoc(doc(db, "players", docSnap.id));
        showToast("بازیکن حذف شد");
      });

      playerList.appendChild(row);
    });

    applyPlayerSearchFilter();
    renderPitchSlots();
  });

  playerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = playerName.value.trim();
    const pos = playerPos.value.trim();
    if (!name || !pos) return;
    await addDoc(collection(db, "players"), { name, pos });
    playerName.value = "";
    playerPos.value = "";
    showToast("بازیکن ثبت شد ✅");
  });
}

// ترکیب زمین + وضعیت + هایلایت تکراری + کپی متن
const formationSelect = document.getElementById("formation-select");
const pitchSlots = document.getElementById("pitch-slots");
const saveLineupBtn = document.getElementById("save-lineup-btn");
const copyLineupBtn = document.getElementById("copy-lineup-btn");
const lineupStatusEl = document.getElementById("lineup-status");
let currentLineup = {};

const formations = {
  "futsal-5": ["دروازه‌بان", "عقب", "بال راست", "بال چپ", "راس"],
  "field-7": ["GK", "دفاع چپ", "دفاع راست", "هافبک", "وینگر چپ", "وینگر راست", "مهاجم"],
  "field-11": ["GK", "LB", "CB1", "CB2", "RB", "CM1", "CM2", "CAM", "LW", "RW", "ST"]
};

function getCurrentLineupSummary() {
  if (!pitchSlots || !formationSelect) {
    return { text: "", filled: 0, total: 0, duplicates: [] };
  }
  const selects = Array.from(pitchSlots.querySelectorAll("select[data-slot]"));
  const chosenNames = selects.map((s) => s.value).filter(Boolean);
  const duplicates = chosenNames.filter((name, i) => chosenNames.indexOf(name) !== i);

  const lines = selects.map((sel, idx) => {
    const role = sel.parentElement?.querySelector("small")?.textContent || `پست ${idx + 1}`;
    return `${role}: ${sel.value || "خالی"}`;
  });

  const text = [
    `⚽ ترکیب Varzesh-khargoshi46 (${formationSelect.value})`,
    ...lines
  ].join("\n");

  return {
    text,
    filled: chosenNames.length,
    total: selects.length,
    duplicates: [...new Set(duplicates)]
  };
}

function updateLineupStatus() {
  if (!lineupStatusEl || !pitchSlots) return;
  const { filled, total, duplicates } = getCurrentLineupSummary();
  const dupSet = new Set(duplicates);

  pitchSlots.querySelectorAll(".slot-card").forEach((card) => {
    const val = card.querySelector("select[data-slot]")?.value || "";
    card.classList.toggle("duplicate", Boolean(val && dupSet.has(val)));
  });

  const dupMsg = duplicates.length ? ` | تکراری: ${duplicates.join("، ")}` : "";
  lineupStatusEl.textContent = `تکمیل ترکیب: ${filled}/${total}${dupMsg}`;
}

function renderPitchSlots() {
  if (!pitchSlots || !formationSelect) return;
  const slots = formations[formationSelect.value] || formations["futsal-5"];
  pitchSlots.innerHTML = "";

  slots.forEach((role, index) => {
    const key = `slot_${index}`;
    const card = document.createElement("div");
    card.className = "slot-card";
    const options = [
      `<option value="">-- انتخاب بازیکن --</option>`,
      ...playersCache.map(
        (p) =>
          `<option value="${p.name}" ${currentLineup[key] === p.name ? "selected" : ""}>${p.name}</option>`
      )
    ].join("");
    card.innerHTML = `<small>${role}</small><select data-slot="${key}">${options}</select>`;
    pitchSlots.appendChild(card);
  });

  updateLineupStatus();
}

formationSelect?.addEventListener("change", renderPitchSlots);
pitchSlots?.addEventListener("change", updateLineupStatus);

onSnapshot(doc(db, "lineups", "current"), (snap) => {
  if (snap.exists()) {
    const data = snap.data();
    if (data.formation && formationSelect) formationSelect.value = data.formation;
    currentLineup = data.slots || {};
    renderPitchSlots();
  }
});

saveLineupBtn?.addEventListener("click", async () => {
  const slots = {};
  pitchSlots?.querySelectorAll("select[data-slot]").forEach((sel) => {
    slots[sel.dataset.slot] = sel.value;
  });
  await setDoc(doc(db, "lineups", "current"), {
    formation: formationSelect?.value || "futsal-5",
    slots,
    updatedAt: serverTimestamp()
  });
  showToast("ترکیب ذخیره شد ✅");
  updateLineupStatus();
});

copyLineupBtn?.addEventListener("click", async () => {
  const { text } = getCurrentLineupSummary();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast("ترکیب کپی شد ✅");
  } catch {
    prompt("متن ترکیب را کپی کن:", text);
  }
});
