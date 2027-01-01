import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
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

const playersList = document.getElementById("playersList");
const playerForm = document.getElementById("playerForm");
const playerInput = document.getElementById("playerName");

const messagesList = document.getElementById("messagesList");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageText");

if (playerForm && playerInput) {
  playerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = playerInput.value.trim();
    if (!name) return;
    await addDoc(collection(db, "players"), {
      name,
      createdAt: serverTimestamp()
    });
    playerInput.value = "";
  });
}

if (playersList) {
  const qPlayers = query(collection(db, "players"), orderBy("createdAt", "desc"));
  onSnapshot(qPlayers, (snap) => {
    playersList.innerHTML = "";
    snap.forEach((d) => {
      const li = document.createElement("li");
      li.textContent = d.data().name || "";
      const del = document.createElement("button");
      del.textContent = "حذف";
      del.onclick = () => deleteDoc(doc(db, "players", d.id));
      li.appendChild(del);
      playersList.appendChild(li);
    });
  });
}

if (messageForm && messageInput) {
  messageForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = messageInput.value.trim();
    if (!text) return;
    await addDoc(collection(db, "messages"), {
      text,
      createdAt: serverTimestamp()
    });
    messageInput.value = "";
  });
}

if (messagesList) {
  const qMessages = query(collection(db, "messages"), orderBy("createdAt", "asc"));
  onSnapshot(qMessages, (snap) => {
    messagesList.innerHTML = "";
    snap.forEach((d) => {
      const li = document.createElement("li");
      li.textContent = d.data().text || "";
      messagesList.appendChild(li);
    });
  });
}
