(function () {
  "use strict";

  // 邏輯座標固定 360x480，CSS 縮放顯示
  var W = 360;
  var H = 480;
  var BRICK_TOP = 48;
  var BRICK_GAP = 4;
  var BRICK_MARGIN = 8;
  var BRICK_H = 18;
  var COLORS = ["#e53935", "#fb8c00", "#f9a825", "#43a047", "#1e88e5", "#8e24aa", "#00acc1", "#6d4c41"];

  // 產生 rows 列 x cols 欄磚塊；每塊 {x, y, w, h, alive, score, row, col, color}
  // x/y 為左上角（邏輯座標），越上層分數越高。
  function createBricks(rows, cols) {
    rows = Math.max(1, Math.floor(rows) || 5);
    cols = Math.max(1, Math.floor(cols) || 8);
    var bw = (W - BRICK_MARGIN * 2 - BRICK_GAP * (cols - 1)) / cols;
    var bricks = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        bricks.push({
          x: BRICK_MARGIN + c * (bw + BRICK_GAP),
          y: BRICK_TOP + r * (BRICK_H + BRICK_GAP),
          w: bw,
          h: BRICK_H,
          alive: true,
          score: (rows - r) * 10,
          row: r,
          col: c,
          color: COLORS[r % COLORS.length]
        });
      }
    }
    return bricks;
  }

  // ball {x, y, r, vx, vy}（x/y 為球心），brick {x, y, w, h, alive}（x/y 左上角）。
  // 回傳 {hit, collided, bounce, axis}：hit 是否碰撞（圓與矩形相交或相切），
  // bounce/axis 為反彈軸 "x"（左右面）或 "y"（上下面），未碰撞為 null。
  function collideBallBrick(ball, brick) {
    var miss = { hit: false, collided: false, bounce: null, axis: null };
    if (!ball || !brick || brick.alive === false) return miss;
    var r = ball.r || 0;
    var closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
    var closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
    var dx = ball.x - closestX;
    var dy = ball.y - closestY;
    if (dx * dx + dy * dy > r * r) return miss;
    // 以穿透較淺的軸決定反彈面
    var overlapX = r + brick.w / 2 - Math.abs(ball.x - (brick.x + brick.w / 2));
    var overlapY = r + brick.h / 2 - Math.abs(ball.y - (brick.y + brick.h / 2));
    var axis = overlapX < overlapY ? "x" : "y";
    return { hit: true, collided: true, bounce: axis, axis: axis };
  }

  // ball {x, y, r, vx, vy}，paddle {x, y, w, h}（x/y 左上角）。
  // 依落點偏移決定反彈角度（中央直上、邊緣最大 60 度），速率不變。
  // 回傳新速度 {vx, vy, angle, offset}，不修改 ball。
  function paddleBounce(ball, paddle) {
    var speed = Math.hypot(ball.vx || 0, ball.vy || 0) || ball.speed || 300;
    var center = paddle.x + paddle.w / 2;
    var offset = (ball.x - center) / (paddle.w / 2);
    offset = Math.max(-1, Math.min(1, offset));
    var angle = offset * (Math.PI / 3); // 最大 60 度
    return {
      vx: speed * Math.sin(angle),
      vy: -speed * Math.cos(angle),
      angle: angle,
      offset: offset
    };
  }

  // 推進一小步物理（會修改 state）。state:
  // {ball, paddle, bricks, width?, height?, score?}，dt 秒（預設 1/60）。
  // 處理牆面、擋板、磚塊反彈與計分；回傳事件
  // {hitBrick, bounced, lost, won}，lost 為球掉出底邊，won 為磚塊全清。
  function stepBall(state, dt) {
    var events = { hitBrick: null, bounced: false, lost: false, won: false };
    if (!state || !state.ball) return events;
    var ball = state.ball;
    var width = state.width || W;
    var height = state.height || H;
    if (dt == null) dt = 1 / 60;
    if (!(dt > 0)) return events;
    // 子步進避免高速穿牆/穿磚
    var dist = Math.hypot(ball.vx || 0, ball.vy || 0) * dt;
    var steps = Math.max(1, Math.min(1000, Math.ceil(dist / 4)));
    var h = dt / steps;

    for (var s = 0; s < steps; s++) {
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
      var r = ball.r || 0;

      if (ball.x - r < 0) { ball.x = r; ball.vx = Math.abs(ball.vx); }
      if (ball.x + r > width) { ball.x = width - r; ball.vx = -Math.abs(ball.vx); }
      if (ball.y - r < 0) { ball.y = r; ball.vy = Math.abs(ball.vy); }

      var paddle = state.paddle;
      if (paddle && ball.vy > 0 &&
          ball.x + r >= paddle.x && ball.x - r <= paddle.x + paddle.w &&
          ball.y + r >= paddle.y && ball.y - r <= paddle.y + paddle.h) {
        var v = paddleBounce(ball, paddle);
        ball.vx = v.vx;
        ball.vy = v.vy;
        ball.y = paddle.y - r - 0.1;
        events.bounced = true;
      }

      var bricks = state.bricks || [];
      for (var i = 0; i < bricks.length; i++) {
        var brick = bricks[i];
        var hit = collideBallBrick(ball, brick);
        if (!hit.hit) continue;
        brick.alive = false;
        state.score = (state.score || 0) + (brick.score || 10);
        if (hit.bounce === "x") {
          ball.vx = ball.x < brick.x + brick.w / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
          if (ball.vx === 0) ball.vx = ball.x < brick.x + brick.w / 2 ? -60 : 60;
        } else {
          ball.vy = ball.y < brick.y + brick.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
          if (ball.vy === 0) ball.vy = ball.y < brick.y + brick.h / 2 ? -60 : 60;
        }
        events.hitBrick = brick;
        break;
      }

      if (ball.y - r > height) {
        events.lost = true;
        break;
      }
    }

    var all = state.bricks || [];
    events.won = all.length > 0 && all.every(function (b) { return !b.alive; });
    return events;
  }

  var CSS = [
    ".bo-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;box-sizing:border-box}",
    ".bo-wrap .toolbar,.bo-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box;margin:0}",
    ".bo-wrap .stat{min-width:0}",
    ".bo-canvas{display:block;width:min(92vw,420px);aspect-ratio:3/4;box-sizing:border-box;",
    "border:1px solid var(--line,#ddd);border-radius:12px;background:var(--panel,#f4f4f8);",
    "touch-action:none;-webkit-tap-highlight-color:transparent}",
    ".bo-wrap .msg{min-height:1.4em;text-align:center;margin:0}"
  ].join("\n");

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "bo-wrap");
    el.appendChild(wrap);

    var toolbar = ctx.el("div", "toolbar");
    var launchBtn = ctx.el("button", "btn btn-primary", "發球");
    var pauseBtn = ctx.el("button", "btn btn-ghost", "暫停");
    var restartBtn = ctx.el("button", "btn btn-ghost", "重新開始");
    [launchBtn, pauseBtn, restartBtn].forEach(function (b) {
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
    var scoreVal = makeStat("分數");
    var livesVal = makeStat("生命");
    var levelVal = makeStat("關卡");
    var bestVal = makeStat("最佳");
    wrap.appendChild(statRow);

    var canvas = ctx.el("canvas", "bo-canvas");
    canvas.width = W * 2;
    canvas.height = H * 2;
    canvas.setAttribute("aria-label", "打磚塊遊戲畫面");
    wrap.appendChild(canvas);
    var g = canvas.getContext("2d");
    g.scale(2, 2);

    var msgEl = ctx.el("div", "msg", "");
    wrap.appendChild(msgEl);

    // 存檔策略：只存進行中的分數/生命/關卡（最高分靠 ctx.best），
    // 還原時以該關卡重新排磚、球回到擋板上待發。
    var state = {
      ball: { x: W / 2, y: 0, r: 7, vx: 0, vy: 0 },
      paddle: { x: W / 2 - 36, y: H - 32, w: 72, h: 12 },
      bricks: [],
      score: 0,
      width: W,
      height: H
    };
    var lives = 3;
    var level = 1;
    var stuck = true;    // 球黏在擋板上待發
    var paused = false;
    var over = false;
    var keys = {};
    var raf = null;
    var lastTs = null;

    function speedForLevel(lv) { return 260 + (lv - 1) * 30; }
    function rowsForLevel(lv) { return Math.min(5 + Math.floor((lv - 1) / 2), 8); }

    function save() {
      if (over) {
        ctx.save("breakout", { finished: true });
      } else {
        ctx.save("breakout", { score: state.score, lives: lives, level: level });
      }
    }

    function renderStats() {
      scoreVal.textContent = String(state.score);
      livesVal.textContent = "❤️".repeat(Math.max(0, lives)) || "0";
      levelVal.textContent = String(level);
      var best = ctx.getBest("breakout");
      bestVal.textContent = best == null ? "—" : String(best);
    }

    function stickBall() {
      stuck = true;
      state.ball.x = state.paddle.x + state.paddle.w / 2;
      state.ball.y = state.paddle.y - state.ball.r - 1;
      state.ball.vx = 0;
      state.ball.vy = 0;
    }

    function setupLevel(lv) {
      level = lv;
      state.bricks = createBricks(rowsForLevel(level), 8);
      stickBall();
      paused = false;
      pauseBtn.textContent = "暫停";
      msgEl.textContent = "滑動移動擋板，點擊畫面或按空白鍵發球";
      renderStats();
      save();
    }

    function newGame() {
      state.score = 0;
      lives = 3;
      over = false;
      setupLevel(1);
    }

    function launch() {
      if (over) { newGame(); return; }
      if (paused) { togglePause(); return; }
      if (!stuck) return;
      stuck = false;
      var speed = speedForLevel(level);
      var angle = (Math.random() * 0.6 - 0.3); // 微隨機發球角度
      state.ball.vx = speed * Math.sin(angle);
      state.ball.vy = -speed * Math.cos(angle);
      msgEl.textContent = "";
      ctx.vibrate(10);
    }

    function togglePause() {
      if (over) return;
      paused = !paused;
      pauseBtn.textContent = paused ? "繼續" : "暫停";
      msgEl.textContent = paused ? "已暫停" : (stuck ? "點擊畫面或按空白鍵發球" : "");
    }

    function onLost() {
      lives -= 1;
      ctx.vibrate(80);
      if (lives <= 0) {
        over = true;
        ctx.best("breakout", state.score);
        msgEl.textContent = "💥 遊戲結束！分數 " + state.score + "，按重新開始再來一局";
        renderStats();
        save();
        return;
      }
      msgEl.textContent = "漏接了！剩 " + lives + " 條命，點擊發球";
      stickBall();
      renderStats();
      save();
    }

    function onClear() {
      ctx.best("breakout", state.score);
      ctx.vibrate(120);
      setupLevel(level + 1);
      msgEl.textContent = "🎉 過關！進入第 " + level + " 關，球速提升，點擊發球";
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      state.bricks.forEach(function (b) {
        if (!b.alive) return;
        g.fillStyle = b.color;
        g.beginPath();
        if (g.roundRect) g.roundRect(b.x, b.y, b.w, b.h, 4);
        else g.rect(b.x, b.y, b.w, b.h);
        g.fill();
      });
      var p = state.paddle;
      g.fillStyle = "#5b6ee1";
      g.beginPath();
      if (g.roundRect) g.roundRect(p.x, p.y, p.w, p.h, 6);
      else g.rect(p.x, p.y, p.w, p.h);
      g.fill();
      g.fillStyle = "#e53935";
      g.beginPath();
      g.arc(state.ball.x, state.ball.y, state.ball.r, 0, Math.PI * 2);
      g.fill();
      if (paused || over || stuck) {
        g.fillStyle = "rgba(0,0,0,.45)";
        g.font = "bold 20px sans-serif";
        g.textAlign = "center";
        g.fillText(over ? "遊戲結束" : paused ? "已暫停" : "點擊發球", W / 2, H / 2 + 40);
      }
    }

    function frame(ts) {
      raf = requestAnimationFrame(frame);
      if (lastTs == null) lastTs = ts;
      var dt = Math.min(0.033, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!paused && !over) {
        var dir = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
        if (dir) movePaddle(state.paddle.x + state.paddle.w / 2 + dir * 420 * dt);
        if (stuck) {
          state.ball.x = state.paddle.x + state.paddle.w / 2;
          state.ball.y = state.paddle.y - state.ball.r - 1;
        } else if (dt > 0) {
          var before = state.score;
          var events = stepBall(state, dt);
          if (state.score !== before) {
            ctx.best("breakout", state.score);
            renderStats();
          }
          if (events.lost) onLost();
          else if (events.won) onClear();
        }
      }
      draw();
    }

    function movePaddle(centerX) {
      var p = state.paddle;
      p.x = Math.max(0, Math.min(W - p.w, centerX - p.w / 2));
    }

    function pointerToLogicX(e) {
      var rect = canvas.getBoundingClientRect();
      return (e.clientX - rect.left) / rect.width * W;
    }

    function onPointerMove(e) {
      movePaddle(pointerToLogicX(e));
    }
    function onPointerDown(e) {
      movePaddle(pointerToLogicX(e));
      launch();
    }
    function onKeyDown(e) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        keys[e.key] = true;
        e.preventDefault();
      } else if (e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        launch();
      }
    }
    function onKeyUp(e) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") keys[e.key] = false;
    }

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    launchBtn.addEventListener("click", launch);
    pauseBtn.addEventListener("click", togglePause);
    restartBtn.addEventListener("click", newGame);

    // 還原分數/生命/關卡，否則開新局
    var saved = null;
    try { saved = ctx.load("breakout", null); } catch (e) { saved = null; }
    if (saved && !saved.finished && saved.level >= 1 && saved.lives >= 1) {
      state.score = saved.score || 0;
      lives = saved.lives;
      over = false;
      setupLevel(saved.level);
      msgEl.textContent = "已還原上次進度，點擊發球繼續！";
    } else {
      newGame();
    }
    draw();
    raf = requestAnimationFrame(frame);

    return function cleanup() {
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("breakout", {
      title: "打磚塊",
      icon: "🧱",
      desc: "移動擋板接球，擊碎所有磚塊",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      createBricks: createBricks,
      collideBallBrick: collideBallBrick,
      paddleBounce: paddleBounce,
      stepBall: stepBall
    };
  }
})();
