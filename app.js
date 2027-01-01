(() => {
  const PLAYERS_KEY = "vk_hormoz_players_v1";
  const LINEUP_KEY = "vk_hormoz_lineup_v1";
  const EXTRAS_KEY = "vk_hormoz_lineup_extras_v1";
  const FILTER_KEY = "vk_hormoz_player_filter_v1";
  const CHAT_KEY = "vk_hormoz_chat_v1";

  const defaultPlayers = [
    { name: "امیر", number: "1", status: "ready" },
    { name: "حسین", number: "10", status: "ready" },
    { name: "علی", number: "7", status: "ready" },
    { name: "رضا", number: "11", status: "injured" },
    { name: "مهدی", number: "4", status: "absent" }
  ];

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

  function renderPlayers() {
    const list = document.getElementById("playersList");
    if (!list) return;
    const players = loadJSON(PLAYERS_KEY, defaultPlayers);
    list.innerHTML = "";
    players.forEach((p) => {
      const li = document.createElement("li");
      li.className = "vk-player-item";
      li.dataset.status = p.status;
      li.innerHTML = `<span>#${p.number} - ${p.name} (${statusLabel(p.status)})</span>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "تغییر وضعیت";
      btn.addEventListener("click", () => {
        const order = ["ready", "injured", "absent"];
        p.status = order[(order.indexOf(p.status) + 1) % order.length];
        saveJSON(PLAYERS_KEY, players);
        renderPlayers();
        applyPlayerFilter();
      });
      li.appendChild(btn);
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
        const text = [
          "⚽ ترکیب Hormoz-United (Varzesh-khargoshi46)",
          gkEl && gkEl.value.trim() ? `🧤 دروازه‌بان: ${gkEl.value.trim()}` : "",
          capEl && capEl.value.trim() ? `©️ کاپیتان: ${capEl.value.trim()}` : "",
          lineupEl && lineupEl.value.trim() ? `📋 ترکیب اصلی:\n${lineupEl.value.trim()}` : "",
          subsEl && subsEl.value.trim() ? `🔄 تعویض‌های اضطراری:\n${subsEl.value.trim()}` : ""
        ].filter(Boolean).join("\n\n");

        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
          } else {
            const ta = document.createElement("textarea");
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
          }
          if (statusEl) statusEl.textContent = "کپی شد.";
        } catch (_) {
          if (statusEl) statusEl.textContent = "خطا در کپی.";
        }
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
  initChat();
  registerSW();
})();
