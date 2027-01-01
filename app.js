(() => {
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyBj-bVktz5vIputHkNMYVMrRzeAOD5Xtjk",
    authDomain: "hormoz-united.firebaseapp.com",
    projectId: "hormoz-united",
    storageBucket: "hormoz-united.firebasestorage.app",
    messagingSenderId: "309041153806",
    appId: "1:309041153806:web:a3345a2a8416cf964d795f",
    measurementId: "G-4JEBQKCHJR"
  };

  const PLAYERS_KEY = "vk_hormoz_players_v1";
  const LINEUP_KEY = "vk_hormoz_lineup_v1";
  const EXTRAS_KEY = "vk_hormoz_lineup_extras_v1";
  const FILTER_KEY = "vk_hormoz_player_filter_v1";
  const CHAT_KEY = "vk_hormoz_chat_v1";
  const MATCH_KEY = "vk_hormoz_match_v1";

  const STATUS_FA = ["آماده", "مصدوم", "غایب"];

  const defaultPlayers = [
    { id: "p-1", name: "امیر", pos: "دروازه‌بان", number: 1, status: "آماده" },
    { id: "p-2", name: "حسین", pos: "مهاجم", number: 10, status: "آماده" },
    { id: "p-3", name: "علی", pos: "هافبک", number: 7, status: "آماده" },
    { id: "p-4", name: "رضا", pos: "وینگر", number: 11, status: "مصدوم" },
    { id: "p-5", name: "مهدی", pos: "مدافع", number: 4, status: "غایب" }
  ];

  const defaultMatch = {
    tournament: "دومین دوره جام دوستی",
    opponent: "",
    venue: "زمین چمن مصنوعی خرگوشی",
    schedule: ""
  };

  const filterState = { query: "", onlyReady: false };

  let db = null;
  let isApplyingRemote = false;

  const state = {
    players: normalizePlayers(loadJSON(PLAYERS_KEY, defaultPlayers)),
    lineup: loadJSON(LINEUP_KEY, ""),
    extras: loadJSON(EXTRAS_KEY, { gk: "", captain: "", subs: "", formation: "4-3-3" }),
    match: loadJSON(MATCH_KEY, defaultMatch),
    chat: loadJSON(CHAT_KEY, [])
  };

  function normalizeStatus(status) {
    if (status === "injured" || status === "مصدوم") return "مصدوم";
    if (status === "absent" || status === "غایب") return "غایب";
    return "آماده";
  }

  function normalizePlayers(list) {
    if (!Array.isArray(list)) return [...defaultPlayers];
    return list.map((p, i) => ({
      id: p.id || `local-${i}`,
      name: String(p.name || "").trim() || "بازیکن",
      pos: String(p.pos || "عمومی").trim() || "عمومی",
      number: p.number === "" || p.number === null || p.number === undefined ? null : Number(p.number),
      status: normalizeStatus(p.status)
    }));
  }

  function setSyncStatus(text) {
    const el = document.getElementById("vkSyncStatus");
    if (el) el.textContent = text;
  }

  function normalizeDigits(str) {
    return (str || "")
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
      .toLowerCase()
      .trim();
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function persistLocal() {
    saveJSON(PLAYERS_KEY, state.players);
    saveJSON(LINEUP_KEY, state.lineup);
    saveJSON(EXTRAS_KEY, state.extras);
    saveJSON(MATCH_KEY, state.match);
    saveJSON(CHAT_KEY, state.chat);
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }

  function initTabs() {
    const tabs = document.querySelectorAll(".vk-tab");
    const panels = document.querySelectorAll(".vk-panel");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.tab;
        tabs.forEach((t) => t.classList.toggle("active", t === tab));
        panels.forEach((p) => p.classList.toggle("active", p.id === `tab-${target}`));
      });
    });
  }

  function renderStats(players) {
    const box = document.getElementById("vkPlayerStats");
    if (!box) return;
    const ready = players.filter((p) => p.status === "آماده").length;
    const injured = players.filter((p) => p.status === "مصدوم").length;
    const absent = players.filter((p) => p.status === "غایب").length;
    box.innerHTML = `
      <span class="vk-stat-chip">کل: ${players.length}</span>
      <span class="vk-stat-chip">آماده: ${ready}</span>
      <span class="vk-stat-chip">مصدوم: ${injured}</span>
      <span class="vk-stat-chip">غایب: ${absent}</span>
    `;
  }

  function renderPlayers() {
    const list = document.getElementById("playersList");
    if (!list) return;
    renderStats(state.players);
    list.innerHTML = "";

    state.players.forEach((p, idx) => {
      const li = document.createElement("li");
      li.className = "vk-player-item";
      li.dataset.status = p.status;

      const info = document.createElement("span");
      const numText = Number.isInteger(p.number) ? `#${p.number} - ` : "";
      info.textContent = `${numText}${p.name} (${p.pos}) - ${p.status}`;

      const actions = document.createElement("div");
      actions.className = "vk-player-actions";

      const statusBtn = document.createElement("button");
      statusBtn.type = "button";
      statusBtn.textContent = "تغییر وضعیت";
      statusBtn.addEventListener("click", async () => {
        const nextStatus = STATUS_FA[(STATUS_FA.indexOf(p.status) + 1) % STATUS_FA.length];
        state.players[idx].status = nextStatus;
        persistLocal();
        renderPlayers();
        applyPlayerFilter();
        if (db && p.docId) {
          try {
            await db.collection("players").doc(p.docId).update({ status: nextStatus });
          } catch (_) {
            setSyncStatus("خطا در بروزرسانی وضعیت");
          }
        }
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "vk-danger-btn";
      delBtn.textContent = "حذف";
      delBtn.addEventListener("click", async () => {
        const docId = p.docId;
        state.players.splice(idx, 1);
        persistLocal();
        renderPlayers();
        applyPlayerFilter();
        if (db && docId) {
          try {
            await db.collection("players").doc(docId).delete();
          } catch (_) {
            setSyncStatus("خطا در حذف بازیکن");
          }
        }
      });

      actions.append(statusBtn, delBtn);
      li.append(info, actions);
      list.appendChild(li);
    });
  }

  function initAddPlayer() {
    const form = document.getElementById("addPlayerForm");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("playerNameInput").value.trim().slice(0, 60);
      const posEl = document.getElementById("playerPosInput");
      const pos = (posEl ? posEl.value.trim() : "عمومی").slice(0, 40) || "عمومی";
      const rawNum = document.getElementById("playerNumberInput").value.trim();
      const parsedNum = rawNum === "" ? null : Number(rawNum);
      const number = parsedNum !== null && Number.isInteger(parsedNum) ? parsedNum : null;
      const status = normalizeStatus(document.getElementById("playerStatusInput").value);
      if (!name) return;

      const localPlayer = { id: `local-${Date.now()}`, name, pos, number, status };
      state.players.push(localPlayer);
      persistLocal();
      form.reset();
      renderPlayers();
      applyPlayerFilter();

      if (db) {
        try {
          await db.collection("players").add({
            name,
            pos,
            number,
            status,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        } catch (_) {
          setSyncStatus("خطا در ثبت بازیکن در Firestore");
        }
      }
    });
  }

  function applyPlayerFilter() {
    const searchInput = document.getElementById("vkPlayerSearchInput");
    const readyBtn = document.getElementById("vkFilterReadyBtn");
    const countEl = document.getElementById("vkFilterCount");
    const list = document.getElementById("playersList");
    if (!list) return;

    if (readyBtn) readyBtn.setAttribute("aria-pressed", String(filterState.onlyReady));
    const items = Array.from(list.children);
    const q = normalizeDigits(filterState.query);
    let visible = 0;

    items.forEach((item) => {
      const text = normalizeDigits(item.textContent || "");
      const isReady = item.dataset.status === "آماده";
      const show = (!q || text.includes(q)) && (!filterState.onlyReady || isReady);
      item.style.display = show ? "" : "none";
      if (show) visible += 1;
    });

    if (countEl) countEl.textContent = `نمایش ${visible} از ${items.length} بازیکن`;
    if (searchInput && searchInput.value !== filterState.query) searchInput.value = filterState.query;
  }

  function initFilter() {
    const saved = loadJSON(FILTER_KEY, filterState);
    filterState.query = saved.query || "";
    filterState.onlyReady = Boolean(saved.onlyReady);

    const searchInput = document.getElementById("vkPlayerSearchInput");
    const readyBtn = document.getElementById("vkFilterReadyBtn");
    const resetBtn = document.getElementById("vkResetFilterBtn");

    if (searchInput) {
      searchInput.value = filterState.query;
      searchInput.addEventListener("input", (e) => {
        filterState.query = e.target.value || "";
        saveJSON(FILTER_KEY, filterState);
        applyPlayerFilter();
      });
    }
    if (readyBtn) {
      readyBtn.addEventListener("click", () => {
        filterState.onlyReady = !filterState.onlyReady;
        saveJSON(FILTER_KEY, filterState);
        applyPlayerFilter();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        filterState.query = "";
        filterState.onlyReady = false;
        saveJSON(FILTER_KEY, filterState);
        applyPlayerFilter();
      });
    }
    applyPlayerFilter();
  }

  function syncLineupInputs() {
    const lineupEl = document.getElementById("lineupOutput");
    const gkEl = document.getElementById("vkGkInput");
    const capEl = document.getElementById("vkCaptainInput");
    const subsEl = document.getElementById("vkSubsInput");
    if (lineupEl && document.activeElement !== lineupEl) lineupEl.value = state.lineup || "";
    if (gkEl && document.activeElement !== gkEl) gkEl.value = state.extras.gk || "";
    if (capEl && document.activeElement !== capEl) capEl.value = state.extras.captain || "";
    if (subsEl && document.activeElement !== subsEl) subsEl.value = state.extras.subs || "";
  }

  function initLineupAndExtras() {
    const lineupEl = document.getElementById("lineupOutput");
    const gkEl = document.getElementById("vkGkInput");
    const capEl = document.getElementById("vkCaptainInput");
    const subsEl = document.getElementById("vkSubsInput");
    const copyBtn = document.getElementById("vkCopyFullLineupBtn");
    const statusEl = document.getElementById("vkCopyStatus");

    syncLineupInputs();

    let timer = null;
    const persist = () => {
      state.lineup = lineupEl ? lineupEl.value : "";
      state.extras = {
        gk: gkEl ? gkEl.value.trim() : "",
        captain: capEl ? capEl.value.trim() : "",
        subs: subsEl ? subsEl.value : "",
        formation: state.extras.formation || "4-3-3"
      };
      persistLocal();
      if (!db || isApplyingRemote) return;
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          await db.collection("lineups").doc("current").set({
            formation: state.extras.formation || "4-3-3",
            slots: {
              lineup: state.lineup,
              gk: state.extras.gk,
              captain: state.extras.captain,
              subs: state.extras.subs
            },
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        } catch (_) {
          setSyncStatus("خطا در ذخیره ترکیب");
        }
      }, 400);
    };

    [lineupEl, gkEl, capEl, subsEl].forEach((el) => el && el.addEventListener("input", persist));

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const m = state.match || defaultMatch;
        const header = m.opponent
          ? `⚽ ترکیب Hormoz-United مقابل ${m.opponent} (${m.tournament || "جام دوستی"})`
          : "⚽ ترکیب Hormoz-United (Varzesh-khargoshi46)";

        const text = [
          header,
          state.extras.gk ? `🧤 دروازه‌بان: ${state.extras.gk}` : "",
          state.extras.captain ? `©️ کاپیتان: ${state.extras.captain}` : "",
          state.lineup?.trim() ? `📋 ترکیب اصلی:\n${state.lineup.trim()}` : "",
          state.extras.subs?.trim() ? `🔄 تعویض‌های اضطراری:\n${state.extras.subs.trim()}` : ""
        ].filter(Boolean).join("\n\n");

        try {
          const ok = await copyText(text);
          if (statusEl) statusEl.textContent = ok ? "کپی شد." : "کپی انجام نشد.";
        } catch (_) {
          if (statusEl) statusEl.textContent = "خطا در کپی.";
        }
      });
    }
  }

  function syncMatchInputs() {
    const tournamentEl = document.getElementById("matchTournamentInput");
    const opponentEl = document.getElementById("matchOpponentInput");
    const venueEl = document.getElementById("matchVenueInput");
    const scheduleEl = document.getElementById("matchScheduleInput");
    const m = state.match || defaultMatch;
    if (tournamentEl && document.activeElement !== tournamentEl) tournamentEl.value = m.tournament ?? defaultMatch.tournament;
    if (opponentEl && document.activeElement !== opponentEl) opponentEl.value = m.opponent ?? "";
    if (venueEl && document.activeElement !== venueEl) venueEl.value = m.venue ?? defaultMatch.venue;
    if (scheduleEl && document.activeElement !== scheduleEl) scheduleEl.value = m.schedule ?? "";
  }

  function initMatchAndBackup() {
    const tournamentEl = document.getElementById("matchTournamentInput");
    const opponentEl = document.getElementById("matchOpponentInput");
    const venueEl = document.getElementById("matchVenueInput");
    const scheduleEl = document.getElementById("matchScheduleInput");
    const copyStoryBtn = document.getElementById("vkCopyStoryBtn");
    const storyStatus = document.getElementById("vkStoryStatus");

    syncMatchInputs();

    const saveMatch = () => {
      state.match = {
        tournament: tournamentEl ? tournamentEl.value.trim() : "",
        opponent: opponentEl ? opponentEl.value.trim() : "",
        venue: venueEl ? venueEl.value.trim() : "",
        schedule: scheduleEl ? scheduleEl.value.trim() : ""
      };
      persistLocal();
    };

    [tournamentEl, opponentEl, venueEl, scheduleEl].forEach((el) => el && el.addEventListener("input", saveMatch));

    if (copyStoryBtn) {
      copyStoryBtn.addEventListener("click", async () => {
        const m = state.match || defaultMatch;
        const text = [
          `🏆 ${m.tournament || "دومین دوره جام دوستی"}`,
          `⚽ Hormoz-United vs ${m.opponent || "حریف"}`,
          m.schedule ? `🕒 زمان: ${m.schedule}` : "",
          m.venue ? `📍 محل: ${m.venue}` : "",
          "#Varzesh_khargoshi46 #HormozUnited"
        ].filter(Boolean).join("\n");

        try {
          const ok = await copyText(text);
          if (storyStatus) storyStatus.textContent = ok ? "متن استوری کپی شد." : "کپی انجام نشد.";
        } catch (_) {
          if (storyStatus) storyStatus.textContent = "خطا در کپی.";
        }
      });
    }
  }

  function renderChat() {
    const box = document.getElementById("chatMessages");
    if (!box) return;
    box.innerHTML = state.chat.length
      ? state.chat
          .map((m) =>
            typeof m === "string"
              ? `<div>${m}</div>`
              : `<div><strong>${m.sender || "تیم"}:</strong> ${m.text}</div>`
          )
          .join("")
      : "<div>هنوز پیامی ثبت نشده است.</div>";
    box.scrollTop = box.scrollHeight;
  }

  function initChat() {
    const form = document.getElementById("chatForm");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const senderInput = document.getElementById("chatSenderInput");
      const input = document.getElementById("chatInput");
      const text = input.value.trim().slice(0, 500);
      const sender = (senderInput ? senderInput.value.trim() : "بازیکن").slice(0, 40) || "بازیکن";
      if (!text) return;

      state.chat.push({ sender, text, time: Date.now() });
      persistLocal();
      input.value = "";
      renderChat();

      if (db) {
        try {
          await db.collection("messages").add({
            sender,
            text,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        } catch (_) {
          setSyncStatus("خطا در ارسال پیام");
        }
      }
    });
    renderChat();
  }

  function initFirestore() {
    if (!window.firebase || !FIREBASE_CONFIG.apiKey) {
      setSyncStatus("حالت محلی (SDK لود نشده)");
      return;
    }

    if (!firebase.apps.length) {
      firebase.initializeApp(FIREBASE_CONFIG);
    }
    db = firebase.firestore();
    setSyncStatus("در حال اتصال به Firestore...");

    db.collection("players").onSnapshot(
      (snap) => {
        setSyncStatus(`آنلاین و همگام (${snap.size} بازیکن)`);
        isApplyingRemote = true;
        state.players = snap.docs.map((d) => {
          const data = d.data() || {};
          return {
            id: d.id,
            docId: d.id,
            name: data.name || "بازیکن",
            pos: data.pos || "عمومی",
            number: Number.isInteger(data.number) ? data.number : null,
            status: normalizeStatus(data.status)
          };
        });
        persistLocal();
        renderPlayers();
        applyPlayerFilter();
        isApplyingRemote = false;
      },
      (err) => {
        console.error("Firestore error:", err);
        setSyncStatus(`خطای اتصال: ${err.code || err.message}`);
      }
    );

    db.collection("lineups").doc("current").onSnapshot(
      (doc) => {
        if (!doc.exists) return;
        const data = doc.data() || {};
        const slots = data.slots || {};
        isApplyingRemote = true;
        state.lineup = typeof slots.lineup === "string" ? slots.lineup : "";
        state.extras = {
          gk: slots.gk || "",
          captain: slots.captain || "",
          subs: slots.subs || "",
          formation: data.formation || "4-3-3"
        };
        persistLocal();
        syncLineupInputs();
        isApplyingRemote = false;
      },
      () => {}
    );

    db.collection("messages").orderBy("createdAt", "asc").limit(100).onSnapshot(
      (snap) => {
        isApplyingRemote = true;
        state.chat = snap.docs.map((d) => {
          const data = d.data() || {};
          return { sender: data.sender || "تیم", text: data.text || "" };
        });
        persistLocal();
        renderChat();
        isApplyingRemote = false;
      },
      () => {}
    );
  }

  initTabs();
  renderPlayers();
  initAddPlayer();
  initFilter();
  initLineupAndExtras();
  initMatchAndBackup();
  initChat();
  initFirestore();
})();
