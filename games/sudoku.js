"use strict";
/* 數獨 Sudoku — 純邏輯 + UI 模組 */

var SUDOKU_HOLES = { easy: 36, medium: 46, hard: 54 };

function sudokuNormalizeDifficulty(difficulty) {
  if (difficulty === "easy" || difficulty === "簡單" || difficulty === "simple") return "easy";
  if (difficulty === "hard" || difficulty === "困難" || difficulty === "difficult") return "hard";
  return "medium"; // medium / 普通 / 其他一律普通
}

function sudokuShuffle(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

/* 檢查在 idx 放 num 是否合法（不與同列/行/宮衝突，忽略 idx 本身） */
function isValidPlacement(grid, idx, num) {
  if (!grid || grid.length !== 81) return false;
  if (idx < 0 || idx > 80 || num < 1 || num > 9) return false;
  var r = Math.floor(idx / 9), c = idx % 9;
  var i, rr, cc;
  for (i = 0; i < 9; i++) {
    if (i !== c && grid[r * 9 + i] === num) return false;
    if (i !== r && grid[i * 9 + c] === num) return false;
  }
  var br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
  for (rr = br; rr < br + 3; rr++) {
    for (cc = bc; cc < bc + 3; cc++) {
      var k = rr * 9 + cc;
      if (k !== idx && grid[k] === num) return false;
    }
  }
  return true;
}

/* 計算解的數量，上限 limit（預設 2）。用 bitmask + MRV 加速。 */
function countSolutions(grid, limit) {
  if (!grid || grid.length !== 81) return 0;
  if (limit == null) limit = 2;
  var board = grid.slice();
  var rowMask = [0,0,0,0,0,0,0,0,0];
  var colMask = [0,0,0,0,0,0,0,0,0];
  var boxMask = [0,0,0,0,0,0,0,0,0];
  var empties = [];
  var i, r, c, b, v, bit;
  for (i = 0; i < 81; i++) {
    v = board[i];
    r = Math.floor(i / 9); c = i % 9; b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
    if (v === 0) { empties.push(i); continue; }
    if (v < 1 || v > 9) return 0;
    bit = 1 << v;
    if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) return 0;
    rowMask[r] |= bit; colMask[c] |= bit; boxMask[b] |= bit;
  }
  var count = 0;
  function solve() {
    if (count >= limit) return;
    // MRV：找候選最少的空格
    var bestIdx = -1, bestMask = 0, bestN = 10;
    for (var e = 0; e < empties.length; e++) {
      var idx = empties[e];
      if (board[idx] !== 0) continue;
      var rr = Math.floor(idx / 9), cc = idx % 9;
      var bb = Math.floor(rr / 3) * 3 + Math.floor(cc / 3);
      var avail = ~(rowMask[rr] | colMask[cc] | boxMask[bb]) & 0x3FE; // bits 1..9
      var n = 0, m = avail;
      while (m) { m &= m - 1; n++; }
      if (n === 0) return; // 死路
      if (n < bestN) { bestN = n; bestIdx = idx; bestMask = avail; if (n === 1) break; }
    }
    if (bestIdx === -1) { count++; return; } // 全部填完
    var r2 = Math.floor(bestIdx / 9), c2 = bestIdx % 9;
    var b2 = Math.floor(r2 / 3) * 3 + Math.floor(c2 / 3);
    for (var num = 1; num <= 9; num++) {
      var bit2 = 1 << num;
      if (!(bestMask & bit2)) continue;
      board[bestIdx] = num;
      rowMask[r2] |= bit2; colMask[c2] |= bit2; boxMask[b2] |= bit2;
      solve();
      board[bestIdx] = 0;
      rowMask[r2] &= ~bit2; colMask[c2] &= ~bit2; boxMask[b2] &= ~bit2;
      if (count >= limit) return;
    }
  }
  solve();
  return count;
}

/* 產生完整解（隨機回溯） */
function sudokuGenerateSolution() {
  var board = new Array(81).fill(0);
  function fill(pos) {
    if (pos === 81) return true;
    if (board[pos] !== 0) return fill(pos + 1);
    var nums = sudokuShuffle([1,2,3,4,5,6,7,8,9]);
    for (var i = 0; i < 9; i++) {
      if (isValidPlacement(board, pos, nums[i])) {
        board[pos] = nums[i];
        if (fill(pos + 1)) return true;
        board[pos] = 0;
      }
    }
    return false;
  }
  fill(0);
  return board;
}

