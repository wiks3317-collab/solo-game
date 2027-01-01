/* 首頁選單、遊戲進出、風格/主題/震動、重新整理按鈕、SW 註冊 */
(function () {
  var SG = window.SoloGames;
  var ctx = SG._ctx;
  var homeView = document.getElementById("homeView");
  var gameView = document.getElementById("gameView");
  var gameHost = document.getElementById("gameHost");
  var gameGrid = document.getElementById("gameGrid");
  var pageTitle = document.getElementById("pageTitle");
  var backBtn = document.getElementById("backBtn");
  var cleanup = null;
  var currentId = null;

  var BEST_LABELS = {
    sudoku: ["best:sudoku-easy", "best:sudoku-normal", "best:sudoku-hard"],
    g2048: ["best:g2048"],
    minesweeper: ["best:mines-easy", "best:mines-normal", "best:mines-hard"],
    match3: ["best:match3"],
    solitaire: ["best:solitaire"],
    snake: ["best:snake"],
    memory: ["best:memory-4", "best:memory-6"],
    puzzle: ["best:puzzle-3", "best:puzzle-4"],
    connect4: ["best:connect4-hard-wins"],
    sokoban: ["best:sokoban-1", "best:sokoban-2", "best:sokoban-3"],
    guess1a2b: ["best:guess1a2b"],
    nonogram: ["best:nonogram-5", "best:nonogram-10"],
    linklink: ["best:linklink"],
    breakout: ["best:breakout"],
    stroop: ["best:stroop"]
  };

  function bestText(id) {
    var keys = BEST_LABELS[id] || [];
    for (var i = 0; i < keys.length; i++) {
      var v = SG._lsGet(keys[i].replace(/^best:/, "best:"), null);
      if (v != null) return "🏆 最佳 " + v;
    }
    return "";
  }

  function renderHome() {
    gameGrid.innerHTML = "";
    SG._order.forEach(function (id) {
      var def = SG._registry[id];
      var card = ctx.el("button", "game-card");
      card.type = "button";
      card.appendChild(ctx.el("span", "g-icon", def.icon || "🎲"));
      card.appendChild(ctx.el("span", "g-title", def.title));
      card.appendChild(ctx.el("span", "g-desc", def.desc || ""));
      var best = bestText(id);
      if (best) card.appendChild(ctx.el("span", "g-best", best));
      card.addEventListener("click", function () { openGame(id); });
      gameGrid.appendChild(card);
    });
  }

  function openGame(id) {
    var def = SG._registry[id];
    if (!def) return;
    closeGame();
    currentId = id;
    homeView.hidden = true;
    gameView.hidden = false;
    backBtn.hidden = false;
    pageTitle.textContent = (def.icon || "") + " " + def.title;
    gameHost.innerHTML = "";
    cleanup = def.mount(gameHost, ctx) || null;
    window.scrollTo(0, 0);
    try { history.replaceState(null, "", "#" + id); } catch (e) { /* ignore */ }
  }

  function closeGame() {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    currentId = null;
  }

  function goHome() {
    closeGame();
    gameView.hidden = true;
    homeView.hidden = false;
    backBtn.hidden = true;
    pageTitle.textContent = "🎮 單機遊戲";
    renderHome();
    try { history.replaceState(null, "", location.pathname); } catch (e) { /* ignore */ }
  }

  backBtn.addEventListener("click", goHome);

  /* 風格選單 */
  var STYLES = [
    ["cute", "🌸 可愛"], ["tech", "💻 科技"], ["literary", "📖 文青"],
    ["industrial", "🏭 工業"], ["minimal", "◻️ 極簡"], ["retro", "📻 復古"]
  ];
  var styleBtn = document.getElementById("styleBtn");
  var styleMenu = document.getElementById("styleMenu");
  STYLES.forEach(function (pair) {
    var b = ctx.el("button", "", pair[1]);
    b.type = "button";
    b.dataset.style = pair[0];
    b.addEventListener("click", function () {
      document.documentElement.dataset.style = pair[0];
      try { localStorage.setItem("solo-style", pair[0]); } catch (e) { /* ignore */ }
      syncStyleMenu();
      styleMenu.hidden = true;
    });
    styleMenu.appendChild(b);
  });
  function syncStyleMenu() {
    var cur = document.documentElement.dataset.style;
    Array.prototype.forEach.call(styleMenu.children, function (b) {
      b.classList.toggle("on", b.dataset.style === cur);
    });
  }
  syncStyleMenu();
  styleBtn.addEventListener("click", function (ev) {
    ev.stopPropagation();
    styleMenu.hidden = !styleMenu.hidden;
  });
  document.addEventListener("click", function (ev) {
    if (!styleMenu.hidden && !styleMenu.contains(ev.target)) styleMenu.hidden = true;
  });

  /* 淺/深色 */
  var themeBtn = document.getElementById("themeBtn");
  function syncThemeBtn() {
    themeBtn.textContent = document.documentElement.dataset.theme === "dark" ? "☀️" : "🌙";
  }
  syncThemeBtn();
  themeBtn.addEventListener("click", function () {
    var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("solo-theme", next); } catch (e) { /* ignore */ }
    syncThemeBtn();
  });

  /* 震動開關 */
  var vibrateBtn = document.getElementById("vibrateBtn");
  function syncVibrateBtn() {
    vibrateBtn.textContent = SG._lsGet("vibrate", true) === false ? "🔕" : "📳";
  }
  syncVibrateBtn();
  vibrateBtn.addEventListener("click", function () {
    var next = SG._lsGet("vibrate", true) === false;
    SG._lsSet("vibrate", next);
    syncVibrateBtn();
    if (next) ctx.vibrate(40);
  });

  /* 重新整理按鈕（standalone 才顯示） */
  var reloadBtn = document.getElementById("reloadBtn");
  var standalone = window.navigator.standalone === true ||
    (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  if (standalone) reloadBtn.hidden = false;
  reloadBtn.addEventListener("click", function () {
    try { sessionStorage.setItem("solo-splash-force", "1"); } catch (e) { /* ignore */ }
    location.reload();
  });

  /* Service Worker */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    navigator.serviceWorker.register("sw.js").then(function (reg) {
      reg.update();
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") reg.update();
      });
    }).catch(function () { /* ignore */ });
  }

  renderHome();
  var hash = (location.hash || "").replace("#", "");
  if (hash && SG._registry[hash]) openGame(hash);
})();
