/*
 * 推箱子 Sokoban（單機，10 關）
 *
 * 純邏輯介面（module.exports，Node 測試可用）：
 *   LEVELS：字串陣列，每關一字串（以 \n 分列）。地圖符號：
 *           # 牆、空白 地板、. 目標、$ 箱子、* 箱子在目標上、
 *           @ 玩家、+ 玩家站在目標上。
 *   parseLevel(str) -> {
 *     rows, cols,                 // 地圖列數/欄數（短列以空白補齊）
 *     walls: Set<index>,          // 牆的位置集合
 *     targets: [index, ...],      // 目標位置（由小到大）
 *     boxes: [index, ...],        // 箱子位置
 *     player: { r, c }            // 玩家座標（r 列、c 欄，皆由 0 起）
 *   }
 *   其中 index = r * cols + c。
 *   state 格式（parseLevel 回傳值即為 state）：
 *     { rows, cols, walls:Set<index>（或 index 陣列）, targets:[index],
 *       boxes:[index], player:{r,c}（或 index 數字） }
 *   tryMove(state, dir) -> 移動後的新 state（不修改傳入的 state），
 *                          無法移動（撞牆、箱子被牆/另一箱擋住）回傳 null。
 *                          dir："up"/"down"/"left"/"right"
 *                          （也接受 "u"/"d"/"l"/"r"、"ArrowUp" 等）。
 *                          回傳的 state 另含 pushed:boolean（這步是否推了箱子）。
 *   isWin(state, targets) -> 所有箱子是否都在目標上；
 *                            targets 可省略（用 state.targets），
 *                            可傳 index 陣列或 Set。
 */
