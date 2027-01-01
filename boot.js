/* 開機：先套用儲存的風格/主題避免閃爍；啟動動畫（每次載入/重新整理播放） */
(function () {
  try {
    var style = localStorage.getItem("solo-style");
    if (["cute", "tech", "literary", "industrial", "minimal", "retro"].indexOf(style) >= 0)
      document.documentElement.dataset.style = style;
    var theme = localStorage.getItem("solo-theme");
    if (theme === "dark" || theme === "light")
      document.documentElement.dataset.theme = theme;
    else if (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches)
      document.documentElement.dataset.theme = "dark";
  } catch (e) { /* ignore */ }

  document.addEventListener("DOMContentLoaded", function () {
    var splash = document.getElementById("splash");
    if (!splash) return;
    // 每次頁面載入（含重新整理）都播放，網頁端與 PWA 皆然；切換分頁回來不重播
    try { sessionStorage.removeItem("solo-splash-force"); } catch (e) { /* ignore */ }
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { splash.remove(); return; }
    setTimeout(function () { splash.classList.add("splash-out"); }, 1150);
    setTimeout(function () { splash.remove(); }, 1500);
  });
})();
