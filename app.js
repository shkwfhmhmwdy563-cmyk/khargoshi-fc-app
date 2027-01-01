import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "hormoz-united.firebaseapp.com",
  projectId: "hormoz-united",
  storageBucket: "hormoz-united.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- ۱. مدیریت تب‌ها (حتماً اول اجرا شود تا چت و ترکیب قفل نشوند) ---
const tabButtons = document.querySelectorAll("[data-tab]");
const tabPanels = document.querySelectorAll("[data-panel]");

function switchTab(tabName) {
  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  tabPanels.forEach((panel) => {
    const isMatch = panel.dataset.panel === tabName;
    panel.classList.toggle("active", isMatch);
    panel.hidden = !isMatch;
  });
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// --- ۲. بازیکنان (players) ---
const playerNameInput = document.getElementById("playerName");
const playerPosInput = document.getElementById("playerPos");
const addPlayerBtn = document.getElementById("addPlayerBtn");
const playersList = document.getElementById("playersList");
const playersCount = document.getElementById("playersCount");

addPlayerBtn?.addEventListener("click", async () => {
  const name = (playerNameInput?.value || "").trim().slice(0, 60);
  const pos = (playerPosInput?.value || "").trim().slice(0, 40);
  if (!name || !pos) return;

  addPlayerBtn.disabled = true;
  try {
    await addDoc(collection(db, "players"), {
      name,
      pos,
      createdAt: serverTimestamp()
    });
    if (playerNameInput) playerNameInput.value = "";
    if (playerPosInput) playerPosInput.value = "";
  } catch (err) {
    console.error("خطای ثبت بازیکن:", err);
  } finally {
    addPlayerBtn.disabled = false;
  }
});

onSnapshot(
  query(collection(db, "players"), orderBy("createdAt", "desc")),
  (snap) => {
    if (playersCount) playersCount.textContent = String(snap.size);
    if (!playersList) return;

    const items = snap.docs.map((d) => {
      const data = d.data();
      const li = document.createElement("li");
      li.textContent = `${data.name || ""} — ${data.pos || ""}`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "حذف";
      delBtn.addEventListener("click", () => deleteDoc(doc(db, "players", d.id)));

      li.append(" ", delBtn);
      return li;
    });
    playersList.replaceChildren(...items);
  },
  (err) => console.error("خطای خواندن بازیکنان:", err)
);

// --- ۳. ترکیب فعلی (lineups/current) ---
const lineupSaveBtn = document.getElementById("saveLineupBtn");
const lineupRef = doc(db, "lineups", "current");

lineupSaveBtn?.addEventListener("click", async () => {
  const slots = {};
  document.querySelectorAll("[data-slot]").forEach((el) => {
    slots[el.dataset.slot] = (el.value || "").trim();
  });

  try {
    await setDoc(
      lineupRef,
      { slots, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (err) {
    console.error("خطای ذخیره ترکیب:", err);
  }
});

// --- ۴. چت تیم با نام فرستنده (messages) ---
const senderInput = document.getElementById("chatSender");
const chatInput = document.getElementById("chatInput");
const sendMessageBtn = document.getElementById("sendMessageBtn");
const chatForm = document.getElementById("chatForm");
const messagesList = document.getElementById("messagesList");

const SENDER_KEY = "vk_sender";
const savedSender = localStorage.getItem(SENDER_KEY) || "محمد محمودی";
if (senderInput && !senderInput.value) senderInput.value = savedSender;

async function sendTeamMessage(event) {
  event?.preventDefault();
  const text = (chatInput?.value || "").trim().slice(0, 500);
  if (!text) return;

  const sender =
    (senderInput?.value || localStorage.getItem(SENDER_KEY) || "بازیکن")
      .trim()
      .slice(0, 40) || "بازیکن";
  localStorage.setItem(SENDER_KEY, sender);

  if (sendMessageBtn) sendMessageBtn.disabled = true;
  try {
    await addDoc(collection(db, "messages"), {
      text,
      sender,
      createdAt: serverTimestamp()
    });
    if (chatInput) chatInput.value = "";
  } catch (err) {
    console.error("خطای ارسال پیام:", err);
  } finally {
    if (sendMessageBtn) sendMessageBtn.disabled = false;
  }
}

chatForm?.addEventListener("submit", sendTeamMessage);
sendMessageBtn?.addEventListener("click", sendTeamMessage);

onSnapshot(
  query(collection(db, "messages"), orderBy("createdAt", "asc")),
  (snap) => {
    if (!messagesList) return;
    const rows = snap.docs.map((d) => {
      const msg = d.data();
      const row = document.createElement("div");
      row.className = "chat-item";

      const senderEl = document.createElement("strong");
      senderEl.textContent = msg.sender || "ناشناس";

      const textEl = document.createElement("p");
      textEl.textContent = msg.text || "";

      row.append(senderEl, textEl);
      return row;
    });
    messagesList.replaceChildren(...rows);
    messagesList.scrollTop = messagesList.scrollHeight;
  },
  (err) => console.error("خطای خواندن پیام‌ها:", err)
);
