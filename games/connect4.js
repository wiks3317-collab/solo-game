/*
 * 四子棋 Connect Four（單機 vs AI）
 *
 * 純邏輯介面（module.exports，Node 測試可用）：
 *   board 格式：長度 42 的陣列，row-major，row 0 在最上列、row 5 在最下列，
 *               index = row * 7 + col（col 0~6 由左到右）。
 *               格值：0 = 空、1 = 玩家（紅）、2 = AI（黃）。
 *   createBoard()                      -> 新的空 board（長度 42，全部 0）
 *   validCols(board)                   -> 可落子的欄位陣列（未滿的 col）
 *   dropPiece(board, col, player)      -> 落子後的 row（0~5）；欄滿/不合法回傳 -1。
 *                                         注意：會直接修改傳入的 board。
 *   checkWin(board, player)            -> 連成四子的 4 個 index 陣列；未獲勝回傳 null
 *                                         （涵蓋橫、直、兩種斜線）
 *   aiMove(board, aiPlayer, level)     -> AI 選擇的 col；board 已滿回傳 -1。
 *                                         不會修改傳入的 board。
 *                                         level："easy" 隨機／"normal" 先贏、擋勝、偏中央／
 *                                                "hard" minimax + alpha-beta（深度 6）。
 *                                         也接受 1/2/3 與「簡單/普通/困難」。
 *   isDraw(board)                      -> 是否和局（盤滿且無人獲勝）
 */