/* 產生題目：完整解 + 挖洞（每挖一格檢查唯一解） */
function generateSudoku(difficulty) {
  var diff = sudokuNormalizeDifficulty(difficulty);
  var targetHoles = SUDOKU_HOLES[diff];
  var solution = sudokuGenerateSolution();
  var puzzle = solution.slice();
  var order = sudokuShuffle(Array.from({ length: 81 }, function (_, i) { return i; }));
  var holes = 0;
  for (var k = 0; k < order.length && holes < targetHoles; k++) {
    var idx = order[k];
    var backup = puzzle[idx];
    puzzle[idx] = 0;
    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[idx] = backup; // 挖掉會變多解，還原
    } else {
      holes++;
    }
  }
  return { puzzle: puzzle, solution: solution };
}

/* ---------------- UI ---------------- */

function sudokuFormatTime(sec) {
  var m = Math.floor(sec / 60), s = sec % 60;
  return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}

var SUDOKU_CSS = [
  ".sudoku-wrap{display:flex;flex-direction:column;align-items:center;gap:10px;width:min(94vw,440px);margin:0 auto;box-sizing:border-box}",
  ".sudoku-wrap .toolbar{flex-wrap:wrap;justify-content:center}",
  ".sudoku-board{display:grid;grid-template-columns:repeat(9,1fr);width:min(92vw,420px);aspect-ratio:1/1;border:2px solid currentColor;border-radius:8px;overflow:hidden;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation}",
  ".sudoku-cell{position:relative;display:flex;align-items:center;justify-content:center;font-size:clamp(18px,5.6vw,26px);line-height:1;cursor:pointer;border-right:1px solid rgba(127,127,127,.35);border-bottom:1px solid rgba(127,127,127,.35);box-sizing:border-box;background:transparent}",
  ".sudoku-cell.br{border-right:2px solid currentColor}",
  ".sudoku-cell.bb{border-bottom:2px solid currentColor}",
  ".sudoku-cell.last-col{border-right:none}",
  ".sudoku-cell.last-row{border-bottom:none}",
  ".sudoku-cell.given{font-weight:700;background:rgba(127,127,127,.14)}",
  ".sudoku-cell.peer{background:rgba(127,127,127,.10)}",
  ".sudoku-cell.same{background:rgba(80,140,255,.28)}",
  ".sudoku-cell.selected{background:rgba(80,140,255,.45);box-shadow:inset 0 0 0 2px rgba(80,140,255,.9)}",
  ".sudoku-cell.error{color:#e03131;background:rgba(224,49,49,.16)}",
  ".sudoku-notes{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);width:92%;height:92%;font-size:clamp(9px,2.6vw,12px);opacity:.75;text-align:center}",
  ".sudoku-notes span{display:flex;align-items:center;justify-content:center}",
  ".sudoku-pad{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;width:min(92vw,420px)}",
  ".sudoku-pad .btn{padding:12px 0;font-size:20px;min-height:48px}",
  ".sudoku-pad .btn.done{opacity:.35}",
  ".sudoku-wrap .msg{min-height:1.4em;text-align:center}"
].join("\n");

