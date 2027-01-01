(function () {
  "use strict";

  // 答案為 4 位不重複數字，首位可以是 0（例如 "0123" 也合法）。
  // 純邏輯介面：
  //   generateAnswer(rng?) -> 4 位數字字串；rng 為可選的亂數函式，回傳 [0,1)，預設 Math.random
  //   judge(answer, guess) -> {a, b}；answer / guess 可為字串 "1234" 或陣列 [1,2,3,4] / ["1","2","3","4"]
  //   isValidGuess(guess)  -> bool；guess 可為字串或陣列，須恰 4 位數字且不重複

  function toDigitString(v) {
    if (Array.isArray(v)) return v.join("");
    if (typeof v === "number") return String(v);
    if (typeof v === "string") return v;
    return "";
  }

  function generateAnswer(rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var digits = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
    for (var i = digits.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      if (j < 0) j = 0;
      if (j > i) j = i;
      var t = digits[i];
      digits[i] = digits[j];
      digits[j] = t;
    }
    return digits.slice(0, 4).join("");
  }

  function isValidGuess(guess) {
    var s = toDigitString(guess);
    if (!/^[0-9]{4}$/.test(s)) return false;
    var seen = {};
    for (var i = 0; i < 4; i++) {
      if (seen[s[i]]) return false;
      seen[s[i]] = true;
    }
    return true;
  }

  function judge(answer, guess) {
    var aStr = toDigitString(answer);
    var gStr = toDigitString(guess);
    if (!/^[0-9]{4}$/.test(aStr) || !/^[0-9]{4}$/.test(gStr)) return { a: 0, b: 0 };
    var a = 0;
    var common = 0;
    var inAnswer = {};
    var i;
    for (i = 0; i < 4; i++) inAnswer[aStr[i]] = true;
    for (i = 0; i < 4; i++) {
      if (gStr[i] === aStr[i]) a += 1;
      if (inAnswer[gStr[i]]) common += 1;
    }
    return { a: a, b: common - a };
  }

  var CSS = [
    ".ab-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;box-sizing:border-box;height:100%;width:100%}",
    ".ab-wrap .toolbar,.ab-wrap .stat-row{width:min(92vw,420px);box-sizing:border-box;margin:0}",
    ".ab-wrap .toolbar{justify-content:space-between}",
    ".ab-wrap .msg{min-height:22px;margin:0;text-align:center}",
    ".ab-slots{display:flex;gap:8px;width:min(92vw,420px);box-sizing:border-box}",
    ".ab-slot{flex:1 1 0;height:54px;border:2px solid var(--line,#ddd);border-radius:var(--radius-card,12px);",
    "background:var(--panel,#fff);color:var(--text,#222);display:flex;align-items:center;justify-content:center;",
    "font-size:28px;font-weight:800;box-sizing:border-box}",
    ".ab-slot.next{border-color:var(--accent,#2383e2)}",
    ".ab-history{width:min(92vw,420px);box-sizing:border-box;border:1px solid var(--line,#ddd);",
    "border-radius:var(--radius-card,12px);background:var(--panel,#fff);padding:6px 12px;",
    "height:252px;overflow:hidden;display:flex;flex-direction:column}",
    ".ab-history-head,.ab-row{display:grid;grid-template-columns:64px 1fr 76px;align-items:center;",
    "text-align:center;box-sizing:border-box}",
    ".ab-history-head{height:24px;font-size:12px;color:var(--muted,#888);font-weight:700;",
    "border-bottom:1px solid var(--line,#ddd)}",
    ".ab-row{height:27px;font-size:16px;color:var(--text,#222)}",
    ".ab-row .ab-guess{font-weight:800;letter-spacing:4px}",
    ".ab-row .ab-result{font-weight:800;color:var(--accent,#2383e2)}",
    ".ab-row.win .ab-result{color:var(--ok,#0f7b6c)}",
    ".ab-empty{height:216px;display:flex;align-items:center;justify-content:center;",
    "color:var(--muted,#888);font-size:14px;text-align:center}",
    ".ab-pad{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;",
    "width:min(92vw,420px);box-sizing:border-box}",
    ".ab-key{min-height:48px;border:1px solid var(--line,#ddd);border-radius:var(--radius-btn,8px);",
    "background:var(--panel,#fff);color:var(--text,#222);font-size:20px;font-weight:800;cursor:pointer;",
    "padding:6px 0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
    ".ab-key:active{transform:scale(.97)}",
    ".ab-key:disabled{opacity:.35;cursor:default;transform:none}",
    ".ab-key.ab-del{grid-column:span 2;font-size:16px}",
    ".ab-key.ab-submit{grid-column:span 3;font-size:16px;background:var(--accent,#2383e2);",
    "border-color:var(--accent,#2383e2);color:var(--accent-text,#fff)}"
  ].join("\n");

  function mount(el, ctx) {
    var style = document.createElement("style");
    style.textContent = CSS;
    el.appendChild(style);

    var wrap = ctx.el("div", "ab-wrap");
    el.appendChild(wrap);

    // 工具列：放棄看答案 + 新局
    var toolbar = ctx.el("div", "toolbar");
    var giveUpBtn = ctx.el("button", "btn btn-ghost", "放棄看答案");
    giveUpBtn.type = "button";
    var newBtn = ctx.el("button", "btn btn-primary", "新局");
    newBtn.type = "button";
    toolbar.appendChild(giveUpBtn);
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
    var triesVal = makeStat("次數");
    var bestVal = makeStat("最佳最少");
    wrap.appendChild(statRow);

    // 目前輸入 4 格
    var slotsEl = ctx.el("div", "ab-slots");
    var slotEls = [];
    for (var s = 0; s < 4; s++) {
      var slot = ctx.el("div", "ab-slot", "");
      slotsEl.appendChild(slot);
      slotEls.push(slot);
    }
    wrap.appendChild(slotsEl);

    // 歷史列表：固定高度，最多顯示最近 8 筆（最新在上），不溢出一螢幕
    var historyEl = ctx.el("div", "ab-history");
    wrap.appendChild(historyEl);

    var msgEl = ctx.el("div", "msg", "");
    wrap.appendChild(msgEl);

    // 數字鍵盤：1-5 / 6-9,0 / 刪除+送出
    var padEl = ctx.el("div", "ab-pad");
    wrap.appendChild(padEl);
    var digitBtns = {};
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].forEach(function (d) {
      var btn = ctx.el("button", "ab-key", d);
      btn.type = "button";
      btn.setAttribute("aria-label", "數字 " + d);
      btn.addEventListener("click", function () { inputDigit(d); });
      padEl.appendChild(btn);
      digitBtns[d] = btn;
    });
    var delBtn = ctx.el("button", "ab-key ab-del", "⌫ 刪除");
    delBtn.type = "button";
    delBtn.addEventListener("click", deleteDigit);
    padEl.appendChild(delBtn);
    var submitBtn = ctx.el("button", "ab-key ab-submit", "送出");
    submitBtn.type = "button";
    submitBtn.addEventListener("click", submitGuess);
    padEl.appendChild(submitBtn);

    // 狀態
    var answer = "";
    var history = [];   // [{guess, a, b}]，依猜測順序
    var current = "";   // 目前輸入（0~4 位）
    var finished = false;
    var won = false;

    function save() {
      ctx.save("guess1a2b", {
        answer: answer,
        history: history,
        current: current,
        finished: finished,
        won: won
      });
    }

    function renderStats() {
      triesVal.textContent = String(history.length);
      var best = ctx.getBest("guess1a2b");
      bestVal.textContent = best == null ? "—" : best + " 次";
    }

    function renderSlots() {
      slotEls.forEach(function (slot, i) {
        slot.textContent = current[i] || "";
        slot.classList.toggle("next", !finished && i === current.length);
      });
    }

    function renderHistory() {
      historyEl.innerHTML = "";
      var head = ctx.el("div", "ab-history-head");
      head.appendChild(ctx.el("span", "", "第幾次"));
      head.appendChild(ctx.el("span", "", "猜測"));
      head.appendChild(ctx.el("span", "", "結果"));
      historyEl.appendChild(head);
      if (!history.length) {
        historyEl.appendChild(ctx.el("div", "ab-empty", "還沒有猜測，輸入 4 位數字送出吧！"));
        return;
      }
      // 最新在上，只顯示最近 8 筆
      var start = Math.max(0, history.length - 8);
      for (var i = history.length - 1; i >= start; i--) {
        var h = history[i];
        var row = ctx.el("div", "ab-row" + (h.a === 4 ? " win" : ""));
        row.appendChild(ctx.el("span", "", "第 " + (i + 1) + " 次"));
        row.appendChild(ctx.el("span", "ab-guess", h.guess));
        row.appendChild(ctx.el("span", "ab-result", h.a + "A" + h.b + "B"));
        historyEl.appendChild(row);
      }
    }

    function renderPad() {
      Object.keys(digitBtns).forEach(function (d) {
        // 已輸入的數字禁用，避免重複
        digitBtns[d].disabled = finished || current.length >= 4 || current.indexOf(d) !== -1;
      });
      delBtn.disabled = finished || current.length === 0;
      submitBtn.disabled = finished || !isValidGuess(current);
      giveUpBtn.disabled = finished;
    }

    function render() {
      renderStats();
      renderSlots();
      renderHistory();
      renderPad();
    }

    function setMsg(text, kind) {
      msgEl.textContent = text;
      msgEl.className = "msg" + (kind ? " " + kind : "");
    }

    function newGame() {
      answer = generateAnswer();
      history = [];
      current = "";
      finished = false;
      won = false;
      setMsg("猜 4 位不重複數字，首位可以是 0");
      render();
      save();
    }

    function inputDigit(d) {
      if (finished || current.length >= 4 || current.indexOf(d) !== -1) return;
      current += d;
      ctx.vibrate(10);
      renderSlots();
      renderPad();
      save();
    }

    function deleteDigit() {
      if (finished || !current.length) return;
      current = current.slice(0, -1);
      renderSlots();
      renderPad();
      save();
    }

    function submitGuess() {
      if (finished || !isValidGuess(current)) return;
      var result = judge(answer, current);
      history.push({ guess: current, a: result.a, b: result.b });
      current = "";
      if (result.a === 4) {
        finished = true;
        won = true;
        ctx.best("guess1a2b", history.length, true);
        ctx.vibrate(120);
        setMsg("🎉 猜中了！答案 " + answer + "，共 " + history.length + " 次", "win");
      } else {
        ctx.vibrate(30);
        setMsg(result.a + "A" + result.b + "B，再接再厲！");
      }
      render();
      save();
    }

    function giveUp() {
      if (finished) return;
      finished = true;
      won = false;
      current = "";
      ctx.vibrate(60);
      setMsg("答案是 " + answer + "，按「新局」再來一局", "lose");
      render();
      save();
    }

    giveUpBtn.addEventListener("click", giveUp);
    newBtn.addEventListener("click", newGame);

    // 實體鍵盤支援（桌面）：數字 / Backspace / Enter
    function onKeyDown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) inputDigit(e.key);
      else if (e.key === "Backspace") deleteDigit();
      else if (e.key === "Enter") submitGuess();
    }
    document.addEventListener("keydown", onKeyDown);

    // 還原進行中盤面，否則開新局
    var saved = null;
    try { saved = ctx.load("guess1a2b", null); } catch (e) { saved = null; }
    var restored = false;
    if (saved && isValidGuess(saved.answer) && Array.isArray(saved.history)) {
      var ok = saved.history.every(function (h) {
        return h && isValidGuess(h.guess) &&
          typeof h.a === "number" && typeof h.b === "number";
      });
      if (ok) {
        answer = saved.answer;
        history = saved.history.map(function (h) {
          return { guess: h.guess, a: h.a, b: h.b };
        });
        current = (typeof saved.current === "string" &&
          /^[0-9]{0,4}$/.test(saved.current)) ? saved.current : "";
        // 目前輸入若有重複數字則清掉，避免卡住
        if (new Set(current.split("")).size !== current.length) current = "";
        finished = !!saved.finished;
        won = !!saved.won;
        if (finished && won) {
          setMsg("🎉 猜中了！答案 " + answer + "，共 " + history.length + " 次", "win");
        } else if (finished) {
          setMsg("答案是 " + answer + "，按「新局」再來一局", "lose");
        } else {
          setMsg("已還原上次進度，繼續猜！");
        }
        render();
        restored = true;
      }
    }
    if (!restored) newGame();

    return function cleanup() {
      document.removeEventListener("keydown", onKeyDown);
      save();
      el.innerHTML = "";
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("guess1a2b", {
      title: "1A2B 猜數字",
      icon: "🔢",
      desc: "猜出 4 位不重複數字，次數越少越好",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      generateAnswer: generateAnswer,
      judge: judge,
      isValidGuess: isValidGuess
    };
  }
})();
