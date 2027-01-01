(function () {
  "use strict";

  function solvedBoard(size) {
    var board = [];
    for (var i = 1; i < size * size; i++) board.push(i);
    board.push(0);
    return board;
  }

  function isSolved(board) {
    if (!Array.isArray(board) || board.length === 0) return false;
    for (var i = 0; i < board.length - 1; i++) {
      if (board[i] !== i + 1) return false;
    }
    return board[board.length - 1] === 0;
  }

  // 逆序數判定可解性
  function isSolvable(board, size) {
    if (!Array.isArray(board) || board.length !== size * size) return false;
    var inversions = 0;
    for (var i = 0; i < board.length; i++) {
      if (board[i] === 0) continue;
      for (var j = i + 1; j < board.length; j++) {
        if (board[j] !== 0 && board[j] < board[i]) inversions++;
      }
    }
    if (size % 2 === 1) {
      return inversions % 2 === 0;
    }
    var blankIdx = board.indexOf(0);
    if (blankIdx === -1) return false;
    var blankRowFromBottom = size - Math.floor(blankIdx / size);
    return (inversions + blankRowFromBottom) % 2 === 1;
  }

  // idx 處磚塊與空格相鄰才可移動；回傳新盤面（不改原盤面），否則 null
  function tryMove(board, size, idx) {
    if (!Array.isArray(board) || board.length !== size * size) return null;
    if (typeof idx !== "number" || idx < 0 || idx >= board.length) return null;
    var blank = board.indexOf(0);
    if (blank === -1 || idx === blank) return null;
    var r1 = Math.floor(idx / size), c1 = idx % size;
    var r2 = Math.floor(blank / size), c2 = blank % size;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return null;
    var next = board.slice();
    next[blank] = next[idx];
    next[idx] = 0;
    return next;
  }

  function neighborsOf(idx, size) {
    var r = Math.floor(idx / size), c = idx % size;
    var out = [];
    if (r > 0) out.push(idx - size);
    if (r < size - 1) out.push(idx + size);
    if (c > 0) out.push(idx - 1);
    if (c < size - 1) out.push(idx + 1);
    return out;
  }

  // 由完成狀態隨機合法移動打亂，保證可解且不會是完成狀態
  function scramble(size, moves) {
    size = Math.max(2, Math.floor(size) || 3);
    var count = (typeof moves === "number" && moves > 0)
      ? Math.floor(moves)
      : size * size * 30;
    var board = solvedBoard(size);
    var prevBlank = -1;
    var done = 0;
    var guard = count * 10 + 100;
    while (done < count && guard-- > 0) {
      var blank = board.indexOf(0);
      var options = neighborsOf(blank, size).filter(function (i) {
        return i !== prevBlank; // 避免立刻往回走
      });
      if (options.length === 0) options = neighborsOf(blank, size);
      var pick = options[Math.floor(Math.random() * options.length)];
      prevBlank = blank;
      board = tryMove(board, size, pick);
      done++;
    }
    // 萬一繞回完成狀態，再多走幾步
    var extra = 0;
    while (isSolved(board) && extra < 20) {
      var b = board.indexOf(0);
      var opts = neighborsOf(b, size).filter(function (i) { return i !== prevBlank; });
      if (opts.length === 0) opts = neighborsOf(b, size);
      var p = opts[Math.floor(Math.random() * opts.length)];
      prevBlank = b;
      board = tryMove(board, size, p);
      extra++;
    }
    return board;
  }

  var CSS = [
    ".puz-wrap{display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 4px;box-sizing:border-box}",
    ".puz-wrap .toolbar,.puz-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box}",
    ".puz-board{display:grid;gap:6px;width:min(92vw,420px);box-sizing:border-box;touch-action:none}",
    ".puz-tile{aspect-ratio:1/1;border:none;border-radius:12px;cursor:pointer;padding:0;",
    "display:flex;align-items:center;justify-content:center;",
    "background:var(--tile,#5b6ee1);color:#fff;font-weight:700;",
    "font-size:clamp(26px,10vw,44px);transition:transform .12s ease,background .12s ease;",
    "-webkit-tap-highlight-color:transparent;touch-action:none;user-select:none;-webkit-user-select:none}",
    ".puz-tile:active{transform:scale(.96)}",
    ".puz-tile.blank{background:transparent;cursor:default;box-shadow:none}",
    ".puz-tile.home{background:var(--tile-home,#3d9970)}",
    ".puz-board.size4 .puz-tile{font-size:clamp(20px,8vw,34px);border-radius:10px}",
    ".puz-wrap .msg{min-height:1.4em;text-align:center}"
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

    var wrap = ctx.el("div", "puz-wrap");
    el.appendChild(wrap);

    var toolbar = ctx.el("div", "toolbar");
    var seg = ctx.el("div", "seg");
    var btn3 = ctx.el("button", "", "3×3");
    var btn4 = ctx.el("button", "", "4×4");
    seg.appendChild(btn3);
    seg.appendChild(btn4);
    var restartBtn = ctx.el("button", "btn btn-ghost", "重新開始");
    toolbar.appendChild(seg);
    toolbar.appendChild(restartBtn);
    wrap.appendChild(toolbar);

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

    var boardEl = ctx.el("div", "game-board puz-board");
    wrap.appendChild(boardEl);

    var msgEl = ctx.el("div", "msg", "");
    wrap.appendChild(msgEl);

    var size = 3;
    var board = [];
    var moves = 0;
    var elapsed = 0;
    var started = false;
    var finished = false;
    var timer = null;

    function bestKey(kind) { return "puzzle-" + kind + "-" + size; }

    function save() {
      if (finished) {
        ctx.save("puzzle", { finished: true, size: size });
        return;
      }
      ctx.save("puzzle", {
        finished: false,
        size: size,
        board: board,
        moves: moves,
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
      btn3.classList.toggle("on", size === 3);
      btn4.classList.toggle("on", size === 4);
    }

    function renderBoard() {
      boardEl.innerHTML = "";
      boardEl.className = "game-board puz-board" + (size === 4 ? " size4" : "");
      boardEl.style.gridTemplateColumns = "repeat(" + size + ",1fr)";
      board.forEach(function (value, idx) {
        var tile = ctx.el("button", "puz-tile", value === 0 ? "" : String(value));
        tile.type = "button";
        if (value === 0) tile.classList.add("blank");
        else if (value === idx + 1) tile.classList.add("home");
        tile.setAttribute("aria-label", value === 0 ? "空格" : "數字 " + value);
        tile.addEventListener("click", function () { onTile(idx); });
        boardEl.appendChild(tile);
      });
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
      size = newSize;
      board = scramble(size, size === 3 ? 80 : 160);
      moves = 0;
      elapsed = 0;
      started = false;
      finished = false;
      msgEl.textContent = "點空格旁的數字磚（或滑動）把它排回順序！";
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

    function applyMove(idx) {
      if (finished) return false;
      var next = tryMove(board, size, idx);
      if (!next) return false;
      board = next;
      moves += 1;
      if (!started) { started = true; startTimer(); }
      ctx.vibrate(10);
      renderBoard();
      renderStats();
      if (isSolved(board)) { onWin(); return true; }
      save();
      return true;
    }

    function onTile(idx) {
      applyMove(idx);
    }

    // 滑動手勢：往某方向滑，空格另一側的磚往該方向滑入空格
    var touchX = null;
    var touchY = null;
    boardEl.addEventListener("touchstart", function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      touchX = t.clientX;
      touchY = t.clientY;
    }, { passive: true });
    boardEl.addEventListener("touchend", function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (!t || touchX == null) return;
      var dx = t.clientX - touchX;
      var dy = t.clientY - touchY;
      touchX = null;
      touchY = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; // 太短視為點擊
      var blank = board.indexOf(0);
      var r = Math.floor(blank / size), c = blank % size;
      var idx = -1;
      if (Math.abs(dx) > Math.abs(dy)) {
        // 滑向左：空格右邊的磚左移；滑向右：空格左邊的磚右移
        if (dx < 0 && c < size - 1) idx = blank + 1;
        if (dx > 0 && c > 0) idx = blank - 1;
      } else {
        if (dy < 0 && r < size - 1) idx = blank + size;
        if (dy > 0 && r > 0) idx = blank - size;
      }
      if (idx >= 0) applyMove(idx);
    }, { passive: true });

    btn3.addEventListener("click", function () { if (size !== 3) newGame(3); });
    btn4.addEventListener("click", function () { if (size !== 4) newGame(4); });
    restartBtn.addEventListener("click", function () { newGame(size); });

    // 還原進行中盤面（須可解且未完成），否則開新局
    var saved = null;
    try { saved = ctx.load("puzzle", null); } catch (e) { saved = null; }
    var restored = false;
    if (saved && !saved.finished && (saved.size === 3 || saved.size === 4) &&
        Array.isArray(saved.board) && saved.board.length === saved.size * saved.size &&
        isSolvable(saved.board, saved.size) && !isSolved(saved.board)) {
      size = saved.size;
      board = saved.board.slice();
      moves = saved.moves || 0;
      elapsed = saved.elapsed || 0;
      started = !!saved.started;
      finished = false;
      msgEl.textContent = "已還原上次進度，繼續拼！";
      renderSeg();
      renderBoard();
      renderStats();
      if (started) startTimer();
      restored = true;
    }
    if (!restored) newGame(3);

    return function cleanup() {
      stopTimer();
      if (!finished) save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("puzzle", {
      title: "滑動拼圖",
      icon: "🧩",
      desc: "滑動數字磚，把它們排回正確順序",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      scramble: scramble,
      isSolvable: isSolvable,
      isSolved: isSolved,
      tryMove: tryMove
    };
  }
})();
