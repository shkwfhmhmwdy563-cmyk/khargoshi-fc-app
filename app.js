import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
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
  });

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    await addDoc(collection(db, "messages"), { text, createdAt: serverTimestamp() });
    chatInput.value = "";
  });
}

const playerForm = document.getElementById("player-form");
const playerName = document.getElementById("player-name");
const playerPos = document.getElementById("player-pos");
const playerList = document.getElementById("player-list");
let playersCache = [];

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
      row.innerHTML = `<strong>${data.name}</strong><span>${data.pos}</span>`;
      playerList.appendChild(row);
    });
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
  });
}

const formationSelect = document.getElementById("formation-select");
const pitchSlots = document.getElementById("pitch-slots");
const saveLineupBtn = document.getElementById("save-lineup-btn");
let currentLineup = {};

const formations = {
  "futsal-5": ["دروازه‌بان", "عقب", "بال راست", "بال چپ", "راس"],
  "field-7": ["GK", "دفاع چپ", "دفاع راست", "هافبک", "وینگر چپ", "وینگر راست", "مهاجم"],
  "field-11": ["GK", "LB", "CB1", "CB2", "RB", "CM1", "CM2", "CAM", "LW", "RW", "ST"]
};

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
        (p) => `<option value="${p.name}" ${currentLineup[key] === p.name ? "selected" : ""}>${p.name}</option>`
      )
    ].join("");
    card.innerHTML = `<small>${role}</small><select data-slot="${key}">${options}</select>`;
    pitchSlots.appendChild(card);
  });
}

formationSelect?.addEventListener("change", renderPitchSlots);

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
});
