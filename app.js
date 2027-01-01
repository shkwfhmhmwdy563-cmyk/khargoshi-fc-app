(() => {
  const EXTRAS_KEY = "vk_hormoz_lineup_extras_v1";
  const FILTER_KEY = "vk_hormoz_player_filter_v1";

  const filterState = {
    query: "",
    onlyReady: false
  };

  function normalizeDigits(str) {
    return (str || "")
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
      .toLowerCase()
      .trim();
  }

  function readExtras() {
    try {
      const raw = localStorage.getItem(EXTRAS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        gk: typeof parsed.gk === "string" ? parsed.gk : "",
        captain: typeof parsed.captain === "string" ? parsed.captain : "",
        subs: typeof parsed.subs === "string" ? parsed.subs : ""
      };
    } catch (_) {
      return { gk: "", captain: "", subs: "" };
    }
  }

  function writeExtras(data) {
    try {
      localStorage.setItem(EXTRAS_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function getExistingLineupText() {
    const candidates = [
      document.getElementById("lineupOutput"),
      document.getElementById("lineupPreview"),
      document.getElementById("lineupText"),
      document.querySelector("[data-lineup-output]")
    ];

    for (const el of candidates) {
      if (!el) continue;
      const val = ("value" in el ? el.value : el.textContent) || "";
      if (val.trim()) return val.trim();
    }
    return "";
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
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

  function initLineupExtras() {
    const gkEl = document.getElementById("vkGkInput");
    const captainEl = document.getElementById("vkCaptainInput");
    const subsEl = document.getElementById("vkSubsInput");
    const copyBtn = document.getElementById("vkCopyFullLineupBtn");
    const statusEl = document.getElementById("vkCopyStatus");

    if (!gkEl && !captainEl && !subsEl && !copyBtn) return;

    const initial = readExtras();
    if (gkEl) gkEl.value = initial.gk;
    if (captainEl) captainEl.value = initial.captain;
    if (subsEl) subsEl.value = initial.subs;

    const syncSave = () => {
      writeExtras({
        gk: gkEl ? gkEl.value.trim() : "",
        captain: captainEl ? captainEl.value.trim() : "",
        subs: subsEl ? subsEl.value : ""
      });
    };

    [gkEl, captainEl, subsEl].forEach((el) => {
      if (!el) return;
      el.addEventListener("input", syncSave);
      el.addEventListener("change", syncSave);
    });

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const extras = readExtras();
        const baseLineup = getExistingLineupText();

        const sections = [
          "⚽ ترکیب Hormoz-United (Varzesh-khargoshi46)",
          extras.gk ? `🧤 دروازه‌بان: ${extras.gk}` : "",
          extras.captain ? `©️ کاپیتان: ${extras.captain}` : "",
          baseLineup ? `📋 ترکیب اصلی:\n${baseLineup}` : "",
          extras.subs ? `🔄 تعویض‌های اضطراری:\n${extras.subs.trim()}` : ""
        ].filter(Boolean);

        try {
          const ok = await copyToClipboard(sections.join("\n\n"));
          if (statusEl) statusEl.textContent = ok ? "کپی شد." : "کپی انجام نشد.";
        } catch (_) {
          if (statusEl) statusEl.textContent = "خطا در کپی.";
        }
      });
    }
  }

  function loadFilterState() {
    try {
      const raw = localStorage.getItem(FILTER_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      filterState.query = typeof parsed.query === "string" ? parsed.query : "";
      filterState.onlyReady = Boolean(parsed.onlyReady);
    } catch (_) {}
  }

  function saveFilterState() {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify(filterState));
    } catch (_) {}
  }

  function findPlayerListContainer() {
    const candidates = [
      document.getElementById("playersList"),
      document.getElementById("playersContainer"),
      document.querySelector("[data-players-list]"),
      document.querySelector(".players-list")
    ];

    for (const el of candidates) {
      if (el) return el;
    }

    const box = document.getElementById("vkPlayerFilterBox");
    if (box && box.nextElementSibling) return box.nextElementSibling;
    return null;
  }

  function isItemReady(item) {
    const dataStatus = (item.dataset.status || item.dataset.ready || "")
      .toString()
      .trim()
      .toLowerCase();
    if (["false", "injured", "absent", "مصدوم", "غایب"].includes(dataStatus)) {
      return false;
    }
    const text = (item.textContent || "").toLowerCase();
    return !(text.includes("مصدوم") || text.includes("غایب"));
  }

  function applyPlayerFilter() {
    const searchInput = document.getElementById("vkPlayerSearchInput");
    const readyBtn = document.getElementById("vkFilterReadyBtn");
    const countEl = document.getElementById("vkFilterCount");
    const container = findPlayerListContainer();

    if (readyBtn) readyBtn.setAttribute("aria-pressed", String(filterState.onlyReady));
    if (!container) {
      if (countEl) countEl.textContent = "";
      return;
    }

    const items = Array.from(container.children).filter(
      (el) => el.id !== "vkPlayerFilterBox" && el.nodeType === 1
    );

    const q = normalizeDigits(filterState.query);
    let visibleCount = 0;

    for (const item of items) {
      const text = normalizeDigits(item.textContent || "");
      const matchesQuery = !q || text.includes(q);
      const matchesReady = !filterState.onlyReady || isItemReady(item);
      const show = matchesQuery && matchesReady;

      item.style.display = show ? "" : "none";
      if (show) visibleCount += 1;
    }

    if (countEl) {
      countEl.textContent = `نمایش ${visibleCount} از ${items.length} بازیکن`;
    }
    if (searchInput && searchInput.value !== filterState.query) {
      searchInput.value = filterState.query;
    }
  }

  function initPlayerFilter() {
    loadFilterState();

    const searchInput = document.getElementById("vkPlayerSearchInput");
    const readyBtn = document.getElementById("vkFilterReadyBtn");
    const resetBtn = document.getElementById("vkResetFilterBtn");

    if (searchInput) {
      searchInput.value = filterState.query;
      searchInput.addEventListener("input", (e) => {
        filterState.query = e.target.value || "";
        saveFilterState();
        applyPlayerFilter();
      });
    }

    if (readyBtn) {
      readyBtn.addEventListener("click", () => {
        filterState.onlyReady = !filterState.onlyReady;
        saveFilterState();
        applyPlayerFilter();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        filterState.query = "";
        filterState.onlyReady = false;
        if (searchInput) searchInput.value = "";
        saveFilterState();
        applyPlayerFilter();
      });
    }

    applyPlayerFilter();

    const container = findPlayerListContainer();
    if (container && typeof MutationObserver === "function") {
      const observer = new MutationObserver(() => applyPlayerFilter());
      observer.observe(container, { childList: true, subtree: false });
    }
  }

  function initAll() {
    initLineupExtras();
    initPlayerFilter();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
})();