function sudokuMount(el, ctx) {
  var style = document.createElement("style");
  style.textContent = SUDOKU_CSS;
  el.appendChild(style);

  var wrap = ctx.el("div", "sudoku-wrap");
  el.appendChild(wrap);

  var state = null; // {difficulty,puzzle,solution,board,notes,seconds,hints,done}
  var selected = -1;
  var noteMode = false;
  var showErrors = false;
  var timer = null;

  // --- 工具列：難度 ---
  var toolbar = ctx.el("div", "toolbar");
  var seg = ctx.el("div", "seg");
  var diffBtns = {};
  [["easy", "簡單"], ["medium", "普通"], ["hard", "困難"]].forEach(function (pair) {
    var b = ctx.el("button", "", pair[1]);
    b.type = "button";
    b.addEventListener("click", function () {
      if (state && state.difficulty === pair[0] && !state.done) return;
      newGame(pair[0]);
    });
    diffBtns[pair[0]] = b;
    seg.appendChild(b);
  });
  toolbar.appendChild(seg);

  var noteBtn = ctx.el("button", "btn btn-ghost", "✏️ 筆記");
  noteBtn.type = "button";
  noteBtn.addEventListener("click", function () {
    noteMode = !noteMode;
    noteBtn.classList.toggle("btn-primary", noteMode);
    noteBtn.classList.toggle("btn-ghost", !noteMode);
    setMsg(noteMode ? "筆記模式：點數字寫入小字" : "");
  });
  var hintBtn = ctx.el("button", "btn btn-ghost", "💡 提示");
  hintBtn.type = "button";
  hintBtn.addEventListener("click", useHint);
  var checkBtn = ctx.el("button", "btn btn-ghost", "✓ 檢查");
  checkBtn.type = "button";
  checkBtn.addEventListener("click", checkErrors);
  var newBtn = ctx.el("button", "btn", "新局");
  newBtn.type = "button";
  newBtn.addEventListener("click", function () { newGame(state ? state.difficulty : "medium"); });
  toolbar.appendChild(noteBtn);
  toolbar.appendChild(hintBtn);
  toolbar.appendChild(checkBtn);
  toolbar.appendChild(newBtn);
  wrap.appendChild(toolbar);

  // --- 狀態列 ---
  var statRow = ctx.el("div", "stat-row");
  var timeStat = ctx.el("div", "stat");
  var timeVal = ctx.el("b", "", "00:00");
  timeStat.appendChild(ctx.el("span", "", "時間 "));
  timeStat.appendChild(timeVal);
  var bestStat = ctx.el("div", "stat");
  var bestVal = ctx.el("b", "", "—");
  bestStat.appendChild(ctx.el("span", "", "最佳 "));
  bestStat.appendChild(bestVal);
  var leftStat = ctx.el("div", "stat");
  var leftVal = ctx.el("b", "", "0");
  leftStat.appendChild(ctx.el("span", "", "剩餘 "));
  leftStat.appendChild(leftVal);
  statRow.appendChild(timeStat);
  statRow.appendChild(bestStat);
  statRow.appendChild(leftStat);
  wrap.appendChild(statRow);

  // --- 棋盤 ---
  var boardEl = ctx.el("div", "game-board sudoku-board");
  var cellEls = [];
  for (var i = 0; i < 81; i++) {
    (function (idx) {
      var r = Math.floor(idx / 9), c = idx % 9;
      var cls = "sudoku-cell";
      if (c === 2 || c === 5) cls += " br";
      if (r === 2 || r === 5) cls += " bb";
      if (c === 8) cls += " last-col";
      if (r === 8) cls += " last-row";
      var cell = ctx.el("div", cls);
      cell.addEventListener("click", function () {
        selected = idx;
        render();
      });
      cellEls.push(cell);
      boardEl.appendChild(cell);
    })(i);
  }
  wrap.appendChild(boardEl);

  var msgEl = ctx.el("div", "msg", "");
  wrap.appendChild(msgEl);

  // --- 數字鍵盤 ---
  var pad = ctx.el("div", "sudoku-pad");
  var padBtns = {};
  for (var n = 1; n <= 9; n++) {
    (function (num) {
      var b = ctx.el("button", "btn", String(num));
      b.type = "button";
      b.addEventListener("click", function () { inputNumber(num); });
      padBtns[num] = b;
      pad.appendChild(b);
    })(n);
  }
  var eraseBtn = ctx.el("button", "btn btn-ghost", "⌫");
  eraseBtn.type = "button";
  eraseBtn.addEventListener("click", eraseCell);
  pad.appendChild(eraseBtn);
  wrap.appendChild(pad);

  function setMsg(text) { msgEl.textContent = text || ""; }

  function save() {
    if (!state) return;
    ctx.save("sudoku", {
      difficulty: state.difficulty,
      puzzle: state.puzzle,
      solution: state.solution,
      board: state.board,
      notes: state.notes,
      seconds: state.seconds,
      hints: state.hints,
      done: state.done
    });
  }

  function isGiven(idx) { return state.puzzle[idx] !== 0; }

  function newGame(difficulty) {
    setMsg("出題中…");
    var gen = generateSudoku(difficulty);
    state = {
      difficulty: sudokuNormalizeDifficulty(difficulty),
      puzzle: gen.puzzle,
      solution: gen.solution,
      board: gen.puzzle.slice(),
      notes: Array.from({ length: 81 }, function () { return []; }),
      seconds: 0,
      hints: 0,
      done: false
    };
    selected = -1;
    showErrors = false;
    setMsg("");
    save();
    render();
  }

  function restore() {
    var saved = ctx.load("sudoku", null);
    if (saved && Array.isArray(saved.puzzle) && saved.puzzle.length === 81 &&
        Array.isArray(saved.solution) && saved.solution.length === 81 &&
        Array.isArray(saved.board) && saved.board.length === 81) {
      state = {
        difficulty: sudokuNormalizeDifficulty(saved.difficulty),
        puzzle: saved.puzzle,
        solution: saved.solution,
        board: saved.board,
        notes: (Array.isArray(saved.notes) && saved.notes.length === 81)
          ? saved.notes.map(function (a) { return Array.isArray(a) ? a.slice() : []; })
          : Array.from({ length: 81 }, function () { return []; }),
        seconds: saved.seconds | 0,
        hints: saved.hints | 0,
        done: !!saved.done
      };
      if (state.done) setMsg("🎉 已完成！按「新局」再來一局");
      render();
      return true;
    }
    return false;
  }

  function inputNumber(num) {
    if (!state || state.done || selected < 0) { if (selected < 0) setMsg("先點選一格"); return; }
    if (isGiven(selected)) return;
    showErrors = false;
    if (noteMode) {
      if (state.board[selected] !== 0) return;
      var notes = state.notes[selected];
      var pos = notes.indexOf(num);
      if (pos >= 0) notes.splice(pos, 1); else { notes.push(num); notes.sort(); }
    } else {
      state.board[selected] = (state.board[selected] === num) ? 0 : num;
      if (state.board[selected] !== 0) {
        state.notes[selected] = [];
        clearPeerNotes(selected, num);
      }
      ctx.vibrate(10);
    }
    save();
    render();
    checkComplete();
  }

  function clearPeerNotes(idx, num) {
    var r = Math.floor(idx / 9), c = idx % 9;
    for (var i = 0; i < 81; i++) {
      var rr = Math.floor(i / 9), cc = i % 9;
      var sameBox = Math.floor(rr / 3) === Math.floor(r / 3) && Math.floor(cc / 3) === Math.floor(c / 3);
      if (rr === r || cc === c || sameBox) {
        var pos = state.notes[i].indexOf(num);
        if (pos >= 0) state.notes[i].splice(pos, 1);
      }
    }
  }

  function eraseCell() {
    if (!state || state.done || selected < 0 || isGiven(selected)) return;
    state.board[selected] = 0;
    state.notes[selected] = [];
    showErrors = false;
    save();
    render();
  }

  function useHint() {
    if (!state || state.done) return;
    var target = -1;
    if (selected >= 0 && !isGiven(selected) && state.board[selected] !== state.solution[selected]) {
      target = selected;
    } else {
      var candidates = [];
      for (var i = 0; i < 81; i++) {
        if (state.board[i] !== state.solution[i]) candidates.push(i);
      }
      if (!candidates.length) return;
      target = candidates[Math.floor(Math.random() * candidates.length)];
    }
    state.board[target] = state.solution[target];
    state.notes[target] = [];
    clearPeerNotes(target, state.solution[target]);
    state.hints++;
    selected = target;
    showErrors = false;
    setMsg("💡 已提示一格（共 " + state.hints + " 次）");
    ctx.vibrate(20);
    save();
    render();
    checkComplete();
  }

  function checkErrors() {
    if (!state) return;
    var wrong = 0, filled = 0;
    for (var i = 0; i < 81; i++) {
      if (state.board[i] !== 0 && !isGiven(i)) {
        filled++;
        if (state.board[i] !== state.solution[i]) wrong++;
      }
    }
    showErrors = true;
    if (wrong === 0) setMsg(filled === 0 ? "還沒填任何數字" : "✅ 目前填的都正確！");
    else setMsg("❌ 有 " + wrong + " 格錯誤（已標紅）");
    if (wrong > 0) ctx.vibrate(60);
    render();
  }

  function checkComplete() {
    if (!state || state.done) return;
    for (var i = 0; i < 81; i++) {
      if (state.board[i] !== state.solution[i]) return;
    }
    state.done = true;
    var isRecord = ctx.best("sudoku-" + state.difficulty, state.seconds, true);
    setMsg("🎉 完成！用時 " + sudokuFormatTime(state.seconds) +
      (state.hints ? "（提示 " + state.hints + " 次）" : "") +
      (isRecord ? "，新紀錄！" : ""));
    ctx.vibrate(120);
    save();
    render();
  }

  function render() {
    if (!state) return;
    Object.keys(diffBtns).forEach(function (d) {
      diffBtns[d].classList.toggle("on", d === state.difficulty);
    });
    timeVal.textContent = sudokuFormatTime(state.seconds);
    var best = ctx.getBest("sudoku-" + state.difficulty);
    bestVal.textContent = (best == null) ? "—" : sudokuFormatTime(best);

    var remaining = 0;
    var counts = [0,0,0,0,0,0,0,0,0,0];
    var i;
    for (i = 0; i < 81; i++) {
      if (state.board[i] === 0) remaining++;
      else counts[state.board[i]]++;
    }
    leftVal.textContent = String(remaining);
    for (var n = 1; n <= 9; n++) {
      padBtns[n].classList.toggle("done", counts[n] >= 9);
    }

    var selVal = selected >= 0 ? state.board[selected] : 0;
    var sr = selected >= 0 ? Math.floor(selected / 9) : -1;
    var sc = selected >= 0 ? selected % 9 : -1;
    for (i = 0; i < 81; i++) {
      var cell = cellEls[i];
      var r = Math.floor(i / 9), c = i % 9;
      cell.classList.toggle("given", isGiven(i));
      cell.classList.toggle("selected", i === selected);
      var peer = selected >= 0 && i !== selected &&
        (r === sr || c === sc ||
         (Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(sc / 3)));
      cell.classList.toggle("peer", !!peer);
      cell.classList.toggle("same", selVal !== 0 && i !== selected && state.board[i] === selVal);
      cell.classList.toggle("error",
        showErrors && !isGiven(i) && state.board[i] !== 0 && state.board[i] !== state.solution[i]);

      // 內容：數字或筆記
      cell.textContent = "";
      if (state.board[i] !== 0) {
        cell.appendChild(ctx.el("span", "", String(state.board[i])));
      } else if (state.notes[i].length) {
        var notesEl = ctx.el("div", "sudoku-notes");
        for (var k = 1; k <= 9; k++) {
          notesEl.appendChild(ctx.el("span", "", state.notes[i].indexOf(k) >= 0 ? String(k) : ""));
        }
        cell.appendChild(notesEl);
      }
    }
  }

  // 鍵盤支援（桌面）
  function onKeyDown(e) {
    if (!state || state.done) return;
    if (e.key >= "1" && e.key <= "9") { inputNumber(Number(e.key)); }
    else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") { eraseCell(); }
    else if (e.key === "n" || e.key === "N") { noteBtn.click(); }
    else if (selected >= 0 && e.key.indexOf("Arrow") === 0) {
      e.preventDefault();
      var r = Math.floor(selected / 9), c = selected % 9;
      if (e.key === "ArrowUp") r = Math.max(0, r - 1);
      if (e.key === "ArrowDown") r = Math.min(8, r + 1);
      if (e.key === "ArrowLeft") c = Math.max(0, c - 1);
      if (e.key === "ArrowRight") c = Math.min(8, c + 1);
      selected = r * 9 + c;
      render();
    }
  }
  document.addEventListener("keydown", onKeyDown);

  timer = setInterval(function () {
    if (state && !state.done) {
      state.seconds++;
      timeVal.textContent = sudokuFormatTime(state.seconds);
      if (state.seconds % 5 === 0) save();
    }
  }, 1000);

  if (!restore()) newGame("medium");

  return function cleanup() {
    clearInterval(timer);
    document.removeEventListener("keydown", onKeyDown);
    save();
  };
}

if (typeof window !== "undefined" && window.SoloGames) {
  window.SoloGames.register("sudoku", {
    title: "數獨",
    icon: "🔢",
    desc: "經典 9x9 數獨，三種難度、筆記與提示",
    mount: sudokuMount
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    generateSudoku: generateSudoku,
    countSolutions: countSolutions,
    isValidPlacement: isValidPlacement
  };
}
