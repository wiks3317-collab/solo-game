(function () {
  "use strict";

  var COLORS = [
    { name: "紅", css: "#e53935" },
    { name: "藍", css: "#1e88e5" },
    { name: "綠", css: "#43a047" },
    { name: "黃", css: "#f9a825" },
    { name: "紫", css: "#8e24aa" },
    { name: "橘", css: "#fb8c00" }
  ];

  function cssOf(name) {
    for (var i = 0; i < COLORS.length; i++) {
      if (COLORS[i].name === name) return COLORS[i].css;
    }
    return "#333";
  }

  // 出一題：word 為顯示的顏色字、ink 為文字實際顏色（顏色名），
  // 保證 word !== ink；options 為 4 個顏色名，含正解 ink。
  // rng 為回傳 [0,1) 的亂數函式，預設 Math.random。
  function makeQuestion(rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    function pick(n) {
      return Math.min(n - 1, Math.max(0, Math.floor(rand() * n)));
    }
    var inkIdx = pick(COLORS.length);
    var wordIdx = pick(COLORS.length - 1);
    if (wordIdx >= inkIdx) wordIdx += 1; // 保證字義與顏色不同

    var others = COLORS
      .map(function (_, i) { return i; })
      .filter(function (i) { return i !== inkIdx; });
    for (var i = others.length - 1; i > 0; i--) {
      var j = pick(i + 1);
      var t = others[i];
      others[i] = others[j];
      others[j] = t;
    }
    var options = [COLORS[inkIdx].name]
      .concat(others.slice(0, 3).map(function (idx) { return COLORS[idx].name; }));
    for (var k = options.length - 1; k > 0; k--) {
      var m = pick(k + 1);
      var tmp = options[k];
      options[k] = options[m];
      options[m] = tmp;
    }
    return {
      word: COLORS[wordIdx].name,
      ink: COLORS[inkIdx].name,
      options: options
    };
  }

  // 答對得分：streak 為含本題的連對數，基本 10 分，
  // 連對每多 1 加 2 分（上限連對 10 計，即最高 28 分）。
  function scoreFor(streak) {
    var s = Math.max(1, Math.min(10, Math.floor(streak) || 1));
    return 10 + (s - 1) * 2;
  }

  var CSS = [
    ".st-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;box-sizing:border-box}",
    ".st-wrap .toolbar,.st-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box;margin:0}",
    ".st-wrap .stat{min-width:0}",
    ".st-card{width:min(92vw,420px);box-sizing:border-box;border:1px solid var(--line,#ddd);",
    "border-radius:16px;background:var(--panel,#f4f4f8);padding:18px 8px;text-align:center}",
    ".st-hint{font-size:14px;color:var(--muted,#888);margin:0 0 4px}",
    ".st-word{font-size:84px;font-weight:900;line-height:1.15;min-height:97px}",
    ".st-card.good{outline:3px solid var(--ok,#2e9e5b);outline-offset:-3px}",
    ".st-card.bad{outline:3px solid var(--danger,#e53935);outline-offset:-3px}",
    ".st-options{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:min(92vw,420px);box-sizing:border-box}",
    ".st-opt{border:none;border-radius:14px;min-height:64px;cursor:pointer;color:#fff;",
    "font-size:24px;font-weight:800;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
    ".st-opt:active{transform:scale(.97)}",
    ".st-opt:disabled{opacity:.45;cursor:default;transform:none}",
    ".st-wrap .msg{min-height:1.4em;text-align:center;margin:0}"
  ].join("\n");

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "st-wrap");
    el.appendChild(wrap);

    var toolbar = ctx.el("div", "toolbar");
    var seg = ctx.el("div", "seg");
    var btnTime = ctx.el("button", "", "60 秒");
    var btnCount = ctx.el("button", "", "30 題");
    btnTime.type = "button";
    btnCount.type = "button";
    seg.appendChild(btnTime);
    seg.appendChild(btnCount);
    var startBtn = ctx.el("button", "btn btn-primary", "開始");
    startBtn.type = "button";
    toolbar.appendChild(seg);
    toolbar.appendChild(startBtn);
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
    var streakVal = makeStat("連對");
    var remainVal = makeStat("剩餘");
    var bestVal = makeStat("最佳");
    wrap.appendChild(statRow);

    var card = ctx.el("div", "st-card");
    card.appendChild(ctx.el("p", "st-hint", "選出文字的「顏色」，不要唸字義！"));
    var wordEl = ctx.el("div", "st-word", "？");
    card.appendChild(wordEl);
    wrap.appendChild(card);

    var optionsEl = ctx.el("div", "st-options");
    wrap.appendChild(optionsEl);
    var optionBtns = [];
    for (var i = 0; i < 4; i++) {
      (function (idx) {
        var b = ctx.el("button", "st-opt", "—");
        b.type = "button";
        b.disabled = true;
        b.addEventListener("click", function () { answer(idx); });
        optionsEl.appendChild(b);
        optionBtns.push(b);
      })(i);
    }

    var msgEl = ctx.el("div", "msg", "按開始，選出字的顏色！");
    wrap.appendChild(msgEl);

    // 存檔策略：最佳分數靠 ctx.best，進行中不存，只存模式偏好。
    var mode = "time"; // "time" 60 秒 / "count" 30 題
    var playing = false;
    var score = 0;
    var streak = 0;
    var bestStreak = 0;
    var correct = 0;
    var wrong = 0;
    var answered = 0;
    var question = null;
    var endAt = 0;
    var timer = null;
    var flashTimer = null;

    function renderStats() {
      scoreVal.textContent = String(score);
      streakVal.textContent = String(streak);
      if (mode === "count") {
        remainVal.textContent = Math.max(0, 30 - answered) + " 題";
      } else if (playing) {
        remainVal.textContent = ctx.fmtTime(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
      } else {
        remainVal.textContent = ctx.fmtTime(60);
      }
      var best = ctx.getBest("stroop");
      bestVal.textContent = best == null ? "—" : String(best);
    }

    function renderSeg() {
      btnTime.classList.toggle("on", mode === "time");
      btnCount.classList.toggle("on", mode === "count");
    }

    function nextQuestion() {
      question = makeQuestion();
      wordEl.textContent = question.word;
      wordEl.style.color = cssOf(question.ink);
      optionBtns.forEach(function (b, idx) {
        var name = question.options[idx];
        b.textContent = name + "色";
        b.style.background = cssOf(name);
        b.disabled = !playing;
      });
    }

    function flash(ok) {
      card.classList.remove("good", "bad");
      card.classList.add(ok ? "good" : "bad");
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(function () {
        flashTimer = null;
        card.classList.remove("good", "bad");
      }, 220);
    }

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function finish() {
      playing = false;
      stopTimer();
      optionBtns.forEach(function (b) { b.disabled = true; });
      var isBest = ctx.best("stroop", score);
      var total = correct + wrong;
      var acc = total ? Math.round(correct / total * 100) : 0;
      msgEl.textContent = "🏁 結束！分數 " + score + "，答對 " + correct + "/" + total +
        "（" + acc + "%），最高連對 " + bestStreak + (isBest ? "，新紀錄！" : "");
      startBtn.textContent = "重新開始";
      ctx.vibrate(120);
      renderStats();
    }

    function start() {
      score = 0;
      streak = 0;
      bestStreak = 0;
      correct = 0;
      wrong = 0;
      answered = 0;
      playing = true;
      startBtn.textContent = "重新開始";
      msgEl.textContent = mode === "time" ? "60 秒內盡量答對！" : "共 30 題，盡量答對！";
      stopTimer();
      if (mode === "time") {
        endAt = Date.now() + 60 * 1000;
        timer = setInterval(function () {
          renderStats();
          if (Date.now() >= endAt) finish();
        }, 100);
      }
      nextQuestion();
      renderStats();
    }

    function answer(idx) {
      if (!playing || !question) return;
      if (mode === "time" && Date.now() >= endAt) { finish(); return; }
      var picked = question.options[idx];
      answered += 1;
      if (picked === question.ink) {
        streak += 1;
        bestStreak = Math.max(bestStreak, streak);
        correct += 1;
        var gain = scoreFor(streak);
        score += gain;
        msgEl.textContent = "✅ 答對 +" + gain + (streak >= 3 ? "，連對 " + streak + "！" : "");
        flash(true);
        ctx.vibrate(15);
      } else {
        wrong += 1;
        streak = 0;
        score = Math.max(0, score - 5);
        msgEl.textContent = "❌ 答錯，正確是「" + question.ink + "色」（-5 分）";
        flash(false);
        ctx.vibrate(60);
      }
      if (mode === "count" && answered >= 30) {
        renderStats();
        finish();
        return;
      }
      nextQuestion();
      renderStats();
    }

    function setMode(next) {
      if (mode === next) return;
      mode = next;
      playing = false;
      stopTimer();
      ctx.save("stroop", { mode: mode });
      renderSeg();
      startBtn.textContent = "開始";
      wordEl.textContent = "？";
      wordEl.style.color = "";
      optionBtns.forEach(function (b) { b.disabled = true; });
      msgEl.textContent = "按開始，選出字的顏色！";
      answered = 0;
      renderStats();
    }

    function onKeyDown(e) {
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4) answer(n - 1);
      else if (e.key === " " && !playing) {
        e.preventDefault();
        start();
      }
    }

    btnTime.addEventListener("click", function () { setMode("time"); });
    btnCount.addEventListener("click", function () { setMode("count"); });
    startBtn.addEventListener("click", start);
    document.addEventListener("keydown", onKeyDown);

    var saved = null;
    try { saved = ctx.load("stroop", null); } catch (e) { saved = null; }
    if (saved && (saved.mode === "time" || saved.mode === "count")) mode = saved.mode;
    renderSeg();
    renderStats();

    return function cleanup() {
      stopTimer();
      if (flashTimer) clearTimeout(flashTimer);
      document.removeEventListener("keydown", onKeyDown);
      ctx.save("stroop", { mode: mode });
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("stroop", {
      title: "顏色判斷",
      icon: "🌈",
      desc: "選出文字的顏色，別被字義騙了",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      COLORS: COLORS,
      makeQuestion: makeQuestion,
      scoreFor: scoreFor
    };
  }
})();
