/* 開機：先套用儲存的風格/主題避免閃爍；啟動動畫（standalone 冷啟動 + 重新整理按鈕） */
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
    var standalone = window.navigator.standalone === true ||
      (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    var force = false, seen = false;
    try {
      force = sessionStorage.getItem("solo-splash-force") === "1";
      sessionStorage.removeItem("solo-splash-force");
      seen = sessionStorage.getItem("solo-splash") === "1";
      sessionStorage.setItem("solo-splash", "1");
    } catch (e) { /* ignore */ }
    if (!standalone || (seen && !force)) { splash.remove(); return; }
    setTimeout(function () { splash.classList.add("splash-out"); }, 1150);
    setTimeout(function () { splash.remove(); }, 1500);
  });
})();
