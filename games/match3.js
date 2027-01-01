/* 消消樂 Match-3：8x8、60 秒計時、連鎖加倍、無步自動重排 */
(function () {
  'use strict';

  var SIZE = 8;
  var TYPES = 6;
  var ICONS = ['🍎', '🍋', '🍇', '🍊', '🫐', '🍓'];
  var TIME_LIMIT = 60;

  /* ---------- 純邏輯 ---------- */
  // board 為一維陣列（row-major），cols 為欄數，列數 = board.length / cols。
  // 格值為 0..types-1，-1 表示消除後的空格。

  // 回傳所有三連以上（橫/直）的消除索引 Set
  function findMatches(board, cols) {
    var rows = Math.floor(board.length / cols);
    var matched = new Set();
    var r, c, i, v;
    // 橫向
    for (r = 0; r < rows; r++) {
      c = 0;
      while (c < cols) {
        v = board[r * cols + c];
        if (v == null || v < 0) { c++; continue; }
        var end = c + 1;
        while (end < cols && board[r * cols + end] === v) end++;
        if (end - c >= 3) {
          for (i = c; i < end; i++) matched.add(r * cols + i);
        }
        c = end;
      }
    }
    // 直向
    for (c = 0; c < cols; c++) {
      r = 0;
      while (r < rows) {
        v = board[r * cols + c];
        if (v == null || v < 0) { r++; continue; }
        var endR = r + 1;
        while (endR < rows && board[endR * cols + c] === v) endR++;
        if (endR - r >= 3) {
          for (i = r; i < endR; i++) matched.add(i * cols + c);
        }
        r = endR;
      }
    }
    return matched;
  }

  // 是否存在一步相鄰交換能形成消除
  function hasPossibleMove(board, cols) {
    var rows = Math.floor(board.length / cols);
    function trySwap(a, b) {
      if (board[a] === board[b]) return false;
      var tmp = board[a]; board[a] = board[b]; board[b] = tmp;
      var ok = findMatches(board, cols).size > 0;
      tmp = board[a]; board[a] = board[b]; board[b] = tmp;
      return ok;
    }
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var idx = r * cols + c;
        if (c + 1 < cols && trySwap(idx, idx + 1)) return true;
        if (r + 1 < rows && trySwap(idx, idx + cols)) return true;
      }
    }
    return false;
  }

  // 產生 cols x cols 盤面：保證無初始三連且有步可走
  function createBoard(cols, types) {
    cols = cols || SIZE;
    types = types || TYPES;
    var board;
    do {
      board = new Array(cols * cols);
      for (var r = 0; r < cols; r++) {
        for (var c = 0; c < cols; c++) {
          var banned = {};
          if (c >= 2 && board[r * cols + c - 1] === board[r * cols + c - 2]) {
            banned[board[r * cols + c - 1]] = true;
          }
          if (r >= 2 && board[(r - 1) * cols + c] === board[(r - 2) * cols + c]) {
            banned[board[(r - 1) * cols + c]] = true;
          }
          var choices = [];
          for (var t = 0; t < types; t++) if (!banned[t]) choices.push(t);
          board[r * cols + c] = choices[Math.floor(Math.random() * choices.length)];
        }
      }
    } while (!hasPossibleMove(board, cols));
    return board;
  }

  // 下落 + 補充：空格（-1）由上方格子落下，頂部隨機補新。原地修改並回傳 board。
  function applyGravity(board, cols, types) {
    types = types || TYPES;
    var rows = Math.floor(board.length / cols);
    for (var c = 0; c < cols; c++) {
      var write = rows - 1;
      for (var r = rows - 1; r >= 0; r--) {
        var v = board[r * cols + c];
        if (v != null && v >= 0) {
          board[write * cols + c] = v;
          if (write !== r) board[r * cols + c] = -1;
          write--;
        }
      }
      for (var top = write; top >= 0; top--) {
        board[top * cols + c] = Math.floor(Math.random() * types);
      }
    }
    return board;
  }

  // 重排現有格子（保留各種類數量），直到無現成三連且有步可走。
  // 多次嘗試失敗回傳 null，呼叫端可改用 createBoard。
  function shuffleBoard(board, cols) {
    for (var attempt = 0; attempt < 200; attempt++) {
      var copy = board.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      }
      if (findMatches(copy, cols).size === 0 && hasPossibleMove(copy, cols)) return copy;
    }
    return null;
  }

  function areAdjacent(a, b, cols) {
    var ra = Math.floor(a / cols), ca = a % cols;
    var rb = Math.floor(b / cols), cb = b % cols;
    return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
  }

  /* ---------- UI ---------- */

  function mount(el, ctx) {
    function make(tag, className, text) {
      if (ctx && typeof ctx.el === 'function') return ctx.el(tag, className, text);
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text != null) node.textContent = text;
      return node;
    }
    function vibrate(ms) { if (ctx && ctx.vibrate) ctx.vibrate(ms); }
    function delay(ms) {
      return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    var destroyed = false;
    var board = createBoard(SIZE, TYPES);
    var score = 0;
    var selected = -1;
    var busy = false;          // 消除動畫進行中，鎖輸入
    var started = false;       // 第一次成功消除才開始計時
    var over = false;
    var timeUpPending = false; // 時間到但連鎖未結算完
    var endAt = 0;
    var highlighted = new Set();
    var swipeStart = null;
    var suppressClick = false;

    /* ----- 骨架 ----- */
    var statRow = make('div', 'stat-row');
    function makeStat(label) {
      var s = make('div', 'stat');
      s.appendChild(make('span', '', label + ' '));
      var val = make('b', '', '-');
      s.appendChild(val);
      statRow.appendChild(s);
      return val;
    }
    var scoreStat = makeStat('⭐ 分數');
    var timeStat = makeStat('⏱ 剩餘');
    var bestStat = makeStat('🏆 最高');

    var toolbar = make('div', 'toolbar');
    var restartBtn = make('button', 'btn btn-primary', '🔄 重新開始');
    restartBtn.type = 'button';
    restartBtn.addEventListener('click', function () { reset(); });
    toolbar.appendChild(restartBtn);

    var msg = make('div', 'msg', '');
    var boardEl = make('div', 'game-board match3-board');
    boardEl.style.display = 'grid';
    boardEl.style.gridTemplateColumns = 'repeat(' + SIZE + ',1fr)';
    boardEl.style.gap = '3px';
    boardEl.style.width = 'min(92vw,420px)';
    boardEl.style.margin = '8px auto';
    boardEl.style.touchAction = 'none'; // 滑動交換不捲頁
    boardEl.style.userSelect = 'none';
    boardEl.style.webkitUserSelect = 'none';

    el.appendChild(statRow);
    el.appendChild(toolbar);
    el.appendChild(msg);
    el.appendChild(boardEl);

    /* ----- 渲染 ----- */
    function bestScore() {
      return ctx && ctx.getBest ? ctx.getBest('match3-best') : null;
    }
    function timeLeft() {
      if (!started) return TIME_LIMIT;
      if (over) return 0;
      return Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    }
    function renderStats() {
      scoreStat.textContent = String(score);
      timeStat.textContent = timeLeft() + ' 秒';
      var best = bestScore();
      bestStat.textContent = best == null ? '—' : String(best);
    }
    function renderBoard() {
      boardEl.textContent = '';
      for (var i = 0; i < board.length; i++) {
        (function (idx) {
          var v = board[idx];
          var cell = make('button', '', v >= 0 ? ICONS[v] : '');
          cell.type = 'button';
          cell.style.aspectRatio = '1';
          cell.style.padding = '0';
          cell.style.fontSize = 'clamp(20px,7vw,32px)';
          cell.style.lineHeight = '1';
          cell.style.borderRadius = '10px';
          cell.style.cursor = 'pointer';
          cell.style.transition = 'transform .15s, opacity .15s, background .15s';
          if (highlighted.has(idx)) {
            cell.style.background = '#fde68a';
            cell.style.transform = 'scale(1.15)';
            cell.style.border = '2px solid #f59e0b';
          } else if (idx === selected) {
            cell.style.background = '#bfdbfe';
            cell.style.transform = 'scale(1.08)';
            cell.style.border = '2px solid #2563eb';
          } else {
            cell.style.background = 'rgba(148,163,184,.18)';
            cell.style.border = '1px solid rgba(0,0,0,.12)';
          }
          if (v < 0) cell.style.opacity = '0';

          cell.addEventListener('click', function () {
            if (suppressClick) { suppressClick = false; return; }
            onCellTap(idx);
          });
          cell.addEventListener('pointerdown', function (ev) {
            swipeStart = { idx: idx, x: ev.clientX, y: ev.clientY };
          });
          cell.addEventListener('pointerup', function (ev) {
            if (!swipeStart || swipeStart.idx !== idx) return;
            var dx = ev.clientX - swipeStart.x;
            var dy = ev.clientY - swipeStart.y;
            swipeStart = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
            var target = -1;
            var r = Math.floor(idx / SIZE), c = idx % SIZE;
            if (Math.abs(dx) > Math.abs(dy)) {
              if (dx > 0 && c + 1 < SIZE) target = idx + 1;
              if (dx < 0 && c > 0) target = idx - 1;
            } else {
              if (dy > 0 && r + 1 < SIZE) target = idx + SIZE;
              if (dy < 0 && r > 0) target = idx - SIZE;
            }
            if (target >= 0) {
              suppressClick = true;
              selected = -1;
              trySwap(idx, target);
            }
          });
          boardEl.appendChild(cell);
        })(i);
      }
    }
    function renderAll() { renderStats(); renderBoard(); }

    /* ----- 流程 ----- */
    function reset() {
      board = createBoard(SIZE, TYPES);
      score = 0;
      selected = -1;
      busy = false;
      started = false;
      over = false;
      timeUpPending = false;
      highlighted = new Set();
      msg.textContent = '點選相鄰兩格交換（或滑動），三個相同就消除。第一次消除後開始 60 秒計時！';
      renderAll();
    }

    function startTimerIfNeeded() {
      if (started) return;
      started = true;
      endAt = Date.now() + TIME_LIMIT * 1000;
    }

    function finish() {
      over = true;
      selected = -1;
      var isNewBest = false;
      if (ctx && ctx.best) isNewBest = !!ctx.best('match3-best', score, false);
      if (ctx && ctx.save) ctx.save('match3', { best: Math.max(score, bestScore() || 0) });
      msg.textContent = '⏰ 時間到！本局 ' + score + ' 分' +
        (isNewBest ? '，新最高分！🎉' : '。按「重新開始」再來一局。');
      vibrate(120);
      renderAll();
    }

    function onCellTap(idx) {
      if (busy || over) return;
      if (selected === -1) {
        selected = idx;
        renderBoard();
      } else if (selected === idx) {
        selected = -1;
        renderBoard();
      } else if (areAdjacent(selected, idx, SIZE)) {
        var from = selected;
        selected = -1;
        trySwap(from, idx);
      } else {
        selected = idx;
        renderBoard();
      }
    }

    function swap(a, b) {
      var tmp = board[a]; board[a] = board[b]; board[b] = tmp;
    }

    async function trySwap(a, b) {
      if (busy || over || destroyed) return;
      busy = true;
      swap(a, b);
      renderBoard();
      await delay(160);
      if (destroyed) return;
      if (findMatches(board, SIZE).size === 0) {
        // 無消除，自動換回
        swap(a, b);
        vibrate(40);
        renderBoard();
        await delay(120);
        busy = false;
        return;
      }
      startTimerIfNeeded();
      await resolveBoard();
      busy = false;
      if (destroyed) return;
      if (timeUpPending || (started && Date.now() >= endAt)) finish();
    }

    async function resolveBoard() {
      var chain = 0;
      var matches = findMatches(board, SIZE);
      while (matches.size > 0 && !destroyed) {
        chain++;
        // 計分：每顆 10 分 × 連鎖倍率，四連以上額外加分
        var gained = matches.size * 10 * chain +
                     Math.max(0, matches.size - 3) * 20 * chain;
        score += gained;
        highlighted = matches;
        msg.textContent = chain > 1
          ? '🔥 ' + chain + ' 連鎖！+' + gained + ' 分'
          : '消除 ' + matches.size + ' 顆，+' + gained + ' 分';
        vibrate(chain > 1 ? 60 : 25);
        renderAll();
        await delay(240);
        if (destroyed) return;
        matches.forEach(function (i) { board[i] = -1; });
        highlighted = new Set();
        renderBoard();
        await delay(140);
        if (destroyed) return;
        applyGravity(board, SIZE, TYPES);
        renderAll();
        await delay(200);
        matches = findMatches(board, SIZE);
      }
      highlighted = new Set();
      if (!destroyed && !hasPossibleMove(board, SIZE)) {
        var shuffled = shuffleBoard(board, SIZE);
        board = shuffled || createBoard(SIZE, TYPES);
        msg.textContent = '😵 無步可走，已自動重排！';
        vibrate(60);
        renderAll();
      }
    }

    /* ----- 計時器 ----- */
    var timer = setInterval(function () {
      if (destroyed || !started || over) return;
      renderStats();
      if (Date.now() >= endAt) {
        if (busy) timeUpPending = true; // 等連鎖結算完再結束
        else finish();
      }
    }, 200);

    reset();

    return function cleanup() {
      destroyed = true;
      clearInterval(timer);
    };
  }

  if (typeof window !== 'undefined' && window.SoloGames) {
    window.SoloGames.register('match3', {
      title: '消消樂',
      icon: '🍓',
      desc: '60 秒三消挑戰，連鎖消除分數加倍',
      mount: mount
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      findMatches: findMatches,
      hasPossibleMove: hasPossibleMove,
      createBoard: createBoard,
      applyGravity: applyGravity,
      shuffleBoard: shuffleBoard,
      areAdjacent: areAdjacent,
      ICONS: ICONS
    };
  }
})();
