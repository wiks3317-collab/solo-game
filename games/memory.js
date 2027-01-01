(function () {
  "use strict";

  var EMOJIS = [
    "🍎", "🍌", "🍇", "🍓", "🍑", "🍍", "🥝", "🍒", "🍋",
    "🥑", "🍆", "🌽", "🥕", "🍄", "🌻", "🌹", "🌵", "🍀",
    "🐶", "🐱", "🐼", "🦊", "🐸", "🐵", "🦁", "🐷", "🐰",
    "⭐", "🌙", "☀️", "⚡", "❄️", "🔥", "💧", "🎈", "🎁"
  ];

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  // pairs 對牌，回傳洗牌後陣列，每種恰 2 張
  function createDeck(pairs) {
    var n = Math.max(1, Math.min(Math.floor(pairs) || 1, EMOJIS.length));
    var deck = [];
    for (var i = 0; i < n; i++) {
      deck.push(EMOJIS[i]);
      deck.push(EMOJIS[i]);
    }
    return shuffle(deck);
  }

  function isMatch(a, b) {
    return a != null && b != null && a === b;
  }

  var CSS = [
    ".mem-wrap{display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 4px;box-sizing:border-box}",
    ".mem-wrap .toolbar,.mem-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box}",
    ".mem-board{display:grid;gap:6px;width:min(92vw,420px);box-sizing:border-box}",
    ".mem-card{aspect-ratio:1/1;border:none;border-radius:12px;cursor:pointer;",
    "display:flex;align-items:center;justify-content:center;padding:0;",
    "background:var(--card-back,#5b6ee1);color:#fff;font-size:clamp(22px,8vw,40px);",
    "transition:transform .15s ease,background .15s ease;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
    ".mem-card:active{transform:scale(.96)}",
    ".mem-card.up{background:var(--card-face,#f4f4f8);cursor:default}",
    ".mem-card.done{background:var(--card-done,#d9f2e2);opacity:.85;cursor:default}",
    ".mem-board.size6 .mem-card{font-size:clamp(16px,6vw,28px);border-radius:9px}",
    ".mem-wrap .msg{min-height:1.4em;text-align:center}"
  ].join("\n");

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "mem-wrap");
    el.appendChild(wrap);

    // 工具列：難度切換 + 重新開始
    var toolbar = ctx.el("div", "toolbar");
    var seg = ctx.el("div", "seg");
    var btn4 = ctx.el("button", "", "4×4");
    var btn6 = ctx.el("button", "", "6×6");
    seg.appendChild(btn4);
    seg.appendChild(btn6);
    var restartBtn = ctx.el("button", "btn btn-ghost", "重新開始");
    toolbar.appendChild(seg);
    toolbar.appendChild(restartBtn);
    wrap.appendChild(toolbar);

    // 統計列
    var statRow = ctx.el("div", "stat-row");
    function makeStat(label) {
      var st = ctx.el("div", "stat");
      var lab = ctx.el("span", "", label);
      var val = ctx.el("b", "", "—");
      st.appendChild(lab);
      st.appendChild(val);
      statRow.appendChild(st);
      return val;
    }
    var movesVal = makeStat("步數");
    var timeVal = makeStat("時間");
    var bestVal = makeStat("最佳");
    wrap.appendChild(statRow);

    var boardEl = ctx.el("div", "game-board mem-board");
    wrap.appendChild(boardEl);

    var msgEl = ctx.el("div", "msg", "");
    wrap.appendChild(msgEl);

    // 狀態
    var size = 4;           // 4 或 6
    var deck = [];
    var matched = {};       // index -> true
    var flipped = [];       // 目前翻開未判定 index（0~2）
    var moves = 0;
    var matchedPairs = 0;
    var elapsed = 0;        // 秒
    var started = false;
    var finished = false;
    var lock = false;
    var timer = null;
    var flipBackTimer = null;
    var cardEls = [];

    function pairs() { return (size * size) / 2; }
    function bestKey(kind) { return "memory-" + kind + "-" + size; }

    function save() {
      if (finished) {
        ctx.save("memory", { finished: true, size: size });
        return;
      }
      ctx.save("memory", {
        finished: false,
        size: size,
        deck: deck,
        matched: Object.keys(matched).map(Number),
        moves: moves,
        matchedPairs: matchedPairs,
        elapsed: elapsed,
        started: started
      });
    }

    function renderStats() {
      movesVal.textContent = String(moves);
      timeVal.textContent = fmtTime(elapsed);
      var bm = ctx.getBest(bestKey("moves"));
      var bt = ctx.getBest(bestKey("time"));
      bestVal.textContent = (bm == null && bt == null)
        ? "—"
        : (bm == null ? "—" : bm + " 步") + " / " + (bt == null ? "—" : fmtTime(bt));
    }

    function renderSeg() {
      btn4.classList.toggle("on", size === 4);
      btn6.classList.toggle("on", size === 6);
    }

    function renderBoard() {
      boardEl.innerHTML = "";
      boardEl.className = "game-board mem-board" + (size === 6 ? " size6" : "");
      boardEl.style.gridTemplateColumns = "repeat(" + size + ",1fr)";
      cardEls = deck.map(function (face, idx) {
        var card = ctx.el("button", "mem-card", "？");
        card.type = "button";
        card.setAttribute("aria-label", "卡片 " + (idx + 1));
        card.addEventListener("click", function () { onCard(idx); });
        boardEl.appendChild(card);
        return card;
      });
      deck.forEach(function (_, idx) { paintCard(idx); });
    }

    function paintCard(idx) {
      var card = cardEls[idx];
      if (!card) return;
      var isUp = !!matched[idx] || flipped.indexOf(idx) !== -1;
      card.classList.toggle("up", isUp && !matched[idx]);
      card.classList.toggle("done", !!matched[idx]);
      card.textContent = isUp ? deck[idx] : "？";
    }

    function startTimer() {
      if (timer || finished) return;
      timer = setInterval(function () {
        elapsed += 1;
        timeVal.textContent = fmtTime(elapsed);
        if (elapsed % 5 === 0) save();
      }, 1000);
    }

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function newGame(newSize) {
      stopTimer();
      if (flipBackTimer) { clearTimeout(flipBackTimer); flipBackTimer = null; }
      size = newSize;
      deck = createDeck(pairs());
      matched = {};
      flipped = [];
      moves = 0;
      matchedPairs = 0;
      elapsed = 0;
      started = false;
      finished = false;
      lock = false;
      msgEl.textContent = "翻開兩張相同的圖案配對！";
      renderSeg();
      renderBoard();
      renderStats();
      save();
    }

    function onWin() {
      finished = true;
      stopTimer();
      ctx.best(bestKey("moves"), moves, true);
      ctx.best(bestKey("time"), elapsed, true);
      ctx.vibrate(120);
      msgEl.textContent = "🎉 完成！共 " + moves + " 步，時間 " + fmtTime(elapsed);
      renderStats();
      save();
    }

    function onCard(idx) {
      if (lock || finished || matched[idx] || flipped.indexOf(idx) !== -1) return;
      if (!started) { started = true; startTimer(); }
      flipped.push(idx);
      paintCard(idx);
      ctx.vibrate(10);

      if (flipped.length < 2) { save(); return; }

      moves += 1;
      renderStats();
      var a = flipped[0];
      var b = flipped[1];

      if (isMatch(deck[a], deck[b])) {
        matched[a] = true;
        matched[b] = true;
        matchedPairs += 1;
        flipped = [];
        paintCard(a);
        paintCard(b);
        ctx.vibrate(30);
        if (matchedPairs >= pairs()) { onWin(); return; }
        save();
      } else {
        lock = true;
        save();
        flipBackTimer = setTimeout(function () {
          flipped = [];
          paintCard(a);
          paintCard(b);
          lock = false;
          flipBackTimer = null;
          save();
        }, 750);
      }
    }

    btn4.addEventListener("click", function () { if (size !== 4) newGame(4); });
    btn6.addEventListener("click", function () { if (size !== 6) newGame(6); });
    restartBtn.addEventListener("click", function () { newGame(size); });

    // 還原進行中盤面，否則開新局
    var saved = null;
    try { saved = ctx.load("memory", null); } catch (e) { saved = null; }
    var restored = false;
    if (saved && !saved.finished && (saved.size === 4 || saved.size === 6) &&
        Array.isArray(saved.deck) && saved.deck.length === saved.size * saved.size &&
        Array.isArray(saved.matched)) {
      size = saved.size;
      deck = saved.deck.slice();
      matched = {};
      saved.matched.forEach(function (i) {
        if (typeof i === "number" && i >= 0 && i < deck.length) matched[i] = true;
      });
      matchedPairs = Math.floor(Object.keys(matched).length / 2);
      moves = saved.moves || 0;
      elapsed = saved.elapsed || 0;
      started = !!saved.started;
      finished = false;
      flipped = [];
      lock = false;
      msgEl.textContent = "已還原上次進度，繼續配對！";
      renderSeg();
      renderBoard();
      renderStats();
      if (started && matchedPairs < pairs()) startTimer();
      restored = true;
    }
    if (!restored) newGame(4);

    return function cleanup() {
      stopTimer();
      if (flipBackTimer) clearTimeout(flipBackTimer);
      if (!finished) save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("memory", {
      title: "記憶翻牌",
      icon: "🎴",
      desc: "翻開卡片，找出所有相同的圖案配對",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { createDeck: createDeck, isMatch: isMatch };
  }
})();
