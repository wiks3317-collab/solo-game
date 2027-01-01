(function () {
  "use strict";

  var DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  function normalizeDir(dir, fallback) {
    if (!dir) return fallback;
    if (typeof dir === "string") return DIRS[dir] || fallback;
    if (typeof dir.x === "number" && typeof dir.y === "number") {
      if (dir.x === 0 && dir.y === 0) return fallback;
      // 只取主軸，避免斜走
      if (Math.abs(dir.x) >= Math.abs(dir.y)) return { x: dir.x > 0 ? 1 : -1, y: 0 };
      return { x: 0, y: dir.y > 0 ? 1 : -1 };
    }
    return fallback;
  }

  function randomFood(cols, rows, snake) {
    var occupied = {};
    snake.forEach(function (s) { occupied[s.x + "," + s.y] = true; });
    var free = [];
    for (var x = 0; x < cols; x++) {
      for (var y = 0; y < rows; y++) {
        if (!occupied[x + "," + y]) free.push({ x: x, y: y });
      }
    }
    if (!free.length) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  // food 可注入（測試用）；不給就隨機
  function createState(cols, rows, food) {
    cols = cols || 20;
    rows = rows || 20;
    var cx = Math.floor(cols / 2);
    var cy = Math.floor(rows / 2);
    var snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy }
    ];
    return {
      cols: cols,
      rows: rows,
      snake: snake,
      dir: { x: 1, y: 0 },
      food: food ? { x: food.x, y: food.y } : randomFood(cols, rows, snake),
      score: 0,
      dead: false,
      ate: false
    };
  }

  // 純函式：不修改傳入的 state，回傳新狀態（含 dead / ate）
  // nextFood 可注入：吃到食物後下一顆食物的位置（測試用）
  function step(state, dir, nextFood) {
    var next = {
      cols: state.cols,
      rows: state.rows,
      snake: state.snake.map(function (s) { return { x: s.x, y: s.y }; }),
      dir: { x: state.dir.x, y: state.dir.y },
      food: state.food ? { x: state.food.x, y: state.food.y } : null,
      score: state.score || 0,
      dead: !!state.dead,
      ate: false
    };
    if (next.dead) return next;

    var wanted = normalizeDir(dir, next.dir);
    // 不可直接反向（長度 > 1 時忽略）
    var reversing = next.snake.length > 1 &&
      wanted.x === -next.dir.x && wanted.y === -next.dir.y;
    if (!reversing) next.dir = wanted;

    var head = {
      x: next.snake[0].x + next.dir.x,
      y: next.snake[0].y + next.dir.y
    };

    // 撞牆
    if (head.x < 0 || head.y < 0 || head.x >= next.cols || head.y >= next.rows) {
      next.dead = true;
      return next;
    }

    var eating = next.food && head.x === next.food.x && head.y === next.food.y;
    // 撞自己：沒吃到時尾巴會移開，所以不算尾巴那格
    var bodyToCheck = eating ? next.snake : next.snake.slice(0, -1);
    for (var i = 0; i < bodyToCheck.length; i++) {
      if (bodyToCheck[i].x === head.x && bodyToCheck[i].y === head.y) {
        next.dead = true;
        return next;
      }
    }

    next.snake.unshift(head);
    if (eating) {
      next.ate = true;
      next.score += 10;
      var injected = nextFood || state.nextFood || null;
      next.food = injected
        ? { x: injected.x, y: injected.y }
        : randomFood(next.cols, next.rows, next.snake);
      if (!next.food) next.dead = true; // 盤面填滿，視為結束（通關）
    } else {
      next.snake.pop();
    }
    return next;
  }

  function mount(el, ctx) {
    var COLS = 20;
    var ROWS = 20;
    var state = createState(COLS, ROWS);
    var pendingDir = state.dir;
    var dirQueue = [];
    var running = false;
    var paused = false;
    var timer = null;
    var destroyed = false;

    var style = document.createElement("style");
    style.textContent = [
      ".snk-wrap{display:flex;flex-direction:column;gap:8px;align-items:center;max-width:420px;margin:0 auto;width:100%;box-sizing:border-box}",
      ".snk-canvas{border-radius:10px;background:#111827;touch-action:none;max-width:100%;display:block}",
      ".snk-pad{display:grid;grid-template-columns:repeat(3,56px);grid-template-rows:repeat(2,48px);gap:4px;justify-content:center}",
      ".snk-pad .btn{font-size:20px;padding:0}"
    ].join("\n");
    el.appendChild(style);

    var wrap = ctx.el("div", "snk-wrap");
    el.appendChild(wrap);

    var statRow = ctx.el("div", "stat-row");
    var scoreStat = ctx.el("div", "stat");
    var bestStat = ctx.el("div", "stat");
    statRow.appendChild(scoreStat);
    statRow.appendChild(bestStat);
    wrap.appendChild(statRow);

    var canvas = document.createElement("canvas");
    canvas.className = "snk-canvas";
    var size = Math.min(360, (el.clientWidth || 390) - 24);
    if (size < 240) size = 240;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + "px";
    canvas.style.height = size + "px";
    wrap.appendChild(canvas);
    var g = canvas.getContext("2d");
    g.scale(dpr, dpr);
    var cell = size / COLS;

    var msg = ctx.el("div", "msg", "滑動或方向鍵控制，按開始");
    wrap.appendChild(msg);

    var toolbar = ctx.el("div", "toolbar");
    var startBtn = ctx.el("button", "btn btn-primary", "開始");
    var pauseBtn = ctx.el("button", "btn", "暫停");
    toolbar.appendChild(startBtn);
    toolbar.appendChild(pauseBtn);
    wrap.appendChild(toolbar);

    // 螢幕方向鍵（輔助，滑動為主）
    var pad = ctx.el("div", "snk-pad");
    var padDefs = [
      { label: "", dir: null }, { label: "▲", dir: "up" }, { label: "", dir: null },
      { label: "◀", dir: "left" }, { label: "▼", dir: "down" }, { label: "▶", dir: "right" }
    ];
    padDefs.forEach(function (def) {
      if (!def.dir) {
        pad.appendChild(ctx.el("div", ""));
        return;
      }
      var b = ctx.el("button", "btn btn-ghost", def.label);
      b.addEventListener("click", function () { queueDir(DIRS[def.dir]); });
      pad.appendChild(b);
    });
    wrap.appendChild(pad);

    function bestScore() {
      try { return ctx.getBest("snake-score") || 0; } catch (e) { return 0; }
    }

    function renderStats() {
      scoreStat.innerHTML = "";
      scoreStat.appendChild(document.createTextNode("分數 "));
      scoreStat.appendChild(ctx.el("b", "", String(state.score)));
      bestStat.innerHTML = "";
      bestStat.appendChild(document.createTextNode("最高 "));
      bestStat.appendChild(ctx.el("b", "", String(Math.max(bestScore(), state.score))));
    }

    function draw() {
      g.fillStyle = "#111827";
      g.fillRect(0, 0, size, size);
      g.strokeStyle = "rgba(255,255,255,0.05)";
      g.lineWidth = 1;
      for (var i = 1; i < COLS; i++) {
        g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, size); g.stroke();
        g.beginPath(); g.moveTo(0, i * cell); g.lineTo(size, i * cell); g.stroke();
      }
      if (state.food) {
        g.fillStyle = "#f43f5e";
        g.beginPath();
        g.arc(state.food.x * cell + cell / 2, state.food.y * cell + cell / 2, cell * 0.38, 0, Math.PI * 2);
        g.fill();
      }
      state.snake.forEach(function (seg, idx) {
        g.fillStyle = idx === 0 ? "#4ade80" : "#22c55e";
        var padPx = idx === 0 ? 1 : 1.5;
        g.beginPath();
        if (g.roundRect) {
          g.roundRect(seg.x * cell + padPx, seg.y * cell + padPx, cell - padPx * 2, cell - padPx * 2, 4);
        } else {
          g.rect(seg.x * cell + padPx, seg.y * cell + padPx, cell - padPx * 2, cell - padPx * 2);
        }
        g.fill();
      });
      if (state.dead) {
        g.fillStyle = "rgba(0,0,0,0.55)";
        g.fillRect(0, 0, size, size);
        g.fillStyle = "#fff";
        g.font = "bold 26px sans-serif";
        g.textAlign = "center";
        g.fillText("遊戲結束", size / 2, size / 2 - 6);
        g.font = "16px sans-serif";
        g.fillText("分數 " + state.score, size / 2, size / 2 + 24);
      } else if (paused) {
        g.fillStyle = "rgba(0,0,0,0.45)";
        g.fillRect(0, 0, size, size);
        g.fillStyle = "#fff";
        g.font = "bold 24px sans-serif";
        g.textAlign = "center";
        g.fillText("已暫停", size / 2, size / 2);
      }
    }

    function speedMs() {
      // 吃越多越快：180ms 起，每 50 分快 12ms，下限 70ms
      return Math.max(70, 180 - Math.floor(state.score / 50) * 12);
    }

    function loop() {
      if (destroyed || !running || paused) return;
      if (dirQueue.length) pendingDir = dirQueue.shift();
      state = step(state, pendingDir);
      if (state.ate) {
        try { ctx.vibrate(15); } catch (e) {}
      }
      renderStats();
      draw();
      if (state.dead) {
        running = false;
        try { ctx.best("snake-score", state.score); } catch (e) {}
        try { ctx.save("snake-best", { score: Math.max(bestScore(), state.score) }); } catch (e) {}
        try { ctx.vibrate(120); } catch (e) {}
        msg.textContent = "遊戲結束！分數 " + state.score + "，按重新開始再來一局";
        startBtn.textContent = "重新開始";
        renderStats();
        return;
      }
      timer = setTimeout(loop, speedMs());
    }

    function start() {
      if (running && !state.dead) return;
      state = createState(COLS, ROWS);
      pendingDir = state.dir;
      dirQueue = [];
      paused = false;
      running = true;
      pauseBtn.textContent = "暫停";
      startBtn.textContent = "重新開始";
      msg.textContent = "";
      renderStats();
      draw();
      if (timer) clearTimeout(timer);
      timer = setTimeout(loop, speedMs());
    }

    function togglePause() {
      if (!running || state.dead) return;
      paused = !paused;
      pauseBtn.textContent = paused ? "繼續" : "暫停";
      msg.textContent = paused ? "已暫停" : "";
      draw();
      if (!paused) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(loop, speedMs());
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function queueDir(dir) {
      if (!running || paused || state.dead) return;
      var last = dirQueue.length ? dirQueue[dirQueue.length - 1] : pendingDir;
      if (dir.x === -last.x && dir.y === -last.y) return;
      if (dir.x === last.x && dir.y === last.y) return;
      if (dirQueue.length < 3) dirQueue.push(dir);
    }

    startBtn.addEventListener("click", start);
    pauseBtn.addEventListener("click", togglePause);

    function onKey(e) {
      var map = {
        ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
        w: "up", s: "down", a: "left", d: "right",
        W: "up", S: "down", A: "left", D: "right"
      };
      if (e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        if (running && !state.dead) togglePause();
        else start();
        return;
      }
      var dir = map[e.key];
      if (!dir) return;
      e.preventDefault();
      if (!running) start();
      queueDir(DIRS[dir]);
    }
    document.addEventListener("keydown", onKey);

    var touchX = null;
    var touchY = null;
    function onTouchStart(e) {
      var t = e.changedTouches[0];
      touchX = t.clientX;
      touchY = t.clientY;
    }
    function onTouchMove(e) {
      if (touchX === null) return;
      e.preventDefault();
      var t = e.changedTouches[0];
      var dx = t.clientX - touchX;
      var dy = t.clientY - touchY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (!running) start();
      if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? DIRS.right : DIRS.left);
      else queueDir(dy > 0 ? DIRS.down : DIRS.up);
      touchX = t.clientX;
      touchY = t.clientY;
    }
    function onTouchEnd() {
      touchX = null;
      touchY = null;
    }
    canvas.addEventListener("touchstart", onTouchStart, { passive: true });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("touchcancel", onTouchEnd);

    renderStats();
    draw();

    return function cleanup() {
      destroyed = true;
      running = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("snake", {
      title: "貪吃蛇",
      icon: "🐍",
      desc: "滑動控制，吃食物加速",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      createState: createState,
      step: step
    };
  }
})();
