/* 踩地雷 Minesweeper
 * 難度：簡單 9x9/10 雷、普通 16x16/40 雷、困難 12 欄 x 20 列/60 雷
 * （經典困難 30x16 在手機上太寬，改為直式 12x20，寬度配合手機螢幕。）
 */
(function () {
  'use strict';

  var DIFFICULTIES = {
    easy:   { label: '簡單 9×9',   rows: 9,  cols: 9,  mines: 10 },
    normal: { label: '普通 16×16', rows: 16, cols: 16, mines: 40 },
    hard:   { label: '困難 12×20', rows: 20, cols: 12, mines: 60 }
  };
  var NUMBER_COLORS = ['', '#2563eb', '#16a34a', '#dc2626', '#7c3aed',
                       '#b45309', '#0891b2', '#111827', '#6b7280'];

  /* ---------- 純邏輯 ---------- */

  function neighborsOf(idx, rows, cols) {
    var r = Math.floor(idx / cols), c = idx % cols, out = [];
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        var nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
      }
    }
    return out;
  }

  // 布雷：safeIdx 與其鄰格保證無雷（首點安全）。回傳 { mines:Set, mineList:[], counts:[] }
  // counts[i] 為鄰近雷數；雷格本身為 -1。
  function createBoard(rows, cols, mines, safeIdx) {
    var total = rows * cols;
    var safe = {};
    if (typeof safeIdx === 'number' && safeIdx >= 0 && safeIdx < total) {
      safe[safeIdx] = true;
      neighborsOf(safeIdx, rows, cols).forEach(function (i) { safe[i] = true; });
    }
    var candidates = [];
    for (var i = 0; i < total; i++) if (!safe[i]) candidates.push(i);
    // 若雷數超過候選格（不應發生），退而只保護 safeIdx 本身
    if (mines > candidates.length && typeof safeIdx === 'number') {
      candidates = [];
      for (var j = 0; j < total; j++) if (j !== safeIdx) candidates.push(j);
    }
    // Fisher-Yates 洗牌後取前 mines 個
    for (var k = candidates.length - 1; k > 0; k--) {
      var s = Math.floor(Math.random() * (k + 1));
      var tmp = candidates[k]; candidates[k] = candidates[s]; candidates[s] = tmp;
    }
    var mineList = candidates.slice(0, Math.min(mines, candidates.length));
    var mineSet = new Set(mineList);
    var counts = new Array(total).fill(0);
    for (var idx = 0; idx < total; idx++) {
      if (mineSet.has(idx)) { counts[idx] = -1; continue; }
      var n = 0;
      var nb = neighborsOf(idx, rows, cols);
      for (var m = 0; m < nb.length; m++) if (mineSet.has(nb[m])) n++;
      counts[idx] = n;
    }
    return { mines: mineSet, mineList: mineList, counts: counts };
  }

  function toMineSet(mines) {
    if (mines instanceof Set) return mines;
    var set = new Set();
    if (Array.isArray(mines)) {
      // 支援兩種陣列：布林陣列（長度=格數）或雷索引陣列
      var isBool = mines.length > 0 && typeof mines[0] === 'boolean';
      mines.forEach(function (v, i) {
        if (isBool ? v : typeof v === 'number') set.add(isBool ? i : v);
      });
    }
    return set;
  }

  // flood fill 展開：點到空白格（counts=0）自動展開整片與其邊界數字格。
  // 回傳應展開的索引 Set。點到雷只回傳該格本身。
  function floodReveal(mines, counts, rows, cols, idx) {
    var mineSet = toMineSet(mines);
    var revealed = new Set();
    if (idx < 0 || idx >= rows * cols) return revealed;
    if (mineSet.has(idx)) { revealed.add(idx); return revealed; }
    var stack = [idx];
    while (stack.length) {
      var cur = stack.pop();
      if (revealed.has(cur) || mineSet.has(cur)) continue;
      revealed.add(cur);
      if (counts[cur] === 0) {
        var nb = neighborsOf(cur, rows, cols);
        for (var i = 0; i < nb.length; i++) {
          if (!revealed.has(nb[i])) stack.push(nb[i]);
        }
      }
    }
    return revealed;
  }

  // state 形狀：{ mines, counts, rows, cols }，回傳展開集合（floodReveal 的包裝）
  function revealCells(state, idx) {
    return floodReveal(state.mines, state.counts, state.rows, state.cols, idx);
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

    var destroyed = false;
    var flagMode = false;
    var state = null;      // 見 newGame / restore
    var refs = {};         // DOM refs
    var longPressTimer = null;
    var suppressClickIdx = -1;

    function newGame(diffKey) {
      var cfg = DIFFICULTIES[diffKey] || DIFFICULTIES.easy;
      state = {
        diff: DIFFICULTIES[diffKey] ? diffKey : 'easy',
        rows: cfg.rows, cols: cfg.cols, mineCount: cfg.mines,
        mineList: null, counts: null,           // 首點後才布雷
        revealed: new Array(cfg.rows * cfg.cols).fill(false),
        flagged: new Array(cfg.rows * cfg.cols).fill(false),
        status: 'ready',                        // ready | playing | won | lost
        elapsed: 0,                             // 已用秒數（結束/存檔時定格）
        startedAt: 0,                           // playing 時的起始 timestamp
        explodedIdx: -1
      };
    }

    function elapsedSec() {
      if (state.status === 'playing' && state.startedAt) {
        return Math.floor((Date.now() - state.startedAt) / 1000);
      }
      return state.elapsed || 0;
    }

    function save() {
      if (!ctx || !ctx.save) return;
      ctx.save('minesweeper', {
        diff: state.diff,
        mineList: state.mineList,
        counts: state.counts,
        revealed: state.revealed,
        flagged: state.flagged,
        status: state.status,
        elapsed: elapsedSec(),
        explodedIdx: state.explodedIdx
      });
    }

    function restore() {
      var saved = ctx && ctx.load ? ctx.load('minesweeper', null) : null;
      if (!saved || !DIFFICULTIES[saved.diff]) return false;
      var cfg = DIFFICULTIES[saved.diff];
      var total = cfg.rows * cfg.cols;
      if (!Array.isArray(saved.revealed) || saved.revealed.length !== total) return false;
      if (!Array.isArray(saved.flagged) || saved.flagged.length !== total) return false;
      state = {
        diff: saved.diff, rows: cfg.rows, cols: cfg.cols, mineCount: cfg.mines,
        mineList: Array.isArray(saved.mineList) ? saved.mineList : null,
        counts: Array.isArray(saved.counts) && saved.counts.length === total ? saved.counts : null,
        revealed: saved.revealed.slice(),
        flagged: saved.flagged.slice(),
        status: saved.status || 'ready',
        elapsed: saved.elapsed || 0,
        startedAt: 0,
        explodedIdx: typeof saved.explodedIdx === 'number' ? saved.explodedIdx : -1
      };
      if (state.status === 'playing') {
        // 離開期間不計時：以存檔秒數為基準重新起算
        state.startedAt = Date.now() - state.elapsed * 1000;
      }
      return true;
    }

    /* ----- 骨架 ----- */
    var seg = make('div', 'seg');
    var segBtns = {};
    Object.keys(DIFFICULTIES).forEach(function (key) {
      var b = make('button', '', DIFFICULTIES[key].label);
      b.type = 'button';
      b.addEventListener('click', function () {
        if (state.diff === key && state.status !== 'ready') return;
        newGame(key);
        save();
        renderAll();
      });
      segBtns[key] = b;
      seg.appendChild(b);
    });

    var statRow = make('div', 'stat-row');
    function makeStat(label) {
      var s = make('div', 'stat');
      s.appendChild(make('span', '', label + ' '));
      var val = make('b', '', '-');
      s.appendChild(val);
      statRow.appendChild(s);
      return val;
    }
    refs.mineStat = makeStat('💣 剩餘');
    refs.timeStat = makeStat('⏱ 時間');
    refs.bestStat = makeStat('🏆 最佳');

    var toolbar = make('div', 'toolbar');
    refs.flagBtn = make('button', 'btn btn-ghost', '🚩 插旗模式：關');
    refs.flagBtn.type = 'button';
    refs.flagBtn.addEventListener('click', function () {
      flagMode = !flagMode;
      renderToolbar();
    });
    var restartBtn = make('button', 'btn btn-primary', '🔄 新局');
    restartBtn.type = 'button';
    restartBtn.addEventListener('click', function () {
      newGame(state.diff);
      save();
      renderAll();
    });
    toolbar.appendChild(refs.flagBtn);
    toolbar.appendChild(restartBtn);

    refs.msg = make('div', 'msg', '');
    refs.board = make('div', 'game-board mines-board');
    refs.board.style.display = 'grid';
    refs.board.style.gap = '2px';
    refs.board.style.margin = '8px auto';
    refs.board.style.touchAction = 'manipulation';
    refs.board.style.userSelect = 'none';
    refs.board.style.webkitUserSelect = 'none';

    el.appendChild(seg);
    el.appendChild(statRow);
    el.appendChild(toolbar);
    el.appendChild(refs.msg);
    el.appendChild(refs.board);

    /* ----- 渲染 ----- */
    function renderToolbar() {
      refs.flagBtn.textContent = '🚩 插旗模式：' + (flagMode ? '開' : '關');
      refs.flagBtn.className = 'btn ' + (flagMode ? 'btn-primary' : 'btn-ghost');
      Object.keys(segBtns).forEach(function (key) {
        segBtns[key].className = key === state.diff ? 'on' : '';
      });
    }

    function renderStats() {
      var flagCount = state.flagged.filter(Boolean).length;
      refs.mineStat.textContent = String(state.mineCount - flagCount);
      refs.timeStat.textContent = elapsedSec() + ' 秒';
      var best = ctx && ctx.getBest ? ctx.getBest('minesweeper-best-' + state.diff) : null;
      refs.bestStat.textContent = (best == null ? '—' : best + ' 秒');
    }

    function renderMsg() {
      if (state.status === 'won') {
        refs.msg.textContent = '🎉 贏了！用時 ' + state.elapsed + ' 秒' +
          (state.isNewBest ? '，新紀錄！' : '');
      } else if (state.status === 'lost') {
        refs.msg.textContent = '💥 踩到雷了！按「新局」再來一次。';
      } else if (state.status === 'ready') {
        refs.msg.textContent = '點第一格開始（首點保證安全）。長按或開插旗模式可插旗。';
      } else {
        refs.msg.textContent = flagMode ? '插旗模式：點格子插／拔旗。' : '長按格子可插旗。';
      }
    }

    function renderBoard() {
      var cols = state.cols, rows = state.rows;
      // 寬度同時受螢幕寬與可用高度限制，確保一螢幕不捲動
      var maxW = Math.min(420, Math.floor(500 * cols / rows));
      refs.board.style.width = 'min(92vw,' + maxW + 'px,calc((100dvh - 340px) * ' + cols + ' / ' + rows + '))';
      refs.board.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
      var fontSize = cols <= 9 ? 20 : cols <= 12 ? 16 : 12;
      var mineSet = state.mineList ? new Set(state.mineList) : new Set();
      refs.board.textContent = '';
      for (var i = 0; i < rows * cols; i++) {
        (function (idx) {
          var cell = make('button', '', '');
          cell.type = 'button';
          cell.style.aspectRatio = '1';
          cell.style.padding = '0';
          cell.style.fontSize = fontSize + 'px';
          cell.style.lineHeight = '1';
          cell.style.border = '1px solid rgba(0,0,0,.18)';
          cell.style.borderRadius = '4px';
          cell.style.cursor = 'pointer';
          cell.style.fontWeight = '700';

          var isMine = mineSet.has(idx);
          if (state.revealed[idx]) {
            cell.style.background = idx === state.explodedIdx ? '#fca5a5' : '#e5e7eb';
            if (isMine) {
              cell.textContent = '💣';
            } else if (state.counts && state.counts[idx] > 0) {
              cell.textContent = String(state.counts[idx]);
              cell.style.color = NUMBER_COLORS[state.counts[idx]] || '#111827';
            }
          } else if (state.flagged[idx]) {
            cell.style.background = '#93c5fd';
            cell.textContent = '🚩';
            if (state.status === 'lost' && !isMine) cell.textContent = '❌';
          } else {
            cell.style.background = '#cbd5e1';
          }

          cell.addEventListener('click', function () {
            if (suppressClickIdx === idx) { suppressClickIdx = -1; return; }
            onCellTap(idx);
          });
          cell.addEventListener('contextmenu', function (ev) {
            ev.preventDefault();
            toggleFlag(idx);
          });
          cell.addEventListener('pointerdown', function () {
            clearTimeout(longPressTimer);
            longPressTimer = setTimeout(function () {
              suppressClickIdx = idx;
              toggleFlag(idx);
              vibrate(30);
            }, 450);
          });
          ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evName) {
            cell.addEventListener(evName, function () { clearTimeout(longPressTimer); });
          });
          refs.board.appendChild(cell);
        })(i);
      }
    }

    function renderAll() {
      renderToolbar();
      renderStats();
      renderMsg();
      renderBoard();
    }

    /* ----- 遊戲流程 ----- */
    function toggleFlag(idx) {
      if (state.status === 'won' || state.status === 'lost') return;
      if (state.revealed[idx]) return;
      state.flagged[idx] = !state.flagged[idx];
      save();
      renderStats();
      renderBoard();
    }

    function finish(won, explodedIdx) {
      state.elapsed = elapsedSec();
      state.status = won ? 'won' : 'lost';
      state.explodedIdx = explodedIdx;
      if (state.mineList) {
        var mineSet = new Set(state.mineList);
        if (won) {
          // 勝利時自動把所有雷插旗
          mineSet.forEach(function (i) { state.flagged[i] = true; });
        } else {
          mineSet.forEach(function (i) { if (!state.flagged[i]) state.revealed[i] = true; });
        }
      }
      if (won && ctx && ctx.best) {
        state.isNewBest = !!ctx.best('minesweeper-best-' + state.diff, state.elapsed, true);
      }
      vibrate(won ? 80 : 200);
      save();
      renderAll();
    }

    function revealOne(idx) {
      // 回傳是否踩雷
      var mineSet = new Set(state.mineList);
      if (mineSet.has(idx)) {
        state.revealed[idx] = true;
        finish(false, idx);
        return true;
      }
      var opened = floodReveal(mineSet, state.counts, state.rows, state.cols, idx);
      opened.forEach(function (i) {
        if (!state.flagged[i]) state.revealed[i] = true;
      });
      var revealedCount = state.revealed.filter(Boolean).length;
      if (revealedCount >= state.rows * state.cols - state.mineCount) {
        finish(true, -1);
      }
      return false;
    }

    function onCellTap(idx) {
      if (state.status === 'won' || state.status === 'lost') return;
      if (flagMode) { toggleFlag(idx); return; }
      if (state.flagged[idx]) return;

      if (state.status === 'ready') {
        // 首點才布雷，保證該格與鄰格無雷
        var built = createBoard(state.rows, state.cols, state.mineCount, idx);
        state.mineList = built.mineList;
        state.counts = built.counts;
        state.status = 'playing';
        state.startedAt = Date.now();
        state.elapsed = 0;
      }

      if (state.revealed[idx]) {
        // Chord：已展開數字格，鄰旗數等於數字時展開其餘鄰格
        var count = state.counts[idx];
        if (count > 0) {
          var nb = neighborsOf(idx, state.rows, state.cols);
          var flags = nb.filter(function (i) { return state.flagged[i]; }).length;
          if (flags === count) {
            for (var k = 0; k < nb.length; k++) {
              if (!state.revealed[nb[k]] && !state.flagged[nb[k]]) {
                if (revealOne(nb[k])) return; // 踩雷已 finish
                if (state.status === 'won') return;
              }
            }
            save();
            renderAll();
          }
        }
        return;
      }

      revealOne(idx);
      if (state.status === 'playing') {
        save();
        renderAll();
      }
    }

    /* ----- 計時器 ----- */
    var timer = setInterval(function () {
      if (destroyed) return;
      if (state.status === 'playing') refs.timeStat.textContent = elapsedSec() + ' 秒';
    }, 250);

    if (!restore()) newGame('easy');
    renderAll();

    return function cleanup() {
      destroyed = true;
      clearInterval(timer);
      clearTimeout(longPressTimer);
      if (state.status === 'playing') save(); // 離開前定格秒數
    };
  }

  if (typeof window !== 'undefined' && window.SoloGames) {
    window.SoloGames.register('minesweeper', {
      title: '踩地雷',
      icon: '💣',
      desc: '首點安全、長按插旗，三種難度挑戰最佳時間',
      mount: mount
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      createBoard: createBoard,
      floodReveal: floodReveal,
      revealCells: revealCells,
      neighborsOf: neighborsOf,
      DIFFICULTIES: DIFFICULTIES
    };
  }
})();