(function () {
  "use strict";

  var LEVELS = [
    // 第 1 關：把箱子推右再推下
    [
      "######",
      "#    #",
      "# @$ #",
      "#   .#",
      "######"
    ].join("\n"),
    // 第 2 關：兩個箱子往右推
    [
      "#######",
      "#     #",
      "# @$ .#",
      "#     #",
      "#  $ .#",
      "#     #",
      "#######"
    ].join("\n"),
    // 第 3 關：兩個箱子往上推
    [
      "########",
      "# .  . #",
      "#      #",
      "# $  $ #",
      "#  @   #",
      "#      #",
      "########"
    ].join("\n"),
    // 第 4 關：繞過牆，先推下再推右
    [
      "#########",
      "#       #",
      "# @$  . #",
      "#   ### #",
      "# $     #",
      "#    .  #",
      "#       #",
      "#########"
    ].join("\n"),
    // 第 5 關：三個箱子往上推
    [
      "#########",
      "# . . . #",
      "#       #",
      "# $ $ $ #",
      "#   @   #",
      "#       #",
      "#########"
    ].join("\n"),
    // 第 6 關：繞過長牆，往右再往下
    [
      "##########",
      "#        #",
      "# @$     #",
      "#  ####  #",
      "#      . #",
      "#  $   . #",
      "#        #",
      "##########"
    ].join("\n"),
    // 第 7 關：三個箱子往上推（有牆擋路）
    [
      "##########",
      "# .  . . #",
      "#  ##    #",
      "# $  $ $ #",
      "#    @   #",
      "#        #",
      "##########"
    ].join("\n"),
    // 第 8 關：三個箱子往左推
    [
      "##########",
      "#        #",
      "#.  $    #",
      "#  ###   #",
      "#.  $  @ #",
      "#.  $    #",
      "#        #",
      "##########"
    ].join("\n"),
    // 第 9 關：四個箱子推到四個角落
    [
      "##########",
      "#.      .#",
      "#  $  $  #",
      "#    @   #",
      "#  $  $  #",
      "#.      .#",
      "##########"
    ].join("\n"),
    // 第 10 關：五個箱子，上下兩排目標
    [
      "##########",
      "# . .  . #",
      "#        #",
      "# $ $  $ #",
      "#    ##  #",
      "# $    $ #",
      "#    @   #",
      "# .    . #",
      "##########"
    ].join("\n")
  ];

  function parseLevel(str) {
    var lines = String(str == null ? "" : str).split("\n");
    // 去掉頭尾空列
    while (lines.length && lines[0].trim() === "") lines.shift();
    while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
    var rows = lines.length;
    var cols = 0;
    lines.forEach(function (line) { if (line.length > cols) cols = line.length; });

    var walls = new Set();
    var targets = [];
    var boxes = [];
    var player = { r: 0, c: 0 };

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var ch = c < lines[r].length ? lines[r][c] : " ";
        var i = r * cols + c;
        if (ch === "#") walls.add(i);
        else if (ch === ".") targets.push(i);
        else if (ch === "$") boxes.push(i);
        else if (ch === "*") { boxes.push(i); targets.push(i); }
        else if (ch === "@") player = { r: r, c: c };
        else if (ch === "+") { player = { r: r, c: c }; targets.push(i); }
        // 空格與其他字元視為地板
      }
    }
    targets.sort(function (a, b) { return a - b; });
    boxes.sort(function (a, b) { return a - b; });
    return {
      rows: rows,
      cols: cols,
      walls: walls,
      targets: targets,
      boxes: boxes,
      player: player
    };
  }

  var DIRS = {
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 }
  };

  function normalizeDir(dir) {
    if (dir && typeof dir === "object" &&
        typeof dir.dr === "number" && typeof dir.dc === "number") return dir;
    var key = String(dir == null ? "" : dir).toLowerCase();
    if (key === "up" || key === "u" || key === "arrowup" || key === "w") return DIRS.up;
    if (key === "down" || key === "d" || key === "arrowdown" || key === "s") return DIRS.down;
    if (key === "left" || key === "l" || key === "arrowleft" || key === "a") return DIRS.left;
    if (key === "right" || key === "r" || key === "arrowright") return DIRS.right;
    return null;
  }

  function wallSet(state) {
    if (state.walls && typeof state.walls.has === "function") return state.walls;
    return new Set(state.walls || []);
  }

  function playerRC(state) {
    var p = state.player;
    if (typeof p === "number") {
      return { r: Math.floor(p / state.cols), c: p % state.cols };
    }
    return { r: p.r, c: p.c };
  }

  // 嘗試移動：回傳新 state 或 null（不修改傳入的 state）
  function tryMove(state, dir) {
    var d = normalizeDir(dir);
    if (!d || !state) return null;
    var rows = state.rows;
    var cols = state.cols;
    var walls = wallSet(state);
    var p = playerRC(state);
    var nr = p.r + d.dr;
    var nc = p.c + d.dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return null;
    var next = nr * cols + nc;
    if (walls.has(next)) return null;

    var boxes = (state.boxes || []).slice();
    var boxAt = boxes.indexOf(next);
    var pushed = false;
    if (boxAt !== -1) {
      var br = nr + d.dr;
      var bc = nc + d.dc;
      if (br < 0 || br >= rows || bc < 0 || bc >= cols) return null;
      var beyond = br * cols + bc;
      if (walls.has(beyond) || boxes.indexOf(beyond) !== -1) return null;
      boxes[boxAt] = beyond;
      pushed = true;
    }

    return {
      rows: rows,
      cols: cols,
      walls: walls,
      targets: (state.targets || []).slice(),
      boxes: boxes,
      player: { r: nr, c: nc },
      pushed: pushed
    };
  }

  function isWin(state, targets) {
    var t = targets == null ? state.targets : targets;
    var targetSet = t && typeof t.has === "function" ? t : new Set(t || []);
    var boxes = state.boxes || [];
    if (boxes.length === 0 || boxes.length !== targetSet.size) return false;
    return boxes.every(function (b) { return targetSet.has(b); });
  }

  var CSS = [
    ".sk-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;box-sizing:border-box}",
    ".sk-wrap .toolbar,.sk-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box}",
    ".sk-wrap .toolbar{flex-wrap:nowrap;justify-content:center;gap:6px}",
    ".sk-wrap .btn{padding:8px 10px;font-size:13px;white-space:nowrap}",
    ".sk-wrap .stat-row{flex-wrap:nowrap}",
    ".sk-wrap .stat{min-width:0;padding:6px 4px}",
    ".sk-select{min-height:44px;border:1px solid var(--line,#ccc);border-radius:var(--radius-btn,10px);",
    "background:var(--panel,#fff);color:var(--text,#222);font-size:14px;font-weight:700;padding:6px 4px}",
    ".sk-board{display:grid;gap:2px;width:min(92vw,420px);box-sizing:border-box;",
    "container-type:inline-size;touch-action:none;-webkit-tap-highlight-color:transparent}",
    ".sk-cell{aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;",
    "border-radius:6px;font-size:clamp(16px,6vw,32px);font-size:calc(62cqw/var(--sk-cols,8));",
    "line-height:1;user-select:none;-webkit-user-select:none}",
    ".sk-cell.wall{background:var(--sk-wall,#9a7b5f)}",
    ".sk-cell.floor{background:var(--panel,#f0f0f4)}",
    ".sk-cell.floor.alt{background:var(--sk-alt,rgba(127,127,160,.16))}",
    ".sk-cell.target{background:var(--sk-target,rgba(242,183,5,.28))}",
    ".sk-cell.box{background:var(--sk-box,rgba(210,140,60,.30))}",
    ".sk-cell.box-done{background:var(--sk-done,rgba(46,184,92,.38));",
    "box-shadow:inset 0 0 0 2px var(--ok,#2eb85c)}",
    ".sk-pad{display:grid;grid-template-columns:repeat(3,54px);gap:4px;justify-content:center}",
    ".sk-pad button{min-height:42px;border:1px solid var(--line,#ccc);border-radius:var(--radius-btn,10px);",
    "background:var(--panel,#fff);color:var(--text,#222);font-size:18px;font-weight:700;cursor:pointer;",
    "touch-action:manipulation;-webkit-tap-highlight-color:transparent}",
    ".sk-pad button:active{transform:scale(.95)}",
    ".sk-pad .sk-up{grid-column:2}",
    ".sk-pad .sk-left{grid-column:1}",
    ".sk-pad .sk-down{grid-column:2}",
    ".sk-pad .sk-right{grid-column:3}",
    ".sk-wrap .msg{min-height:36px;text-align:center;display:flex;align-items:center;",
    "justify-content:center;gap:8px}",
    ".sk-wrap .msg .btn{padding:6px 12px;min-height:36px}"
  ].join("\n");

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "sk-wrap");
    el.appendChild(wrap);

    // 工具列：上一關 / 選關下拉（已過關標 ✓）/ 下一關 / 撤銷 / 重來
    var toolbar = ctx.el("div", "toolbar");
    var prevBtn = ctx.el("button", "btn btn-ghost", "◀");
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "上一關");
    var select = ctx.el("select", "sk-select");
    select.setAttribute("aria-label", "選擇關卡");
    var nextBtn = ctx.el("button", "btn btn-ghost", "▶");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "下一關");
    var undoBtn = ctx.el("button", "btn btn-ghost", "撤銷");
    undoBtn.type = "button";
    var restartBtn = ctx.el("button", "btn btn-ghost", "重來");
    restartBtn.type = "button";
    toolbar.appendChild(prevBtn);
    toolbar.appendChild(select);
    toolbar.appendChild(nextBtn);
    toolbar.appendChild(undoBtn);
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
    var stepsVal = makeStat("步數");
    var pushesVal = makeStat("推箱");
    var bestVal = makeStat("本關最佳");
    var progressVal = makeStat("已過關");
    wrap.appendChild(statRow);

    var boardEl = ctx.el("div", "game-board sk-board");
    wrap.appendChild(boardEl);

    // 訊息列：文字 + 過關後出現的「下一關」按鈕
    var msgEl = ctx.el("div", "msg");
    var msgText = ctx.el("span", "", "");
    var msgNextBtn = ctx.el("button", "btn btn-primary", "下一關 ▶");
    msgNextBtn.type = "button";
    msgNextBtn.style.display = "none";
    msgEl.appendChild(msgText);
    msgEl.appendChild(msgNextBtn);
    wrap.appendChild(msgEl);

    // 螢幕方向鈕（十字佈局）
    var pad = ctx.el("div", "sk-pad");
    function padBtn(cls, label, dir) {
      var b = ctx.el("button", cls, label);
      b.type = "button";
      b.setAttribute("aria-label", "往" + label);
      b.addEventListener("click", function () { move(dir); });
      pad.appendChild(b);
      return b;
    }
    padBtn("sk-up", "▲", "up");
    padBtn("sk-left", "◀", "left");
    padBtn("sk-down", "▼", "down");
    padBtn("sk-right", "▶", "right");
    wrap.appendChild(pad);

    // 狀態
    var level = 0;              // 0-based
    var state = parseLevel(LEVELS[0]);
    var steps = 0;
    var pushes = 0;
    var undoStack = [];
    var cleared = LEVELS.map(function () { return false; });
    var won = false;
    var cellEls = [];

    function bestKey() { return "sokoban-" + (level + 1); }

    function save() {
      ctx.save("sokoban", {
        level: level,
        boxes: state.boxes.slice(),
        player: { r: state.player.r, c: state.player.c },
        steps: steps,
        pushes: pushes,
        cleared: cleared.slice(),
        maxCleared: cleared.lastIndexOf(true)
      });
    }

    function renderSelect() {
      select.innerHTML = "";
      LEVELS.forEach(function (_, i) {
        var opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = "第 " + (i + 1) + " 關" + (cleared[i] ? " ✓" : "");
        select.appendChild(opt);
      });
      select.value = String(level);
      prevBtn.disabled = level <= 0;
      nextBtn.disabled = level >= LEVELS.length - 1;
    }

    function renderStats() {
      stepsVal.textContent = String(steps);
      pushesVal.textContent = String(pushes);
      var best = null;
      try { best = ctx.getBest(bestKey()); } catch (e) { best = null; }
      bestVal.textContent = best == null ? "—" : String(best);
      var done = cleared.filter(Boolean).length;
      progressVal.textContent = done + "/" + LEVELS.length;
      undoBtn.disabled = undoStack.length === 0;
    }

    function renderBoard() {
      boardEl.style.gridTemplateColumns = "repeat(" + state.cols + ",1fr)";
      boardEl.style.setProperty("--sk-cols", String(state.cols));
      if (cellEls.length !== state.rows * state.cols) {
        boardEl.innerHTML = "";
        cellEls = [];
        for (var i = 0; i < state.rows * state.cols; i++) {
          var cell = ctx.el("div", "sk-cell");
          boardEl.appendChild(cell);
          cellEls.push(cell);
        }
      }
      var targetSet = new Set(state.targets);
      var boxSet = new Set(state.boxes);
      var playerIdx = state.player.r * state.cols + state.player.c;
      for (var idx = 0; idx < cellEls.length; idx++) {
        var r = Math.floor(idx / state.cols);
        var c = idx % state.cols;
        var cellEl = cellEls[idx];
        var cls = "sk-cell ";
        var text = "";
        if (state.walls.has(idx)) {
          cls += "wall";
          text = "🧱";
        } else if (idx === playerIdx) {
          cls += targetSet.has(idx) ? "target" : "floor";
          text = "🚶";
        } else if (boxSet.has(idx)) {
          cls += targetSet.has(idx) ? "box-done" : "box";
          text = "📦";
        } else if (targetSet.has(idx)) {
          cls += "target";
          text = "🎯";
        } else {
          cls += "floor" + ((r + c) % 2 ? " alt" : "");
        }
        cellEl.className = cls;
        if (cellEl.textContent !== text) cellEl.textContent = text;
      }
    }

    function renderAll() {
      renderSelect();
      renderStats();
      renderBoard();
    }

    function setMsg(text, cls) {
      msgEl.className = "msg" + (cls ? " " + cls : "");
      msgText.textContent = text;
    }

    function loadLevel(n, restored) {
      level = Math.max(0, Math.min(LEVELS.length - 1, n));
      if (!restored) {
        state = parseLevel(LEVELS[level]);
        steps = 0;
        pushes = 0;
      }
      undoStack = [];
      won = isWin(state);
      msgNextBtn.style.display = "none";
      setMsg("第 " + (level + 1) + " 關：把所有 📦 推到 🎯 上");
      renderAll();
      save();
    }

    function onWin() {
      won = true;
      cleared[level] = true;
      ctx.best(bestKey(), steps, true);
      ctx.vibrate(120);
      if (level < LEVELS.length - 1) {
        setMsg("🎉 過關！共 " + steps + " 步", "win");
        msgNextBtn.style.display = "";
      } else {
        setMsg("🏆 全部 " + LEVELS.length + " 關都過了！共 " + steps + " 步", "win");
        msgNextBtn.style.display = "none";
      }
      renderAll();
      save();
    }

    function move(dir) {
      if (won) return;
      var next = tryMove(state, dir);
      if (!next) {
        ctx.vibrate(25);
        return;
      }
      undoStack.push({
        boxes: state.boxes.slice(),
        player: { r: state.player.r, c: state.player.c },
        steps: steps,
        pushes: pushes
      });
      if (undoStack.length > 500) undoStack.shift();
      state = next;
      steps += 1;
      if (next.pushed) pushes += 1;
      ctx.vibrate(next.pushed ? 20 : 8);
      renderBoard();
      renderStats();
      if (isWin(state)) { onWin(); return; }
      save();
    }

    function undo() {
      var prev = undoStack.pop();
      if (!prev) return;
      state = {
        rows: state.rows,
        cols: state.cols,
        walls: state.walls,
        targets: state.targets.slice(),
        boxes: prev.boxes,
        player: prev.player
      };
      steps = prev.steps;
      pushes = prev.pushes;
      won = false;
      msgNextBtn.style.display = "none";
      setMsg("已撤銷一步");
      renderBoard();
      renderStats();
      save();
    }

    prevBtn.addEventListener("click", function () {
      if (level > 0) loadLevel(level - 1);
    });
    nextBtn.addEventListener("click", function () {
      if (level < LEVELS.length - 1) loadLevel(level + 1);
    });
    msgNextBtn.addEventListener("click", function () {
      if (level < LEVELS.length - 1) loadLevel(level + 1);
    });
    undoBtn.addEventListener("click", undo);
    restartBtn.addEventListener("click", function () { loadLevel(level); });
    select.addEventListener("change", function () {
      var n = parseInt(select.value, 10);
      if (!isNaN(n) && n !== level) loadLevel(n);
      select.blur();
    });

    // 鍵盤：方向鍵 / WASD 移動，Z 撤銷、R 重來
    function onKeyDown(e) {
      var tag = e.target && e.target.tagName;
      if (tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") return;
      var key = e.key;
      var dir = null;
      if (key === "ArrowUp" || key === "w" || key === "W") dir = "up";
      else if (key === "ArrowDown" || key === "s" || key === "S") dir = "down";
      else if (key === "ArrowLeft" || key === "a" || key === "A") dir = "left";
      else if (key === "ArrowRight" || key === "d" || key === "D") dir = "right";
      else if (key === "z" || key === "Z" || key === "u" || key === "U") {
        e.preventDefault();
        undo();
        return;
      } else if (key === "r" || key === "R") {
        e.preventDefault();
        loadLevel(level);
        return;
      }
      if (dir) {
        e.preventDefault();
        move(dir);
      }
    }
    document.addEventListener("keydown", onKeyDown);

    // 滑動手勢（棋盤上）
    var touchStart = null;
    function onTouchStart(e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (t) touchStart = { x: t.clientX, y: t.clientY };
    }
    function onTouchEnd(e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (!t || !touchStart) { touchStart = null; return; }
      var dx = t.clientX - touchStart.x;
      var dy = t.clientY - touchStart.y;
      touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
      else move(dy > 0 ? "down" : "up");
    }
    boardEl.addEventListener("touchstart", onTouchStart, { passive: true });
    boardEl.addEventListener("touchend", onTouchEnd, { passive: true });

    // 還原進度（目前關卡盤面、步數、已過關），否則從第 1 關開始
    var saved = null;
    try { saved = ctx.load("sokoban", null); } catch (e) { saved = null; }
    var restored = false;
    if (saved && Array.isArray(saved.cleared)) {
      cleared = LEVELS.map(function (_, i) { return !!saved.cleared[i]; });
    }
    if (saved && typeof saved.level === "number" &&
        saved.level >= 0 && saved.level < LEVELS.length &&
        Array.isArray(saved.boxes) && saved.player &&
        typeof saved.player.r === "number" && typeof saved.player.c === "number") {
      var base = parseLevel(LEVELS[saved.level]);
      var boxesOk = saved.boxes.length === base.targets.length &&
        saved.boxes.every(function (b) {
          return typeof b === "number" && b >= 0 && b < base.rows * base.cols &&
            !base.walls.has(b);
        }) &&
        new Set(saved.boxes).size === saved.boxes.length;
      var playerIdx = saved.player.r * base.cols + saved.player.c;
      var playerOk = saved.player.r >= 0 && saved.player.r < base.rows &&
        saved.player.c >= 0 && saved.player.c < base.cols &&
        !base.walls.has(playerIdx) && saved.boxes.indexOf(playerIdx) === -1;
      if (boxesOk && playerOk) {
        level = saved.level;
        state = {
          rows: base.rows,
          cols: base.cols,
          walls: base.walls,
          targets: base.targets,
          boxes: saved.boxes.slice(),
          player: { r: saved.player.r, c: saved.player.c }
        };
        steps = saved.steps || 0;
        pushes = saved.pushes || 0;
        loadLevel(level, true);
        if (won) {
          // 存檔當下已過關：顯示過關狀態（不重複計最佳）
          cleared[level] = true;
          setMsg("🎉 第 " + (level + 1) + " 關已過關！共 " + steps + " 步", "win");
          if (level < LEVELS.length - 1) msgNextBtn.style.display = "";
          renderAll();
          save();
        } else if (steps > 0) {
          setMsg("已還原第 " + (level + 1) + " 關進度，繼續推箱子！");
        }
        restored = true;
      }
    }
    if (!restored) loadLevel(0);

    return function cleanup() {
      document.removeEventListener("keydown", onKeyDown);
      boardEl.removeEventListener("touchstart", onTouchStart);
      boardEl.removeEventListener("touchend", onTouchEnd);
      save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("sokoban", {
      title: "推箱子",
      icon: "📦",
      desc: "把箱子推到目標點，10 關挑戰",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      LEVELS: LEVELS,
      parseLevel: parseLevel,
      tryMove: tryMove,
      isWin: isWin
    };
  }
})();
