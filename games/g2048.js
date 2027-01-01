"use strict";
/* 2048 — 純邏輯 + UI 模組 */

/* 將一列（4 格）向左滑動合併，回 {row, scoreGained} */
function g2048SlideRowLeft(row) {
  var tiles = row.filter(function (v) { return v !== 0; });
  var out = [];
  var gained = 0;
  for (var i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      var merged = tiles[i] * 2;
      out.push(merged);
      gained += merged;
      i++; // 跳過被合併的那格（同一格一回合只能合併一次）
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { row: out, scoreGained: gained };
}

/* board: 16 長陣列；dir: 'left'|'right'|'up'|'down'
   回 {board: 新陣列（不改原陣列）, scoreGained, moved} */
function moveBoard(board, dir) {
  var result = new Array(16).fill(0);
  var scoreGained = 0;
  var line, idxs, slid, k;

  function processLine(idxsInSlideOrder) {
    line = idxsInSlideOrder.map(function (idx) { return board[idx]; });
    slid = g2048SlideRowLeft(line);
    scoreGained += slid.scoreGained;
    for (k = 0; k < 4; k++) result[idxsInSlideOrder[k]] = slid.row[k];
  }

  var r, c;
  if (dir === "left" || dir === "right") {
    for (r = 0; r < 4; r++) {
      idxs = [r * 4, r * 4 + 1, r * 4 + 2, r * 4 + 3];
      if (dir === "right") idxs.reverse();
      processLine(idxs);
    }
  } else if (dir === "up" || dir === "down") {
    for (c = 0; c < 4; c++) {
      idxs = [c, c + 4, c + 8, c + 12];
      if (dir === "down") idxs.reverse();
      processLine(idxs);
    }
  } else {
    return { board: board.slice(), scoreGained: 0, moved: false };
  }

  var moved = false;
  for (var i = 0; i < 16; i++) {
    if (result[i] !== board[i]) { moved = true; break; }
  }
  return { board: result, scoreGained: scoreGained, moved: moved };
}

/* 是否還有任何可移動的步（有空格或相鄰相同） */
function canMove(board) {
  var i, r, c;
  for (i = 0; i < 16; i++) if (board[i] === 0) return true;
  for (r = 0; r < 4; r++) {
    for (c = 0; c < 4; c++) {
      var v = board[r * 4 + c];
      if (c < 3 && board[r * 4 + c + 1] === v) return true;
      if (r < 3 && board[(r + 1) * 4 + c] === v) return true;
    }
  }
  return false;
}

function g2048Spawn(board) {
  var empties = [];
  for (var i = 0; i < 16; i++) if (board[i] === 0) empties.push(i);
  if (!empties.length) return -1;
  var idx = empties[Math.floor(Math.random() * empties.length)];
  board[idx] = Math.random() < 0.9 ? 2 : 4;
  return idx;
}

/* ---------------- UI ---------------- */

var G2048_CSS = [
  ".g2048-wrap{display:flex;flex-direction:column;align-items:center;gap:12px;width:min(94vw,440px);margin:0 auto;box-sizing:border-box}",
  ".g2048-board{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;width:min(92vw,420px);aspect-ratio:1/1;padding:10px;box-sizing:border-box;border-radius:12px;background:rgba(127,127,127,.22);user-select:none;-webkit-user-select:none;touch-action:none}",
  ".g2048-cell{display:flex;align-items:center;justify-content:center;border-radius:8px;background:rgba(127,127,127,.16);font-weight:800;font-size:clamp(22px,8vw,38px);line-height:1;aspect-ratio:1/1;box-sizing:border-box}",
  ".g2048-cell.small{font-size:clamp(18px,6.4vw,30px)}",
  ".g2048-cell.tiny{font-size:clamp(15px,5.2vw,24px)}",
  ".g2048-v2{background:#eee4da;color:#776e65}",
  ".g2048-v4{background:#ede0c8;color:#776e65}",
  ".g2048-v8{background:#f2b179;color:#f9f6f2}",
  ".g2048-v16{background:#f59563;color:#f9f6f2}",
  ".g2048-v32{background:#f67c5f;color:#f9f6f2}",
  ".g2048-v64{background:#f65e3b;color:#f9f6f2}",
  ".g2048-v128{background:#edcf72;color:#f9f6f2}",
  ".g2048-v256{background:#edcc61;color:#f9f6f2}",
  ".g2048-v512{background:#edc850;color:#f9f6f2}",
  ".g2048-v1024{background:#edc53f;color:#f9f6f2}",
  ".g2048-v2048{background:#edc22e;color:#f9f6f2;box-shadow:0 0 18px rgba(237,194,46,.75)}",
  ".g2048-vsuper{background:#3c3a32;color:#f9f6f2}",
  "@keyframes g2048-pop{0%{transform:scale(.6)}60%{transform:scale(1.08)}100%{transform:scale(1)}}",
  ".g2048-cell.spawn{animation:g2048-pop .18s ease-out}",
  ".g2048-wrap .msg{min-height:1.4em;text-align:center}",
  ".g2048-gain{color:#2f9e44;font-weight:700}"
].join("\n");

function g2048Mount(el, ctx) {
  var style = document.createElement("style");
  style.textContent = G2048_CSS;
  el.appendChild(style);

  var wrap = ctx.el("div", "g2048-wrap");
  el.appendChild(wrap);

  var state = null; // {board,score,prev:{board,score}|null,won,over}
  var lastSpawn = -1;
  var lastGain = 0;

  // --- 狀態列 ---
  var statRow = ctx.el("div", "stat-row");
  var scoreStat = ctx.el("div", "stat");
  var scoreVal = ctx.el("b", "", "0");
  scoreStat.appendChild(ctx.el("span", "", "分數 "));
  scoreStat.appendChild(scoreVal);
  var gainSpan = ctx.el("span", "g2048-gain", "");
  scoreStat.appendChild(gainSpan);
  var bestStat = ctx.el("div", "stat");
  var bestVal = ctx.el("b", "", "0");
  bestStat.appendChild(ctx.el("span", "", "最高 "));
  bestStat.appendChild(bestVal);
  statRow.appendChild(scoreStat);
  statRow.appendChild(bestStat);
  wrap.appendChild(statRow);

  // --- 工具列 ---
  var toolbar = ctx.el("div", "toolbar");
  var undoBtn = ctx.el("button", "btn btn-ghost", "↩️ 撤銷");
  undoBtn.type = "button";
  undoBtn.addEventListener("click", undo);
  var newBtn = ctx.el("button", "btn btn-primary", "新遊戲");
  newBtn.type = "button";
  newBtn.addEventListener("click", function () { newGame(); });
  toolbar.appendChild(undoBtn);
  toolbar.appendChild(newBtn);
  wrap.appendChild(toolbar);

  // --- 棋盤 ---
  var boardEl = ctx.el("div", "game-board g2048-board");
  var cellEls = [];
  for (var i = 0; i < 16; i++) {
    var cell = ctx.el("div", "g2048-cell");
    cellEls.push(cell);
    boardEl.appendChild(cell);
  }
  wrap.appendChild(boardEl);

  var msgEl = ctx.el("div", "msg", "滑動或用方向鍵，把相同數字合併到 2048！");
  wrap.appendChild(msgEl);

  function setMsg(text) { msgEl.textContent = text; }

  function save() {
    if (!state) return;
    ctx.save("g2048", {
      board: state.board,
      score: state.score,
      prev: state.prev,
      won: state.won,
      over: state.over
    });
  }

  function newGame() {
    state = { board: new Array(16).fill(0), score: 0, prev: null, won: false, over: false };
    g2048Spawn(state.board);
    lastSpawn = g2048Spawn(state.board);
    lastGain = 0;
    setMsg("滑動或用方向鍵，把相同數字合併到 2048！");
    save();
    render();
  }

  function restore() {
    var saved = ctx.load("g2048", null);
    if (saved && Array.isArray(saved.board) && saved.board.length === 16 &&
        saved.board.some(function (v) { return v !== 0; })) {
      state = {
        board: saved.board.slice(),
        score: saved.score | 0,
        prev: (saved.prev && Array.isArray(saved.prev.board) && saved.prev.board.length === 16)
          ? { board: saved.prev.board.slice(), score: saved.prev.score | 0 }
          : null,
        won: !!saved.won,
        over: !!saved.over
      };
      if (state.over) setMsg("遊戲結束！按「新遊戲」再來一局");
      render();
      return true;
    }
    return false;
  }

  function doMove(dir) {
    if (!state || state.over) return;
    var res = moveBoard(state.board, dir);
    if (!res.moved) return;
    state.prev = { board: state.board.slice(), score: state.score };
    state.board = res.board;
    state.score += res.scoreGained;
    lastGain = res.scoreGained;
    lastSpawn = g2048Spawn(state.board);
    ctx.vibrate(res.scoreGained > 0 ? 18 : 8);

    var isRecord = ctx.best("g2048", state.score, false);

    if (!state.won && state.board.indexOf(2048) >= 0) {
      state.won = true;
      setMsg("🎉 達成 2048！" + (isRecord ? "新紀錄！" : "") + "可以繼續挑戰更高分");
      ctx.vibrate(120);
    } else if (!canMove(state.board)) {
      state.over = true;
      setMsg("遊戲結束！得分 " + state.score + (isRecord ? "，新紀錄！" : "") + "，按「新遊戲」再來");
      ctx.vibrate(80);
    } else {
      setMsg("滑動或用方向鍵，把相同數字合併到 2048！");
    }
    save();
    render();
  }

  function undo() {
    if (!state || !state.prev) return;
    state.board = state.prev.board.slice();
    state.score = state.prev.score;
    state.prev = null;
    state.over = false;
    lastSpawn = -1;
    lastGain = 0;
    setMsg("已撤銷一步");
    save();
    render();
  }

  function render() {
    if (!state) return;
    scoreVal.textContent = String(state.score);
    gainSpan.textContent = lastGain > 0 ? " +" + lastGain : "";
    var best = ctx.getBest("g2048");
    bestVal.textContent = String(Math.max(best == null ? 0 : best, state.score));
    undoBtn.disabled = !state.prev;
    undoBtn.style.opacity = state.prev ? "" : ".45";
    for (var i = 0; i < 16; i++) {
      var v = state.board[i];
      var cell = cellEls[i];
      var cls = "g2048-cell";
      if (v !== 0) {
        cls += v <= 2048 ? " g2048-v" + v : " g2048-vsuper";
        if (v >= 10000) cls += " tiny";
        else if (v >= 1000) cls += " small";
        if (i === lastSpawn) cls += " spawn";
      }
      cell.className = cls;
      cell.textContent = v === 0 ? "" : String(v);
    }
  }

  // --- 觸控滑動 ---
  var touchX = null, touchY = null;
  boardEl.addEventListener("touchstart", function (e) {
    var t = e.changedTouches[0];
    touchX = t.clientX; touchY = t.clientY;
  }, { passive: true });
  boardEl.addEventListener("touchmove", function (e) {
    e.preventDefault(); // 防止滑動時捲動頁面
  }, { passive: false });
  boardEl.addEventListener("touchend", function (e) {
    if (touchX == null) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - touchX, dy = t.clientY - touchY;
    touchX = touchY = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? "right" : "left");
    else doMove(dy > 0 ? "down" : "up");
  }, { passive: true });

  // --- 滑鼠拖曳（桌面測試方便） ---
  var mouseX = null, mouseY = null;
  boardEl.addEventListener("mousedown", function (e) {
    mouseX = e.clientX; mouseY = e.clientY;
  });
  boardEl.addEventListener("mouseup", function (e) {
    if (mouseX == null) return;
    var dx = e.clientX - mouseX, dy = e.clientY - mouseY;
    mouseX = mouseY = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? "right" : "left");
    else doMove(dy > 0 ? "down" : "up");
  });

  // --- 鍵盤 ---
  var KEY_DIRS = {
    ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    a: "left", d: "right", w: "up", s: "down",
    A: "left", D: "right", W: "up", S: "down"
  };
  function onKeyDown(e) {
    var dir = KEY_DIRS[e.key];
    if (dir) {
      e.preventDefault();
      doMove(dir);
    } else if (e.key === "z" || e.key === "Z") {
      undo();
    }
  }
  document.addEventListener("keydown", onKeyDown);

  if (!restore()) newGame();

  return function cleanup() {
    document.removeEventListener("keydown", onKeyDown);
    save();
  };
}

if (typeof window !== "undefined" && window.SoloGames) {
  window.SoloGames.register("g2048", {
    title: "2048",
    icon: "🟧",
    desc: "滑動合併相同數字，挑戰 2048",
    mount: g2048Mount
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    moveBoard: moveBoard,
    canMove: canMove
  };
}
