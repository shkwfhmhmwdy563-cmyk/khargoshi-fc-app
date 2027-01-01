import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// تنظیمات پروژه Firebase (Hormoz-United)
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

// عناصر صفحه (در صورت تفاوت id در index.html همین‌ها را تغییر بده)
const senderInput = document.getElementById("chatSender");
const messageInput = document.getElementById("chatInput");
const sendBtn = document.getElementById("sendMessageBtn");
const chatForm = document.getElementById("chatForm");
const messagesList = document.getElementById("messagesList");

const SENDER_STORAGE_KEY = "vk_sender";
const savedSender = localStorage.getItem(SENDER_STORAGE_KEY) || "محمد محمودی";

if (senderInput && !senderInput.value) {
  senderInput.value = savedSender;
}

export async function sendTeamMessage(rawText) {
  const text = (rawText || "").trim();
  if (!text) return;

  const sender =
    (senderInput?.value || localStorage.getItem(SENDER_STORAGE_KEY) || "بازیکن")
      .trim()
      .slice(0, 40) || "بازیکن";

  localStorage.setItem(SENDER_STORAGE_KEY, sender);

  await addDoc(collection(db, "messages"), {
    text,
    sender,
    createdAt: serverTimestamp()
  });
}

async function handleSend(event) {
  if (event) event.preventDefault();
  if (!messageInput) return;

  const text = messageInput.value.trim();
  if (!text) return;

  if (sendBtn) sendBtn.disabled = true;
  try {
    await sendTeamMessage(text);
    messageInput.value = "";
    messageInput.focus();
  } catch (err) {
    console.error("خطا در ارسال پیام:", err);
  } finally {
    if (sendBtn) sendBtn.disabled = false;
  }
}

if (chatForm) {
  chatForm.addEventListener("submit", handleSend);
}
if (sendBtn) {
  sendBtn.addEventListener("click", handleSend);
}

function renderMessage(msg) {
  const row = document.createElement("div");
  row.className = "chat-item";

  const senderEl = document.createElement("strong");
  senderEl.className = "chat-sender";
  senderEl.textContent = msg.sender || "ناشناس";

  const textEl = document.createElement("p");
  textEl.className = "chat-text";
  textEl.textContent = msg.text || "";

  row.append(senderEl, textEl);
  return row;
}

const messagesQuery = query(collection(db, "messages"), orderBy("createdAt", "asc"));

onSnapshot(messagesQuery, (snap) => {
  if (!messagesList) return;
  const rows = snap.docs.map((docSnap) => renderMessage(docSnap.data()));
  messagesList.replaceChildren(...rows);
  messagesList.scrollTop = messagesList.scrollHeight;
});
