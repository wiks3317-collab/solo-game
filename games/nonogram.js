(function () {
  "use strict";

  // 純邏輯介面：
  //   PUZZLES = { 5: [題目, ...], 10: [題目, ...] }
  //     每個題目是字串陣列（地圖），每字串一列，長度 = 尺寸；
  //     "#" 表示應塗黑，"." 表示空白。例如 PUZZLES[5][0] 為 5 個長度 5 的字串。
  //   cluesFor(line) -> 數字陣列
  //     line 可為字串（"#.#" 或 "101"）或陣列（[1,0,1] / ["#",".","#"]）；
  //     回傳連續塗黑段長度，整列空白回傳 [0]。
  //   computeClues(grid) -> { rows: [[...], ...], cols: [[...], ...] }
  //     grid 可為字串陣列地圖，或二維陣列（格值 1 / "#" / true 視為塗黑）。
  //   isSolved(grid, answer) -> bool
  //     grid 可為二維陣列（0 空白 / 1 塗黑 / 2 打叉，打叉視為未塗黑）、
  //     一維扁平陣列（長度為尺寸平方）或字串陣列地圖；
  //     answer 為字串陣列地圖或二維陣列。塗黑集合與圖案完全相同才回傳 true。

  var PUZZLES = {
    5: [
      // 愛心
      [".#.#.", "#####", "#####", ".###.", "..#.."],
      // 房子
      ["..#..", ".###.", "#####", "##.##", "#####"],
      // 貓臉
      ["#...#", "#####", "#.#.#", "#####", ".###."],
      // 蘑菇
      [".###.", "#####", "##.##", "..#..", "..#.."],
      // 皇冠
      ["#.#.#", "#####", "#####", ".###.", ".###."],
      // 箭頭
      ["..#..", ".###.", "#####", "..#..", "..#.."]
    ],
    10: [
      // 愛心
      [".##....##.", "####..####", "##########", "##########", "##########",
       ".########.", ".########.", "..######..", "...####...", "....##...."],
      // 貓臉
      ["#........#", "##......##", "###....###", "##########", "##.####.##",
       "##########", "###.##.###", "##########", ".########.", "..######.."],
      // 房子
      ["....##....", "...####...", "..######..", ".########.", "##########",
       "##......##", "##.####.##", "##.#..#.##", "##.#..#.##", "##########"],
      // 松樹
      ["....##....", "...####...", "..######..", ".########.", "##########",
       "...####...", "..######..", "....##....", "....##....", "..######.."],
      // 火箭
      ["....##....", "...####...", "...####...", "..######..", "..#.##.#..",
       "..######..", ".########.", "##.####.##", "#...##...#", "....##...."],
      // 蘑菇
      ["...####...", ".########.", "##########", "##.####.##", "##########",
       "...####...", "...####...", "...####...", "..######..", "..######.."]
    ]
  };

  function isFilledCell(v) {
    return v === 1 || v === "#" || v === true || v === "1";
  }

  // 把 line（字串或陣列）正規化為 boolean 陣列
  function lineToBools(line) {
    if (typeof line === "string") return line.split("").map(isFilledCell);
    if (Array.isArray(line)) return line.map(isFilledCell);
    return [];
  }

  function cluesFor(line) {
    var bools = lineToBools(line);
    var clues = [];
    var run = 0;
    bools.forEach(function (filled) {
      if (filled) {
        run += 1;
      } else if (run > 0) {
        clues.push(run);
        run = 0;
      }
    });
    if (run > 0) clues.push(run);
    return clues.length ? clues : [0];
  }

  // 把 grid（字串陣列 / 二維陣列 / 一維扁平陣列）正規化為 boolean 二維陣列；
  // sizeHint 用於扁平陣列推尺寸，未給則以平方根推。
  function gridToBools(grid, sizeHint) {
    if (!Array.isArray(grid) || !grid.length) return [];
    if (typeof grid[0] === "string") return grid.map(lineToBools);
    if (Array.isArray(grid[0])) return grid.map(lineToBools);
    var size = sizeHint || Math.round(Math.sqrt(grid.length));
    if (!size || size * size !== grid.length) return [];
    var rows = [];
    for (var r = 0; r < size; r++) {
      rows.push(grid.slice(r * size, (r + 1) * size).map(isFilledCell));
    }
    return rows;
  }

  function computeClues(grid) {
    var bools = gridToBools(grid);
    var rows = bools.map(cluesFor);
    var cols = [];
    var width = bools.length && bools[0] ? bools[0].length : 0;
    for (var c = 0; c < width; c++) {
      cols.push(cluesFor(bools.map(function (row) { return row[c]; })));
    }
    return { rows: rows, cols: cols };
  }

  function isSolved(grid, answer) {
    var ans = gridToBools(answer);
    if (!ans.length) return false;
    var got = gridToBools(grid, ans.length);
    if (got.length !== ans.length) return false;
    for (var r = 0; r < ans.length; r++) {
      if (!got[r] || got[r].length !== ans[r].length) return false;
      for (var c = 0; c < ans[r].length; c++) {
        if (got[r][c] !== ans[r][c]) return false;
      }
    }
    return true;
  }

  var CSS = [
    ".ng-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;box-sizing:border-box;height:100%;width:100%}",
    ".ng-wrap .toolbar,.ng-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box;margin:0}",
    ".ng-wrap .toolbar{justify-content:space-between}",
    ".ng-wrap .msg{min-height:22px;margin:0;text-align:center}",
    ".ng-board{display:grid;gap:1px;width:min(92vw,420px);aspect-ratio:1/1;box-sizing:border-box;",
    "background:var(--line,#ddd);border:2px solid var(--muted,#888);border-radius:var(--radius-card,12px);",
    "overflow:hidden;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}",
    ".ng-corner{background:var(--panel,#fff)}",
    ".ng-clue{background:var(--panel,#fff);color:var(--text,#222);font-weight:700;",
    "display:flex;align-items:center;justify-content:center;box-sizing:border-box;line-height:1.15}",
    ".ng-clue-row{flex-direction:row;justify-content:flex-end;gap:3px;padding-right:5px}",
    ".ng-clue-col{flex-direction:column;justify-content:flex-end;gap:1px;padding-bottom:4px}",
    ".ng-clue.done{color:var(--muted,#aaa);opacity:.55}",
    ".ng-board.size5 .ng-clue{font-size:15px}",
    ".ng-board.size10 .ng-clue{font-size:12px}",
    ".ng-board.size10 .ng-clue-row{gap:2px;padding-right:4px}",
    ".ng-cell{border:none;margin:0;padding:0;cursor:pointer;background:var(--panel,#fff);",
    "color:var(--muted,#888);display:flex;align-items:center;justify-content:center;",
    "font-weight:700;line-height:1;-webkit-tap-highlight-color:transparent}",
    ".ng-board.size5 .ng-cell{font-size:22px}",
    ".ng-board.size10 .ng-cell{font-size:15px}",
    ".ng-cell.filled{background:var(--text,#333);color:var(--text,#333)}",
    ".ng-cell.wrong{background:var(--danger,#e03e3e);color:var(--danger,#e03e3e)}",
    ".ng-cell.br{box-shadow:inset -2px 0 0 var(--muted,#888)}",
    ".ng-cell.bb{box-shadow:inset 0 -2px 0 var(--muted,#888)}",
    ".ng-cell.br.bb{box-shadow:inset -2px 0 0 var(--muted,#888),inset 0 -2px 0 var(--muted,#888)}",
    ".ng-wrap .btn[aria-pressed=\"true\"]{background:var(--accent,#2383e2);",
    "border-color:var(--accent,#2383e2);color:var(--accent-text,#fff)}"
  ].join("\n");

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "ng-wrap");
    el.appendChild(wrap);

    // 工具列 1：尺寸切換 + 新題
    var toolbar = ctx.el("div", "toolbar");
    var sizeSeg = ctx.el("div", "seg");
    var btn5 = ctx.el("button", "", "5×5");
    btn5.type = "button";
    var btn10 = ctx.el("button", "", "10×10");
    btn10.type = "button";
    sizeSeg.appendChild(btn5);
    sizeSeg.appendChild(btn10);
    var newBtn = ctx.el("button", "btn btn-primary", "新題");
    newBtn.type = "button";
    toolbar.appendChild(sizeSeg);
    toolbar.appendChild(newBtn);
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
    var timeVal = makeStat("時間");
    var bestVal = makeStat("最佳");
    var errVal = makeStat("錯誤");
    wrap.appendChild(statRow);

    // 工具列 2：塗黑/打叉模式 + 錯誤提示開關（預設開）
    var toolbar2 = ctx.el("div", "toolbar");
    var modeSeg = ctx.el("div", "seg");
    var fillBtn = ctx.el("button", "", "⬛ 塗黑");
    fillBtn.type = "button";
    var crossBtn = ctx.el("button", "", "✕ 打叉");
    crossBtn.type = "button";
    modeSeg.appendChild(fillBtn);
    modeSeg.appendChild(crossBtn);
    var checkBtn = ctx.el("button", "btn btn-ghost", "錯誤提示");
    checkBtn.type = "button";
    toolbar2.appendChild(modeSeg);
    toolbar2.appendChild(checkBtn);
    wrap.appendChild(toolbar2);

    // 棋盤（含左/上提示區，總寬 width:min(92vw,420px)）
    var boardEl = ctx.el("div", "game-board ng-board");
    wrap.appendChild(boardEl);

    var msgEl = ctx.el("div", "msg", "");
    wrap.appendChild(msgEl);

    // 狀態
    var size = 5;                 // 5 或 10
    var puzzleIndex = 0;
    var answer = [];              // 字串陣列地圖
    var clues = { rows: [], cols: [] };
    var grid = [];                // 一維陣列：0 空白 / 1 塗黑 / 2 打叉
    var mode = "fill";            // "fill" | "cross"
    var checkOn = true;           // 錯誤提示預設開
    var elapsed = 0;
    var started = false;
    var finished = false;
    var timer = null;
    var cellEls = [];
    var rowClueEls = [];
    var colClueEls = [];
    var lastBySize = {};          // 各尺寸上一題 index，避免連續重複
    var dragValue = null;         // 拖曳塗抹時要套用的目標值（0/1/2），null = 未拖曳

    function fmt(sec) {
      return typeof ctx.fmtTime === "function" ? ctx.fmtTime(sec) : sec + " 秒";
    }
    function bestKey() { return "nonogram-" + size; }

    function save() {
      ctx.save("nonogram", {
        size: size,
        puzzleIndex: puzzleIndex,
        grid: grid,
        mode: mode,
        checkOn: checkOn,
        elapsed: elapsed,
        started: started,
        finished: finished,
        lastBySize: lastBySize
      });
    }

    function wrongCount() {
      var n = 0;
      for (var i = 0; i < grid.length; i++) {
        if (grid[i] === 1 && answer[Math.floor(i / size)][i % size] !== "#") n += 1;
      }
      return n;
    }

    function renderStats() {
      timeVal.textContent = fmt(elapsed);
      var best = ctx.getBest(bestKey());
      bestVal.textContent = best == null ? "—" : fmt(best);
      errVal.textContent = checkOn ? String(wrongCount()) : "—";
    }

    function renderControls() {
      btn5.classList.toggle("on", size === 5);
      btn10.classList.toggle("on", size === 10);
      fillBtn.classList.toggle("on", mode === "fill");
      crossBtn.classList.toggle("on", mode === "cross");
      checkBtn.setAttribute("aria-pressed", checkOn ? "true" : "false");
      checkBtn.textContent = "錯誤提示：" + (checkOn ? "開" : "關");
    }

    function paintCell(idx) {
      var cell = cellEls[idx];
      if (!cell) return;
      var v = grid[idx];
      var r = Math.floor(idx / size);
      var c = idx % size;
      var wrong = checkOn && v === 1 && answer[r][c] !== "#";
      cell.classList.toggle("filled", v === 1 && !wrong);
      cell.classList.toggle("wrong", wrong);
      cell.textContent = v === 2 ? "✕" : "";
      cell.setAttribute("aria-label",
        "第 " + (r + 1) + " 列第 " + (c + 1) + " 行" +
        (v === 1 ? "，已塗黑" : v === 2 ? "，已打叉" : "，空白"));
    }

    function sameClues(a, b) {
      if (a.length !== b.length) return false;
      for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
      return true;
    }

    // 該列/行目前塗黑段與提示完全相同時，提示變淡
    function renderClueStates() {
      var r, c, line;
      for (r = 0; r < size; r++) {
        line = [];
        for (c = 0; c < size; c++) line.push(grid[r * size + c] === 1 ? 1 : 0);
        if (rowClueEls[r]) {
          rowClueEls[r].classList.toggle("done", sameClues(cluesFor(line), clues.rows[r]));
        }
      }
      for (c = 0; c < size; c++) {
        line = [];
        for (r = 0; r < size; r++) line.push(grid[r * size + c] === 1 ? 1 : 0);
        if (colClueEls[c]) {
          colClueEls[c].classList.toggle("done", sameClues(cluesFor(line), clues.cols[c]));
        }
      }
    }

    function renderBoard() {
      boardEl.innerHTML = "";
      boardEl.className = "game-board ng-board size" + size;
      // 提示區佔比：5×5 約 1.2 格寬、10×10 約 3 格寬，其餘每格 1fr，格子保持正方形
      var clueFr = size === 5 ? "1.2fr" : "3fr";
      boardEl.style.gridTemplateColumns = clueFr + " repeat(" + size + ",1fr)";
      boardEl.style.gridTemplateRows = clueFr + " repeat(" + size + ",1fr)";
      cellEls = [];
      rowClueEls = [];
      colClueEls = [];

      boardEl.appendChild(ctx.el("div", "ng-corner"));
      clues.cols.forEach(function (colClue) {
        var clueEl = ctx.el("div", "ng-clue ng-clue-col");
        colClue.forEach(function (n) {
          clueEl.appendChild(ctx.el("span", "", String(n)));
        });
        boardEl.appendChild(clueEl);
        colClueEls.push(clueEl);
      });

      for (var r = 0; r < size; r++) {
        var rowClueEl = ctx.el("div", "ng-clue ng-clue-row");
        clues.rows[r].forEach(function (n) {
          rowClueEl.appendChild(ctx.el("span", "", String(n)));
        });
        boardEl.appendChild(rowClueEl);
        rowClueEls.push(rowClueEl);

        for (var c = 0; c < size; c++) {
          var idx = r * size + c;
          var cls = "ng-cell";
          if (c % 5 === 4 && c !== size - 1) cls += " br";
          if (r % 5 === 4 && r !== size - 1) cls += " bb";
          var cell = ctx.el("button", cls, "");
          cell.type = "button";
          cell.dataset.idx = String(idx);
          // 鍵盤操作（Enter/Space 觸發 click 且 detail 為 0）；滑鼠/觸控走 pointer 事件
          cell.addEventListener("click", (function (i) {
            return function (e) {
              if (e.detail === 0) applyAt(i, targetFor(i));
            };
          })(idx));
          boardEl.appendChild(cell);
          cellEls.push(cell);
        }
      }
      grid.forEach(function (_, idx) { paintCell(idx); });
      renderClueStates();
    }

    function setMsg(text, kind) {
      msgEl.textContent = text;
      msgEl.className = "msg" + (kind ? " " + kind : "");
    }

    function startTimer() {
      if (timer || finished) return;
      timer = setInterval(function () {
        elapsed += 1;
        timeVal.textContent = fmt(elapsed);
        if (elapsed % 5 === 0) save();
      }, 1000);
    }

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function pickPuzzle(newSize) {
      var pool = PUZZLES[newSize];
      var last = lastBySize[newSize];
      var idx = Math.floor(Math.random() * pool.length);
      if (pool.length > 1 && idx === last) idx = (idx + 1) % pool.length;
      return idx;
    }

    function setupPuzzle(newSize, idx) {
      stopTimer();
      size = newSize;
      puzzleIndex = idx;
      lastBySize[size] = idx;
      answer = PUZZLES[size][idx];
      clues = computeClues(answer);
      grid = new Array(size * size).fill(0);
      elapsed = 0;
      started = false;
      finished = false;
      dragValue = null;
      setMsg("依左/上數字提示塗黑格子，完成圖案！");
      renderControls();
      renderBoard();
      renderStats();
      save();
    }

    function newPuzzle(newSize) {
      setupPuzzle(newSize, pickPuzzle(newSize));
    }

    // 依目前模式與格子狀態，決定點下去的目標值（再點一次取消）
    function targetFor(idx) {
      if (mode === "fill") return grid[idx] === 1 ? 0 : 1;
      return grid[idx] === 2 ? 0 : 2;
    }

    function applyAt(idx, value) {
      if (finished || idx == null || idx < 0 || idx >= grid.length) return;
      if (grid[idx] === value) return;
      if (!started) { started = true; startTimer(); }
      grid[idx] = value;
      paintCell(idx);
      renderClueStates();
      renderStats();
      ctx.vibrate(10);
      if (isSolved(grid, answer)) {
        onWin();
        return;
      }
      save();
    }

    function onWin() {
      finished = true;
      stopTimer();
      // 完成時把其餘空白自動打叉，呈現完整圖案
      grid = grid.map(function (v) { return v === 1 ? 1 : 2; });
      grid.forEach(function (_, idx) { paintCell(idx); });
      renderClueStates();
      ctx.best(bestKey(), elapsed, true);
      ctx.vibrate(120);
      setMsg("🎉 完成！時間 " + fmt(elapsed) + "，按「新題」再來一題", "win");
      renderStats();
      save();
    }

    // 拖曳塗抹：pointerdown 決定目標值，拖過的格子套用同一值
    function cellIndexFromEvent(e) {
      var node = document.elementFromPoint(e.clientX, e.clientY);
      if (node && node.classList && node.classList.contains("ng-cell")) {
        return Number(node.dataset.idx);
      }
      return null;
    }

    function onPointerDown(e) {
      if (finished) return;
      var idx = cellIndexFromEvent(e);
      if (idx == null || isNaN(idx)) return;
      e.preventDefault();
      dragValue = targetFor(idx);
      try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      applyAt(idx, dragValue);
    }

    function onPointerMove(e) {
      if (dragValue == null || finished) return;
      var idx = cellIndexFromEvent(e);
      if (idx == null || isNaN(idx)) return;
      applyAt(idx, dragValue);
    }

    function endDrag() { dragValue = null; }

    boardEl.addEventListener("pointerdown", onPointerDown);
    boardEl.addEventListener("pointermove", onPointerMove);
    boardEl.addEventListener("pointerup", endDrag);
    boardEl.addEventListener("pointercancel", endDrag);

    btn5.addEventListener("click", function () { if (size !== 5) newPuzzle(5); });
    btn10.addEventListener("click", function () { if (size !== 10) newPuzzle(10); });
    newBtn.addEventListener("click", function () { newPuzzle(size); });
    fillBtn.addEventListener("click", function () {
      mode = "fill";
      renderControls();
      save();
    });
    crossBtn.addEventListener("click", function () {
      mode = "cross";
      renderControls();
      save();
    });
    checkBtn.addEventListener("click", function () {
      checkOn = !checkOn;
      renderControls();
      grid.forEach(function (_, idx) { paintCell(idx); });
      renderStats();
      save();
    });

    // 還原進行中盤面，否則開新題
    var saved = null;
    try { saved = ctx.load("nonogram", null); } catch (e) { saved = null; }
    var restored = false;
    if (saved && (saved.size === 5 || saved.size === 10) &&
        PUZZLES[saved.size][saved.puzzleIndex] &&
        Array.isArray(saved.grid) &&
        saved.grid.length === saved.size * saved.size &&
        saved.grid.every(function (v) { return v === 0 || v === 1 || v === 2; })) {
      size = saved.size;
      puzzleIndex = saved.puzzleIndex;
      answer = PUZZLES[size][puzzleIndex];
      clues = computeClues(answer);
      grid = saved.grid.slice();
      mode = saved.mode === "cross" ? "cross" : "fill";
      checkOn = saved.checkOn !== false;
      elapsed = saved.elapsed || 0;
      started = !!saved.started;
      finished = !!saved.finished;
      lastBySize = (saved.lastBySize && typeof saved.lastBySize === "object")
        ? saved.lastBySize : {};
      lastBySize[size] = puzzleIndex;
      if (finished) {
        setMsg("🎉 完成！時間 " + fmt(elapsed) + "，按「新題」再來一題", "win");
      } else {
        setMsg("已還原上次進度，繼續完成圖案！");
      }
      renderControls();
      renderBoard();
      renderStats();
      if (started && !finished) startTimer();
      restored = true;
    }
    if (!restored) newPuzzle(5);

    return function cleanup() {
      stopTimer();
      endDrag();
      save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("nonogram", {
      title: "數織",
      icon: "🧩",
      desc: "依數字提示塗黑格子，完成圖案",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      PUZZLES: PUZZLES,
      cluesFor: cluesFor,
      computeClues: computeClues,
      isSolved: isSolved
    };
  }
})();