(function () {
  "use strict";

  var COLS = 7;
  var ROWS = 6;
  var CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6];

  function createBoard() {
    var board = [];
    for (var i = 0; i < COLS * ROWS; i++) board.push(0);
    return board;
  }

  function idx(row, col) { return row * COLS + col; }

  function validCols(board) {
    var cols = [];
    for (var c = 0; c < COLS; c++) {
      if (!board[idx(0, c)]) cols.push(c);
    }
    return cols;
  }

  // 落子：直接修改 board，回傳落點 row；欄滿或 col 不合法回傳 -1 且不修改
  function dropPiece(board, col, player) {
    if (typeof col !== "number" || col < 0 || col >= COLS || Math.floor(col) !== col) return -1;
    for (var r = ROWS - 1; r >= 0; r--) {
      if (!board[idx(r, col)]) {
        board[idx(r, col)] = player;
        return r;
      }
    }
    return -1;
  }

  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]]; // 橫、直、斜下右、斜下左

  function checkWin(board, player) {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (board[idx(r, c)] !== player) continue;
        for (var d = 0; d < DIRS.length; d++) {
          var dr = DIRS[d][0];
          var dc = DIRS[d][1];
          var endR = r + dr * 3;
          var endC = c + dc * 3;
          if (endR < 0 || endR >= ROWS || endC < 0 || endC >= COLS) continue;
          var line = [idx(r, c)];
          var ok = true;
          for (var k = 1; k < 4; k++) {
            var i = idx(r + dr * k, c + dc * k);
            if (board[i] !== player) { ok = false; break; }
            line.push(i);
          }
          if (ok) return line;
        }
      }
    }
    return null;
  }

  function isDraw(board) {
    return validCols(board).length === 0 &&
      !checkWin(board, 1) && !checkWin(board, 2);
  }

  function normalizeLevel(level) {
    if (level === "easy" || level === 1 || level === "簡單") return "easy";
    if (level === "hard" || level === 3 || level === "困難") return "hard";
    return "normal";
  }

  function opponentOf(player) { return player === 1 ? 2 : 1; }

  // 試落子檢查是否獲勝（不留下修改）
  function wouldWin(board, col, player) {
    var row = dropPiece(board, col, player);
    if (row < 0) return false;
    var win = !!checkWin(board, player);
    board[idx(row, col)] = 0;
    return win;
  }

  // 盤面評估（以 aiPlayer 視角，分數越高對 AI 越有利）
  function evaluate(board, aiPlayer) {
    var opp = opponentOf(aiPlayer);
    var score = 0;
    var r, c, i;

    // 中央欄權重：越靠中央的棋子價值越高
    var colWeight = [1, 2, 3, 5, 3, 2, 1];
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        var v = board[idx(r, c)];
        if (v === aiPlayer) score += colWeight[c];
        else if (v === opp) score -= colWeight[c];
      }
    }

    // 所有長度 4 的窗口：連子潛力評分
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        for (var d = 0; d < DIRS.length; d++) {
          var dr = DIRS[d][0];
          var dc = DIRS[d][1];
          var endR = r + dr * 3;
          var endC = c + dc * 3;
          if (endR < 0 || endR >= ROWS || endC < 0 || endC >= COLS) continue;
          var mine = 0, theirs = 0, empty = 0;
          for (var k = 0; k < 4; k++) {
            var cell = board[idx(r + dr * k, c + dc * k)];
            if (cell === aiPlayer) mine++;
            else if (cell === opp) theirs++;
            else empty++;
          }
          if (mine && theirs) continue; // 已被擋死
          if (mine === 4) score += 100000;
          else if (mine === 3 && empty === 1) score += 120;
          else if (mine === 2 && empty === 2) score += 14;
          else if (mine === 1 && empty === 3) score += 2;
          else if (theirs === 4) score -= 100000;
          else if (theirs === 3 && empty === 1) score -= 140; // 對手威脅略重，優先防守
          else if (theirs === 2 && empty === 2) score -= 14;
          else if (theirs === 1 && empty === 3) score -= 2;
        }
      }
    }
    return score;
  }

  var WIN_SCORE = 1000000;

  function minimax(board, depth, alpha, beta, maximizing, aiPlayer) {
    var opp = opponentOf(aiPlayer);
    // 上一步是否已分勝負（depth 越大代表越快獲勝，分數越高）
    if (checkWin(board, aiPlayer)) return WIN_SCORE + depth;
    if (checkWin(board, opp)) return -WIN_SCORE - depth;
    var cols = validCols(board);
    if (depth === 0 || cols.length === 0) return evaluate(board, aiPlayer);

    // 依中央優先排序，提升 alpha-beta 剪枝效率
    cols.sort(function (a, b) {
      return CENTER_ORDER.indexOf(a) - CENTER_ORDER.indexOf(b);
    });

    var i, col, row, val;
    if (maximizing) {
      var best = -Infinity;
      for (i = 0; i < cols.length; i++) {
        col = cols[i];
        row = dropPiece(board, col, aiPlayer);
        val = minimax(board, depth - 1, alpha, beta, false, aiPlayer);
        board[idx(row, col)] = 0;
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      return best;
    }
    var worst = Infinity;
    for (i = 0; i < cols.length; i++) {
      col = cols[i];
      row = dropPiece(board, col, opp);
      val = minimax(board, depth - 1, alpha, beta, true, aiPlayer);
      board[idx(row, col)] = 0;
      if (val < worst) worst = val;
      if (worst < beta) beta = worst;
      if (alpha >= beta) break;
    }
    return worst;
  }

  function aiMove(board, aiPlayer, level) {
    var cols = validCols(board);
    if (cols.length === 0) return -1;
    var lv = normalizeLevel(level);
    var opp = opponentOf(aiPlayer);
    var i, col;

    if (lv === "easy") {
      return cols[Math.floor(Math.random() * cols.length)];
    }

    // 普通與困難共通：能贏先贏、對手要贏先擋
    for (i = 0; i < CENTER_ORDER.length; i++) {
      col = CENTER_ORDER[i];
      if (cols.indexOf(col) !== -1 && wouldWin(board, col, aiPlayer)) return col;
    }
    for (i = 0; i < CENTER_ORDER.length; i++) {
      col = CENTER_ORDER[i];
      if (cols.indexOf(col) !== -1 && wouldWin(board, col, opp)) return col;
    }

    if (lv === "normal") {
      // 偏好中央；但避開「落子後讓對手下一手直接獲勝」的欄位（有其他選擇時）
      var safe = cols.filter(function (c) {
        var row = dropPiece(board, c, aiPlayer);
        var givesWin = false;
        var next = validCols(board);
        for (var j = 0; j < next.length; j++) {
          if (wouldWin(board, next[j], opp)) { givesWin = true; break; }
        }
        board[idx(row, c)] = 0;
        return !givesWin;
      });
      var pool = safe.length ? safe : cols;
      for (i = 0; i < CENTER_ORDER.length; i++) {
        if (pool.indexOf(CENTER_ORDER[i]) !== -1) return CENTER_ORDER[i];
      }
      return pool[0];
    }

    // 困難：minimax + alpha-beta，深度 6
    var work = board.slice();
    var bestCol = cols[0];
    var bestScore = -Infinity;
    var alpha = -Infinity;
    var ordered = CENTER_ORDER.filter(function (c) { return cols.indexOf(c) !== -1; });
    for (i = 0; i < ordered.length; i++) {
      col = ordered[i];
      var row = dropPiece(work, col, aiPlayer);
      var score = minimax(work, 5, alpha, Infinity, false, aiPlayer);
      work[idx(row, col)] = 0;
      if (score > bestScore) {
        bestScore = score;
        bestCol = col;
      }
      if (score > alpha) alpha = score;
    }
    return bestCol;
  }

  var CSS = [
    ".c4-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;box-sizing:border-box}",
    ".c4-wrap .toolbar,.c4-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box}",
    ".c4-wrap .toolbar{flex-wrap:nowrap;justify-content:center;gap:6px}",
    ".c4-wrap .seg button{padding:8px 9px;font-size:13px;white-space:nowrap}",
    ".c4-wrap .btn{padding:8px 10px;font-size:13px;white-space:nowrap}",
    ".c4-wrap .stat-row{flex-wrap:nowrap}",
    ".c4-wrap .stat{min-width:0;padding:6px 4px}",
    ".c4-board{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;",
    "width:min(92vw,420px);box-sizing:border-box;padding:10px;border-radius:16px;",
    "background:var(--c4-frame,#2f5fd0);box-shadow:inset 0 2px 8px rgba(0,0,0,.25)}",
    ".c4-cell{aspect-ratio:1/1;border:none;border-radius:50%;cursor:pointer;padding:0;",
    "background:var(--panel,#f4f4f8);display:flex;align-items:center;justify-content:center;",
    "-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
    ".c4-cell .c4-piece{width:86%;height:86%;border-radius:50%;pointer-events:none;",
    "transition:transform .12s ease,opacity .12s ease}",
    ".c4-cell.p1 .c4-piece{background:radial-gradient(circle at 35% 30%,#ff8a7a,#e63946 65%)}",
    ".c4-cell.p2 .c4-piece{background:radial-gradient(circle at 35% 30%,#ffe08a,#f2b705 65%)}",
    ".c4-cell.ghost .c4-piece{opacity:.45}",
    ".c4-cell.last .c4-piece{box-shadow:0 0 0 3px rgba(255,255,255,.85)}",
    ".c4-cell.win .c4-piece{box-shadow:0 0 0 3px #fff,0 0 14px 4px rgba(255,255,255,.8);",
    "animation:c4-pulse .7s ease-in-out infinite alternate}",
    "@keyframes c4-pulse{from{transform:scale(1)}to{transform:scale(1.12)}}",
    ".c4-wrap .msg{min-height:1.4em;text-align:center}"
  ].join("\n");

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "c4-wrap");
    el.appendChild(wrap);

    // 工具列：難度 seg + 先後手 seg + 新局
    var toolbar = ctx.el("div", "toolbar");
    var levelSeg = ctx.el("div", "seg");
    var levelBtns = {};
    [["easy", "簡單"], ["normal", "普通"], ["hard", "困難"]].forEach(function (pair) {
      var b = ctx.el("button", "", pair[1]);
      b.type = "button";
      b.addEventListener("click", function () { setLevel(pair[0]); });
      levelSeg.appendChild(b);
      levelBtns[pair[0]] = b;
    });
    var firstSeg = ctx.el("div", "seg");
    var firstBtns = {};
    [["player", "我先"], ["ai", "AI先"]].forEach(function (pair) {
      var b = ctx.el("button", "", pair[1]);
      b.type = "button";
      b.addEventListener("click", function () { setFirst(pair[0]); });
      firstSeg.appendChild(b);
      firstBtns[pair[0]] = b;
    });
    var restartBtn = ctx.el("button", "btn btn-ghost", "新局");
    restartBtn.type = "button";
    restartBtn.addEventListener("click", function () { newGame(); });
    toolbar.appendChild(levelSeg);
    toolbar.appendChild(firstSeg);
    toolbar.appendChild(restartBtn);
    wrap.appendChild(toolbar);

    // 統計列：戰績
    var statRow = ctx.el("div", "stat-row");
    function makeStat(label) {
      var st = ctx.el("div", "stat");
      var lab = ctx.el("span", "", label);
      var val = ctx.el("b", "", "0");
      st.appendChild(lab);
      st.appendChild(val);
      statRow.appendChild(st);
      return val;
    }
    var winVal = makeStat("🔴 我勝");
    var loseVal = makeStat("🟡 AI勝");
    var drawVal = makeStat("和局");
    var hardVal = makeStat("困難勝");
    wrap.appendChild(statRow);

    var boardEl = ctx.el("div", "game-board c4-board");
    wrap.appendChild(boardEl);

    var msgEl = ctx.el("div", "msg", "");
    wrap.appendChild(msgEl);

    // 狀態
    var board = createBoard();
    var level = "normal";
    var first = "player";       // "player" | "ai"
    var turn = 1;               // 1 玩家、2 AI
    var finished = false;
    var winner = 0;             // 0 未分/和局、1 玩家、2 AI
    var winLine = null;
    var lastMove = -1;          // 最後落子 index
    var hoverCol = -1;
    var aiTimer = null;
    var record = { player: 0, ai: 0, draw: 0, hardWins: 0 };
    var cellEls = [];

    function save() {
      ctx.save("connect4", {
        board: board,
        level: level,
        first: first,
        turn: turn,
        finished: finished,
        winner: winner,
        winLine: winLine,
        lastMove: lastMove,
        record: record
      });
    }

    function renderSegs() {
      Object.keys(levelBtns).forEach(function (k) {
        levelBtns[k].classList.toggle("on", k === level);
      });
      Object.keys(firstBtns).forEach(function (k) {
        firstBtns[k].classList.toggle("on", k === first);
      });
    }

    function renderStats() {
      winVal.textContent = String(record.player);
      loseVal.textContent = String(record.ai);
      drawVal.textContent = String(record.draw);
      hardVal.textContent = String(record.hardWins);
    }

    function landingRow(col) {
      for (var r = ROWS - 1; r >= 0; r--) {
        if (!board[idx(r, col)]) return r;
      }
      return -1;
    }

    function renderBoard() {
      var ghostIdx = -1;
      if (!finished && turn === 1 && hoverCol >= 0) {
        var lr = landingRow(hoverCol);
        if (lr >= 0) ghostIdx = idx(lr, hoverCol);
      }
      for (var i = 0; i < cellEls.length; i++) {
        var cell = cellEls[i];
        var v = board[i];
        cell.className = "c4-cell" +
          (v === 1 ? " p1" : v === 2 ? " p2" : i === ghostIdx ? " p1 ghost" : "") +
          (i === lastMove && v ? " last" : "") +
          (winLine && winLine.indexOf(i) !== -1 ? " win" : "");
      }
    }

    function buildBoard() {
      boardEl.innerHTML = "";
      cellEls = [];
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          (function (col) {
            var cell = ctx.el("button", "c4-cell");
            cell.type = "button";
            cell.setAttribute("aria-label", "第 " + (col + 1) + " 欄");
            var piece = ctx.el("span", "c4-piece");
            cell.appendChild(piece);
            cell.addEventListener("click", function () { onColumn(col); });
            cell.addEventListener("mouseenter", function () {
              hoverCol = col;
              renderBoard();
            });
            cell.addEventListener("focus", function () {
              hoverCol = col;
              renderBoard();
            });
            boardEl.appendChild(cell);
            cellEls.push(cell);
          })(c);
        }
      }
      boardEl.addEventListener("mouseleave", function () {
        hoverCol = -1;
        renderBoard();
      });
    }

    function setMsg(text, cls) {
      msgEl.textContent = text;
      msgEl.className = "msg" + (cls ? " " + cls : "");
    }

    function stopAiTimer() {
      if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    }

    function scheduleAi() {
      stopAiTimer();
      setMsg("AI 思考中…");
      aiTimer = setTimeout(function () {
        aiTimer = null;
        if (finished || turn !== 2) return;
        var col = aiMove(board, 2, level);
        if (col < 0) { finishDraw(); return; }
        applyMove(col, 2);
      }, 380);
    }

    function finishWin(player, line) {
      finished = true;
      winner = player;
      winLine = line;
      if (player === 1) {
        record.player += 1;
        if (level === "hard") {
          record.hardWins += 1;
          ctx.best("connect4-hard-wins", record.hardWins);
        }
        ctx.vibrate(120);
        setMsg("🎉 你贏了！連成四子！", "win");
      } else {
        record.ai += 1;
        ctx.vibrate(60);
        setMsg("AI 連成四子，這局輸了，再來一局？", "lose");
      }
      renderBoard();
      renderStats();
      save();
    }

    function finishDraw() {
      finished = true;
      winner = 0;
      winLine = null;
      record.draw += 1;
      setMsg("盤面填滿，和局！");
      renderBoard();
      renderStats();
      save();
    }

    function applyMove(col, player) {
      var row = dropPiece(board, col, player);
      if (row < 0) return false;
      lastMove = idx(row, col);
      hoverCol = -1;
      ctx.vibrate(15);
      var line = checkWin(board, player);
      if (line) { finishWin(player, line); return true; }
      if (validCols(board).length === 0) { finishDraw(); return true; }
      turn = opponentOf(player);
      renderBoard();
      save();
      if (turn === 2) scheduleAi();
      else setMsg("輪到你，點一欄落子 🔴");
      return true;
    }

    function onColumn(col) {
      if (finished || turn !== 1 || aiTimer) return;
      if (landingRow(col) < 0) {
        setMsg("這一欄已經滿了，換一欄吧");
        return;
      }
      applyMove(col, 1);
    }

    function newGame() {
      stopAiTimer();
      board = createBoard();
      finished = false;
      winner = 0;
      winLine = null;
      lastMove = -1;
      hoverCol = -1;
      turn = first === "ai" ? 2 : 1;
      renderSegs();
      renderBoard();
      renderStats();
      save();
      if (turn === 2) scheduleAi();
      else setMsg("輪到你，點一欄落子 🔴");
    }

    function setLevel(lv) {
      if (lv === level) return;
      level = lv;
      renderSegs();
      save();
      if (!finished) {
        var name = lv === "easy" ? "簡單" : lv === "hard" ? "困難" : "普通";
        if (turn === 1) setMsg("已切換為" + name + "難度，輪到你落子 🔴");
      }
    }

    function setFirst(f) {
      if (f === first) return;
      first = f;
      newGame(); // 先後手變更直接開新局
    }

    buildBoard();

    // 還原存檔（盤面中斷續玩 + 戰績），否則開新局
    var saved = null;
    try { saved = ctx.load("connect4", null); } catch (e) { saved = null; }
    var restored = false;
    if (saved && saved.record &&
        typeof saved.record.player === "number" &&
        typeof saved.record.ai === "number" &&
        typeof saved.record.draw === "number") {
      record = {
        player: saved.record.player || 0,
        ai: saved.record.ai || 0,
        draw: saved.record.draw || 0,
        hardWins: saved.record.hardWins || 0
      };
      // 困難勝場與 best 紀錄取較大者，避免兩邊不一致
      var bestHard = null;
      try { bestHard = ctx.getBest("connect4-hard-wins"); } catch (e) { bestHard = null; }
      if (typeof bestHard === "number" && bestHard > record.hardWins) {
        record.hardWins = bestHard;
      }
    }
    if (saved && Array.isArray(saved.board) && saved.board.length === COLS * ROWS &&
        saved.board.every(function (v) { return v === 0 || v === 1 || v === 2; })) {
      board = saved.board.slice();
      level = normalizeLevel(saved.level);
      first = saved.first === "ai" ? "ai" : "player";
      turn = saved.turn === 2 ? 2 : 1;
      finished = !!saved.finished;
      winner = saved.winner === 1 || saved.winner === 2 ? saved.winner : 0;
      winLine = Array.isArray(saved.winLine) ? saved.winLine.slice() : null;
      lastMove = typeof saved.lastMove === "number" ? saved.lastMove : -1;
      // 存檔若與盤面不一致（例如已分勝負卻標未結束），以盤面為準修正顯示，
      // 但不重複計入戰績
      if (!finished) {
        var line1 = checkWin(board, 1);
        var line2 = checkWin(board, 2);
        if (line1 || line2) {
          finished = true;
          winner = line1 ? 1 : 2;
          winLine = line1 || line2;
        } else if (validCols(board).length === 0) {
          finished = true;
          winner = 0;
        }
      }
      renderSegs();
      renderBoard();
      renderStats();
      if (finished) {
        if (winner === 1) setMsg("🎉 你贏了！按「新局」再來一場", "win");
        else if (winner === 2) setMsg("AI 獲勝，按「新局」再挑戰", "lose");
        else setMsg("和局！按「新局」再來一場");
      } else if (turn === 2) {
        scheduleAi();
      } else if (board.some(function (v) { return v !== 0; })) {
        setMsg("已還原上次盤面，輪到你落子 🔴");
      } else {
        setMsg("輪到你，點一欄落子 🔴");
      }
      restored = true;
    }
    if (!restored) newGame();

    return function cleanup() {
      stopAiTimer();
      save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("connect4", {
      title: "四子棋",
      icon: "🔴",
      desc: "連成四子獲勝，挑戰 AI 三種難度",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      createBoard: createBoard,
      dropPiece: dropPiece,
      checkWin: checkWin,
      aiMove: aiMove,
      validCols: validCols,
      isDraw: isDraw
    };
  }
})();
