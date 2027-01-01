(function () {
  "use strict";

  var ROWS = 6;
  var COLS = 8;
  // 圖案 id（1 起）對應的 emoji；board 內存 id，0 為空格
  var EMOJIS = [
    "🍎", "🍌", "🍇", "🍓", "🍑", "🍍", "🥝", "🍒",
    "🐶", "🐱", "🐼", "🦊", "🐸", "🦁", "🐷", "🐰",
    "⭐", "🌙", "🔥", "🎈"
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

  // board 長度 rows*cols，0 為空、其他為圖案 id 或 emoji；a/b 為 index。
  // 兩格圖案相同且路徑轉折 <= 2（可繞棋盤外圈一格）時回傳路徑點陣列，
  // 每點為 {r, c}（row/col，可為 -1 或 rows/cols 表示外圈），
  // 只含起點、轉折點與終點；不可連回傳 null。
  function findPath(board, rows, cols, a, b) {
    if (!Array.isArray(board) || a === b) return null;
    if (a < 0 || b < 0 || a >= rows * cols || b >= rows * cols) return null;
    var va = board[a];
    if (!va || va !== board[b]) return null;

    var ar = Math.floor(a / cols), ac = a % cols;
    var br = Math.floor(b / cols), bc = b % cols;
    var DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    function key(r, c, d) { return ((r + 1) * (cols + 2) + (c + 1)) * 5 + d; }
    function passable(r, c) {
      if (r < 0 || r >= rows || c < 0 || c >= cols) return true; // 外圈
      var idx = r * cols + c;
      return idx === a || idx === b || !board[idx];
    }

    // 以 (轉折數, 步數) 為成本的 Dijkstra，棋盤小用線性取最小即可
    var best = {};   // key -> [turns, steps]
    var parent = {}; // key -> 前一個 key
    var nodeOf = {}; // key -> {r, c}
    var startKey = key(ar, ac, 4);
    best[startKey] = [0, 0];
    nodeOf[startKey] = { r: ar, c: ac };
    var pq = [{ r: ar, c: ac, d: 4, turns: 0, steps: 0 }];

    while (pq.length) {
      var mi = 0;
      for (var i = 1; i < pq.length; i++) {
        if (pq[i].turns < pq[mi].turns ||
            (pq[i].turns === pq[mi].turns && pq[i].steps < pq[mi].steps)) mi = i;
      }
      var cur = pq.splice(mi, 1)[0];
      var curKey = key(cur.r, cur.c, cur.d);
      var known = best[curKey];
      if (!known || known[0] !== cur.turns || known[1] !== cur.steps) continue;

      if (cur.r === br && cur.c === bc && cur.d !== 4) {
        // 回溯路徑並壓縮共線點，只留起訖與轉折點
        var pts = [];
        var k = curKey;
        while (k != null) {
          pts.push(nodeOf[k]);
          k = parent[k];
        }
        pts.reverse();
        var out = [pts[0]];
        for (var p = 1; p < pts.length - 1; p++) {
          var dr1 = pts[p].r - pts[p - 1].r, dc1 = pts[p].c - pts[p - 1].c;
          var dr2 = pts[p + 1].r - pts[p].r, dc2 = pts[p + 1].c - pts[p].c;
          if (dr1 !== dr2 || dc1 !== dc2) out.push(pts[p]);
        }
        out.push(pts[pts.length - 1]);
        return out;
      }

      for (var nd = 0; nd < 4; nd++) {
        var nr = cur.r + DIRS[nd][0];
        var nc = cur.c + DIRS[nd][1];
        if (nr < -1 || nr > rows || nc < -1 || nc > cols) continue;
        if (!passable(nr, nc)) continue;
        var nturns = cur.turns + (cur.d !== 4 && cur.d !== nd ? 1 : 0);
        if (nturns > 2) continue;
        var nsteps = cur.steps + 1;
        var nk = key(nr, nc, nd);
        var prev = best[nk];
        if (prev && (prev[0] < nturns || (prev[0] === nturns && prev[1] <= nsteps))) continue;
        best[nk] = [nturns, nsteps];
        parent[nk] = curKey;
        nodeOf[nk] = { r: nr, c: nc };
        pq.push({ r: nr, c: nc, d: nd, turns: nturns, steps: nsteps });
      }
    }
    return null;
  }

  function canLink(board, rows, cols, a, b) {
    return findPath(board, rows, cols, a, b) !== null;
  }

  // 找一組可消的 [a, b]（index），無路可消回傳 null
  function hasAnyMove(board, rows, cols) {
    if (!Array.isArray(board)) return null;
    var groups = {};
    for (var i = 0; i < rows * cols; i++) {
      var v = board[i];
      if (!v) continue;
      var k = String(v);
      if (!groups[k]) groups[k] = [];
      groups[k].push(i);
    }
    for (var g in groups) {
      var list = groups[g];
      for (var x = 0; x < list.length; x++) {
        for (var y = x + 1; y < list.length; y++) {
          if (findPath(board, rows, cols, list[x], list[y])) return [list[x], list[y]];
        }
      }
    }
    return null;
  }

  // 產生 rows*cols 棋盤（總格數須為偶數），圖案 id 1..kinds，
  // 每種圖案出現偶數次；盡量保證開局至少有一組可消。
  function createBoard(rows, cols, kinds) {
    var total = rows * cols;
    var pairs = Math.floor(total / 2);
    var k = Math.max(1, Math.min(Math.floor(kinds) || 1, pairs));
    var tiles = [];
    for (var i = 0; i < pairs; i++) {
      var id = (i % k) + 1;
      tiles.push(id);
      tiles.push(id);
    }
    var board = tiles;
    if (total % 2 === 1) board = tiles.concat([0]);
    for (var attempt = 0; attempt < 60; attempt++) {
      shuffle(board);
      if (hasAnyMove(board, rows, cols)) break;
    }
    return board;
  }

  var CSS = [
    ".ll-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;box-sizing:border-box}",
    ".ll-wrap .toolbar,.ll-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box;margin:0}",
    ".ll-wrap .stat{min-width:0}",
    ".ll-board{display:grid;gap:4px;width:min(92vw,420px);box-sizing:border-box}",
    ".ll-cell{aspect-ratio:1/1;border:1px solid var(--line,#ddd);border-radius:9px;cursor:pointer;",
    "display:flex;align-items:center;justify-content:center;padding:0;",
    "background:var(--panel,#f4f4f8);font-size:clamp(18px,6.5vw,30px);line-height:1;",
    "-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
    ".ll-cell.empty{background:transparent;border-color:transparent;cursor:default}",
    ".ll-cell.sel{outline:3px solid var(--accent,#5b6ee1);outline-offset:-3px}",
    ".ll-cell.hint{outline:3px solid var(--ok,#2e9e5b);outline-offset:-3px}",
    ".ll-cell.path{background:var(--accent,#5b6ee1);color:#fff}",
    ".ll-wrap .msg{min-height:1.4em;text-align:center;margin:0}"
  ].join("\n");

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "ll-wrap");
    el.appendChild(wrap);

    var toolbar = ctx.el("div", "toolbar");
    var hintBtn = ctx.el("button", "btn btn-ghost", "💡 提示");
    var shuffleBtn = ctx.el("button", "btn btn-ghost", "🔀 重排");
    var restartBtn = ctx.el("button", "btn btn-ghost", "重新開始");
    [hintBtn, shuffleBtn, restartBtn].forEach(function (b) {
      b.type = "button";
      toolbar.appendChild(b);
    });
    wrap.appendChild(toolbar);

    var statRow = ctx.el("div", "stat-row");
    function makeStat(label) {
      var st = ctx.el("div", "stat");
      var val = ctx.el("b", "", "—");
      st.appendChild(ctx.el("span", "", label));
      st.appendChild(val);
      statRow.appendChild(st);
      return val;
    }
    var levelVal = makeStat("關卡");
    var scoreVal = makeStat("分數");
    var timeVal = makeStat("時間");
    var bestVal = makeStat("最佳");
    wrap.appendChild(statRow);

    var boardEl = ctx.el("div", "game-board ll-board");
    boardEl.style.gridTemplateColumns = "repeat(" + COLS + ",1fr)";
    wrap.appendChild(boardEl);

    var msgEl = ctx.el("div", "msg", "");
    wrap.appendChild(msgEl);

    var board = [];
    var level = 1;
    var score = 0;
    var elapsed = 0;
    var remaining = 0;
    var selected = -1;
    var hintPair = null;
    var lock = false;
    var timer = null;
    var pathTimer = null;
    var cellEls = [];

    function kindsForLevel(lv) { return Math.min(8 + lv * 2, 16); }

    function save() {
      ctx.save("linklink", {
        board: board, level: level, score: score, elapsed: elapsed
      });
    }

    function renderStats() {
      levelVal.textContent = String(level);
      scoreVal.textContent = String(score);
      timeVal.textContent = ctx.fmtTime(elapsed);
      var best = ctx.getBest("linklink");
      bestVal.textContent = best == null ? "—" : String(best);
    }

    function paintCell(idx) {
      var cell = cellEls[idx];
      if (!cell) return;
      var v = board[idx];
      cell.classList.toggle("empty", !v);
      cell.classList.toggle("sel", idx === selected);
      cell.classList.toggle("hint",
        !!hintPair && (hintPair[0] === idx || hintPair[1] === idx));
      cell.textContent = v ? EMOJIS[(v - 1) % EMOJIS.length] : "";
    }

    function renderBoard() {
      boardEl.innerHTML = "";
      cellEls = board.map(function (_, idx) {
        var cell = ctx.el("button", "ll-cell", "");
        cell.type = "button";
        cell.setAttribute("aria-label", "格子 " + (idx + 1));
        cell.addEventListener("click", function () { onCell(idx); });
        boardEl.appendChild(cell);
        return cell;
      });
      board.forEach(function (_, idx) { paintCell(idx); });
    }

    function startTimer() {
      if (timer) return;
      timer = setInterval(function () {
        elapsed += 1;
        timeVal.textContent = ctx.fmtTime(elapsed);
        if (elapsed % 5 === 0) save();
      }, 1000);
    }

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function newLevel(lv, keepScore) {
      level = lv;
      if (!keepScore) { score = 0; elapsed = 0; }
      board = createBoard(ROWS, COLS, kindsForLevel(level));
      remaining = ROWS * COLS;
      selected = -1;
      hintPair = null;
      lock = false;
      msgEl.textContent = "點選兩個相同圖案，兩折內連線消除！";
      renderBoard();
      renderStats();
      startTimer();
      save();
    }

    // 把剩餘圖案重新洗牌（數量不變），盡量洗到有路可消
    function reshuffle(auto) {
      var positions = [];
      var values = [];
      board.forEach(function (v, idx) {
        if (v) { positions.push(idx); values.push(v); }
      });
      if (values.length < 2) return;
      for (var attempt = 0; attempt < 200; attempt++) {
        shuffle(values);
        positions.forEach(function (pos, i) { board[pos] = values[i]; });
        if (hasAnyMove(board, ROWS, COLS)) break;
      }
      selected = -1;
      hintPair = null;
      board.forEach(function (_, idx) { paintCell(idx); });
      msgEl.textContent = auto ? "無路可消，已自動重排！" : "已重新排列圖案";
      save();
    }

    function afterRemove() {
      remaining -= 2;
      score += 100;
      ctx.best("linklink", score);
      renderStats();
      if (remaining <= 0) {
        score += 500;
        ctx.best("linklink", score);
        ctx.vibrate(120);
        renderStats();
        msgEl.textContent = "🎉 過關！獎勵 500 分，進入第 " + (level + 1) + " 關";
        save();
        pathTimer = setTimeout(function () {
          pathTimer = null;
          newLevel(level + 1, true);
        }, 1200);
        return;
      }
      if (!hasAnyMove(board, ROWS, COLS)) reshuffle(true);
      save();
    }

    function onCell(idx) {
      if (lock || !board[idx]) return;
      if (selected === idx) {
        selected = -1;
        paintCell(idx);
        return;
      }
      if (selected === -1 || board[selected] !== board[idx]) {
        var prev = selected;
        selected = idx;
        if (prev !== -1) paintCell(prev);
        paintCell(idx);
        ctx.vibrate(10);
        return;
      }
      var a = selected;
      var path = findPath(board, ROWS, COLS, a, idx);
      if (!path) {
        msgEl.textContent = "這兩個連不起來（超過兩折），換一組試試";
        ctx.vibrate(60);
        selected = idx;
        paintCell(a);
        paintCell(idx);
        return;
      }
      // 高亮連線經過的格子，短暫顯示後消除
      lock = true;
      selected = -1;
      hintPair = null;
      var marked = [];
      for (var s = 0; s < path.length - 1; s++) {
        var r = path[s].r, c = path[s].c;
        var dr = Math.sign(path[s + 1].r - r);
        var dc = Math.sign(path[s + 1].c - c);
        while (r !== path[s + 1].r || c !== path[s + 1].c) {
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) marked.push(r * COLS + c);
          r += dr;
          c += dc;
        }
      }
      marked.push(idx);
      marked.forEach(function (m) {
        if (cellEls[m]) cellEls[m].classList.add("path");
      });
      paintCell(a);
      paintCell(idx);
      cellEls[a].classList.add("path");
      cellEls[idx].classList.add("path");
      ctx.vibrate(30);
      pathTimer = setTimeout(function () {
        pathTimer = null;
        board[a] = 0;
        board[idx] = 0;
        marked.forEach(function (m) {
          if (cellEls[m]) cellEls[m].classList.remove("path");
          paintCell(m);
        });
        lock = false;
        msgEl.textContent = "消除！+100 分";
        afterRemove();
      }, 320);
    }

    hintBtn.addEventListener("click", function () {
      if (lock) return;
      var move = hasAnyMove(board, ROWS, COLS);
      if (!move) { reshuffle(true); return; }
      var old = hintPair;
      hintPair = move;
      if (old) { paintCell(old[0]); paintCell(old[1]); }
      paintCell(move[0]);
      paintCell(move[1]);
      msgEl.textContent = "提示：綠框的兩個可以消除";
    });
    shuffleBtn.addEventListener("click", function () {
      if (!lock) reshuffle(false);
    });
    restartBtn.addEventListener("click", function () { newLevel(1, false); });

    // 還原進行中盤面，否則開新局
    var saved = null;
    try { saved = ctx.load("linklink", null); } catch (e) { saved = null; }
    var restored = false;
    if (saved && Array.isArray(saved.board) && saved.board.length === ROWS * COLS &&
        saved.board.some(function (v) { return !!v; })) {
      board = saved.board.slice();
      level = Math.max(1, saved.level || 1);
      score = saved.score || 0;
      elapsed = saved.elapsed || 0;
      remaining = board.filter(function (v) { return !!v; }).length;
      msgEl.textContent = "已還原上次進度，繼續消除！";
      renderBoard();
      renderStats();
      startTimer();
      restored = true;
    }
    if (!restored) newLevel(1, false);

    return function cleanup() {
      stopTimer();
      if (pathTimer) clearTimeout(pathTimer);
      save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("linklink", {
      title: "連連看",
      icon: "🔗",
      desc: "相同圖案兩折內連線消除",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      findPath: findPath,
      canLink: canLink,
      hasAnyMove: hasAnyMove,
      createBoard: createBoard
    };
  }
})();
