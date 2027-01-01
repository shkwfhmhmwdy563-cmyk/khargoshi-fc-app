(() => {
  const PLAYERS_KEY = "vk_hormoz_players_v1";
  const LINEUP_KEY = "vk_hormoz_lineup_v1";
  const EXTRAS_KEY = "vk_hormoz_lineup_extras_v1";
  const FILTER_KEY = "vk_hormoz_player_filter_v1";
  const CHAT_KEY = "vk_hormoz_chat_v1";
  const MATCH_KEY = "vk_hormoz_match_v1";

  const defaultPlayers = [
    { name: "امیر", number: "1", status: "ready" },
    { name: "حسین", number: "10", status: "ready" },
    { name: "علی", number: "7", status: "ready" },
    { name: "رضا", number: "11", status: "injured" },
    { name: "مهدی", number: "4", status: "absent" }
  ];

  const defaultMatch = {
    tournament: "دومین دوره جام دوستی",
    opponent: "",
    venue: "زمین چمن مصنوعی خرگوشی",
    schedule: ""
  };

  const filterState = { query: "", onlyReady: false };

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

  function statusLabel(status) {
    if (status === "injured") return "مصدوم";
    if (status === "absent") return "غایب";
    return "آماده";
  }

  function renderStats(players) {
    const box = document.getElementById("vkPlayerStats");
    if (!box) return;
    const ready = players.filter((p) => p.status === "ready").length;
    const injured = players.filter((p) => p.status === "injured").length;
    const absent = players.filter((p) => p.status === "absent").length;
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
    const players = loadJSON(PLAYERS_KEY, defaultPlayers);
    renderStats(players);
    list.innerHTML = "";

    players.forEach((p, idx) => {
      const li = document.createElement("li");
      li.className = "vk-player-item";
      li.dataset.status = p.status;

      const info = document.createElement("span");
      info.textContent = `#${p.number} - ${p.name} (${statusLabel(p.status)})`;

      const actions = document.createElement("div");
      actions.className = "vk-player-actions";

      const statusBtn = document.createElement("button");
      statusBtn.type = "button";
      statusBtn.textContent = "تغییر وضعیت";
      statusBtn.addEventListener("click", () => {
        const order = ["ready", "injured", "absent"];
        players[idx].status = order[(order.indexOf(p.status) + 1) % order.length];
        saveJSON(PLAYERS_KEY, players);
        renderPlayers();
        applyPlayerFilter();
      });

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = "ویرایش";
      editBtn.addEventListener("click", () => {
        const newName = prompt("نام جدید بازیکن:", p.name);
        if (newName === null) return;
        const newNumber = prompt("شماره جدید پیراهن:", p.number);
        if (newNumber === null) return;
        if (newName.trim()) players[idx].name = newName.trim();
        if (newNumber.trim()) players[idx].number = newNumber.trim();
        saveJSON(PLAYERS_KEY, players);
        renderPlayers();
        applyPlayerFilter();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "vk-danger-btn";
      delBtn.textContent = "حذف";
      delBtn.addEventListener("click", () => {
        players.splice(idx, 1);
        saveJSON(PLAYERS_KEY, players);
        renderPlayers();
        applyPlayerFilter();
      });

      actions.append(statusBtn, editBtn, delBtn);
      li.append(info, actions);
      list.appendChild(li);
    });
  }

  function initAddPlayer() {
    const form = document.getElementById("addPlayerForm");
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("playerNameInput").value.trim();
      const number = document.getElementById("playerNumberInput").value.trim();
      const status = document.getElementById("playerStatusInput").value;
      if (!name || !number) return;
      const players = loadJSON(PLAYERS_KEY, defaultPlayers);
      players.push({ name, number, status });
      saveJSON(PLAYERS_KEY, players);
      form.reset();
      renderPlayers();
      applyPlayerFilter();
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
      const isReady = item.dataset.status === "ready";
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

  function initLineupAndExtras() {
    const lineupEl = document.getElementById("lineupOutput");
    const gkEl = document.getElementById("vkGkInput");
    const capEl = document.getElementById("vkCaptainInput");
    const subsEl = document.getElementById("vkSubsInput");
    const copyBtn = document.getElementById("vkCopyFullLineupBtn");
    const statusEl = document.getElementById("vkCopyStatus");

    if (lineupEl) lineupEl.value = loadJSON(LINEUP_KEY, "");
    const extras = loadJSON(EXTRAS_KEY, { gk: "", captain: "", subs: "" });
    if (gkEl) gkEl.value = extras.gk || "";
    if (capEl) capEl.value = extras.captain || "";
    if (subsEl) subsEl.value = extras.subs || "";

    const persist = () => {
      if (lineupEl) saveJSON(LINEUP_KEY, lineupEl.value);
      saveJSON(EXTRAS_KEY, {
        gk: gkEl ? gkEl.value.trim() : "",
        captain: capEl ? capEl.value.trim() : "",
        subs: subsEl ? subsEl.value : ""
      });
    };

    [lineupEl, gkEl, capEl, subsEl].forEach((el) => el && el.addEventListener("input", persist));

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const match = loadJSON(MATCH_KEY, defaultMatch);
        const header = match.opponent
          ? `⚽ ترکیب Hormoz-United مقابل ${match.opponent} (${match.tournament || "جام دوستی"})`
          : "⚽ ترکیب Hormoz-United (Varzesh-khargoshi46)";

        const text = [
          header,
          gkEl && gkEl.value.trim() ? `🧤 دروازه‌بان: ${gkEl.value.trim()}` : "",
          capEl && capEl.value.trim() ? `©️ کاپیتان: ${capEl.value.trim()}` : "",
          lineupEl && lineupEl.value.trim() ? `📋 ترکیب اصلی:\n${lineupEl.value.trim()}` : "",
          subsEl && subsEl.value.trim() ? `🔄 تعویض‌های اضطراری:\n${subsEl.value.trim()}` : ""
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

  function initMatchAndBackup() {
    const tournamentEl = document.getElementById("matchTournamentInput");
    const opponentEl = document.getElementById("matchOpponentInput");
    const venueEl = document.getElementById("matchVenueInput");
    const scheduleEl = document.getElementById("matchScheduleInput");
    const copyStoryBtn = document.getElementById("vkCopyStoryBtn");
    const storyStatus = document.getElementById("vkStoryStatus");

    const saved = loadJSON(MATCH_KEY, defaultMatch);
    if (tournamentEl) tournamentEl.value = saved.tournament ?? defaultMatch.tournament;
    if (opponentEl) opponentEl.value = saved.opponent ?? "";
    if (venueEl) venueEl.value = saved.venue ?? defaultMatch.venue;
    if (scheduleEl) scheduleEl.value = saved.schedule ?? "";

    const saveMatch = () => {
      saveJSON(MATCH_KEY, {
        tournament: tournamentEl ? tournamentEl.value.trim() : "",
        opponent: opponentEl ? opponentEl.value.trim() : "",
        venue: venueEl ? venueEl.value.trim() : "",
        schedule: scheduleEl ? scheduleEl.value.trim() : ""
      });
    };

    [tournamentEl, opponentEl, venueEl, scheduleEl].forEach((el) => el && el.addEventListener("input", saveMatch));

    if (copyStoryBtn) {
      copyStoryBtn.addEventListener("click", async () => {
        const m = loadJSON(MATCH_KEY, defaultMatch);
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

    const exportBtn = document.getElementById("vkExportJsonBtn");
    const importInput = document.getElementById("vkImportJsonInput");
    const resetBtn = document.getElementById("vkResetDataBtn");
    const backupStatus = document.getElementById("vkBackupStatus");

    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        const payload = {
          players: loadJSON(PLAYERS_KEY, defaultPlayers),
          lineup: loadJSON(LINEUP_KEY, ""),
          extras: loadJSON(EXTRAS_KEY, { gk: "", captain: "", subs: "" }),
          match: loadJSON(MATCH_KEY, defaultMatch),
          chat: loadJSON(CHAT_KEY, [])
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "varzesh-khargoshi46-backup.json";
        a.click();
        URL.revokeObjectURL(url);
        if (backupStatus) backupStatus.textContent = "بکاپ JSON دانلود شد.";
      });
    }

    if (importInput) {
      importInput.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const data = JSON.parse(await file.text());
          if (Array.isArray(data.players)) saveJSON(PLAYERS_KEY, data.players);
          if (typeof data.lineup === "string") saveJSON(LINEUP_KEY, data.lineup);
          if (data.extras) saveJSON(EXTRAS_KEY, data.extras);
          if (data.match) saveJSON(MATCH_KEY, data.match);
          if (Array.isArray(data.chat)) saveJSON(CHAT_KEY, data.chat);
          renderPlayers();
          applyPlayerFilter();
          initLineupAndExtras();
          renderChat();
          if (backupStatus) backupStatus.textContent = "بکاپ با موفقیت بازیابی شد.";
        } catch (_) {
          if (backupStatus) backupStatus.textContent = "فایل JSON معتبر نیست.";
        }
        e.target.value = "";
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (!confirm("همه داده‌های محلی بازنشانی شوند؟")) return;
        [PLAYERS_KEY, LINEUP_KEY, EXTRAS_KEY, FILTER_KEY, CHAT_KEY, MATCH_KEY].forEach((k) =>
          localStorage.removeItem(k)
        );
        location.reload();
      });
    }
  }

  function renderChat() {
    const box = document.getElementById("chatMessages");
    if (!box) return;
    const msgs = loadJSON(CHAT_KEY, []);
    box.innerHTML = msgs.length
      ? msgs.map((m) => `<div>${m}</div>`).join("")
      : "<div>هنوز پیامی ثبت نشده است.</div>";
  }

  function initChat() {
    const form = document.getElementById("chatForm");
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("chatInput");
      const val = input.value.trim();
      if (!val) return;
      const msgs = loadJSON(CHAT_KEY, []);
      msgs.push(val);
      saveJSON(CHAT_KEY, msgs);
      input.value = "";
      renderChat();
    });
    renderChat();
  }

  function registerSW() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      });
    }
  }

  initTabs();
  renderPlayers();
  initAddPlayer();
  initFilter();
  initLineupAndExtras();
  initMatchAndBackup();
  initChat();
  registerSW();
})();
