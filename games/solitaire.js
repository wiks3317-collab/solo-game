(function () {
  "use strict";

  var SUITS = ["S", "H", "D", "C"];
  var SUIT_SYMBOL = { S: "♠", H: "♥", D: "♦", C: "♣" };
  var RANK_LABEL = { 1: "A", 11: "J", 12: "Q", 13: "K" };

  function isRed(card) {
    return !!card && (card.suit === "H" || card.suit === "D");
  }

  function createDeck(shuffle) {
    var deck = [];
    SUITS.forEach(function (suit) {
      for (var rank = 1; rank <= 13; rank++) {
        deck.push({ suit: suit, rank: rank, faceUp: false });
      }
    });
    if (shuffle !== false) {
      for (var i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
      }
    }
    return deck;
  }

  // target 為牌堆頂牌；空列（null/undefined）只能放 K
  function canStackOnTableau(card, target) {
    if (!card) return false;
    if (!target) return card.rank === 13;
    if (!target.faceUp && target.faceUp !== undefined && target.faceUp === false) {
      // 純邏輯測試可能不帶 faceUp；只有明確 faceUp:false 才擋
      return false;
    }
    return isRed(card) !== isRed(target) && card.rank === target.rank - 1;
  }

  // top 為基礎堆頂牌；空堆只能放 A，之後同花色遞增
  function canStackOnFoundation(card, top) {
    if (!card) return false;
    if (!top) return card.rank === 1;
    return card.suit === top.suit && card.rank === top.rank + 1;
  }

  function deal(deck) {
    var cards = deck ? deck.slice() : createDeck(true);
    // 確保不污染傳入的牌物件
    cards = cards.map(function (c) {
      return { suit: c.suit, rank: c.rank, faceUp: false };
    });
    var tableau = [[], [], [], [], [], [], []];
    var idx = 0;
    for (var col = 0; col < 7; col++) {
      for (var n = 0; n <= col; n++) {
        var card = cards[idx++];
        card.faceUp = n === col;
        tableau[col].push(card);
      }
    }
    var stock = cards.slice(idx).map(function (c) {
      return { suit: c.suit, rank: c.rank, faceUp: false };
    });
    return {
      stock: stock,
      waste: [],
      foundations: [[], [], [], []],
      tableau: tableau,
      moves: 0,
      seconds: 0,
      won: false
    };
  }

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function isWon(state) {
    return state.foundations.reduce(function (sum, pile) {
      return sum + pile.length;
    }, 0) === 52;
  }

  // 找一個可移動作（給提示用），回傳 {from, to, card} 或 null
  function findHint(state) {
    var i, j, card;
    // 廢牌 -> 基礎堆 / 牌堆
    if (state.waste.length) {
      card = state.waste[state.waste.length - 1];
      for (i = 0; i < 4; i++) {
        if (canStackOnFoundation(card, state.foundations[i][state.foundations[i].length - 1] || null)) {
          return { from: { type: "waste" }, to: { type: "foundation", index: i }, card: card };
        }
      }
      for (j = 0; j < 7; j++) {
        var t = state.tableau[j];
        if (canStackOnTableau(card, t[t.length - 1] || null)) {
          return { from: { type: "waste" }, to: { type: "tableau", index: j }, card: card };
        }
      }
    }
    // 牌堆 -> 基礎堆 / 其他牌堆
    for (i = 0; i < 7; i++) {
      var pile = state.tableau[i];
      for (var k = 0; k < pile.length; k++) {
        if (!pile[k].faceUp) continue;
        card = pile[k];
        var isTop = k === pile.length - 1;
        if (isTop) {
          for (j = 0; j < 4; j++) {
            if (canStackOnFoundation(card, state.foundations[j][state.foundations[j].length - 1] || null)) {
              return { from: { type: "tableau", index: i, cardIndex: k }, to: { type: "foundation", index: j }, card: card };
            }
          }
        }
        for (j = 0; j < 7; j++) {
          if (j === i) continue;
          var dest = state.tableau[j];
          var destTop = dest[dest.length - 1] || null;
          // 整列 K 搬到空列沒有意義，跳過
          if (!destTop && k === 0) continue;
          if (canStackOnTableau(card, destTop)) {
            return { from: { type: "tableau", index: i, cardIndex: k }, to: { type: "tableau", index: j }, card: card };
          }
        }
        break; // 每列只看最上面一張翻開的牌起點即可（序列起點）
      }
    }
    // 基礎堆 -> 牌堆（偶爾需要）
    for (i = 0; i < 4; i++) {
      var f = state.foundations[i];
      if (!f.length) continue;
      card = f[f.length - 1];
      for (j = 0; j < 7; j++) {
        var tp = state.tableau[j];
        if (canStackOnTableau(card, tp[tp.length - 1] || null)) {
          return { from: { type: "foundation", index: i }, to: { type: "tableau", index: j }, card: card };
        }
      }
    }
    if (state.stock.length || state.waste.length) {
      return { from: { type: "stock" }, to: { type: "waste" }, card: null };
    }
    return null;
  }

  function formatTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function mount(el, ctx) {
    var saved = null;
    try { saved = ctx.load("solitaire", null); } catch (e) { saved = null; }
    var state;
    if (saved && saved.state && saved.state.tableau && saved.state.tableau.length === 7 &&
        saved.state.foundations && saved.state.foundations.length === 4 && !saved.state.won) {
      state = saved.state;
    } else {
      state = deal();
    }
    var history = [];
    var hint = null;
    var hintTimer = null;
    var clickTimer = null;
    var destroyed = false;

    var style = document.createElement("style");
    style.textContent = [
      ".sol-wrap{display:flex;flex-direction:column;gap:8px;max-width:420px;margin:0 auto;width:100%;box-sizing:border-box;padding:0 2px}",
      ".sol-top{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}",
      ".sol-tableau{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;align-items:start}",
      ".sol-col{position:relative;min-height:66px}",
      ".sol-slot{aspect-ratio:5/7;border:1.5px dashed rgba(128,128,128,.55);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:18px;opacity:.75;box-sizing:border-box}",
      ".sol-card{aspect-ratio:5/7;border-radius:6px;background:#fff;color:#1a1a1a;border:1px solid rgba(0,0,0,.28);box-shadow:0 1px 2px rgba(0,0,0,.25);display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;padding:2px 3px;font-weight:700;line-height:1.05;box-sizing:border-box;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;width:100%}",
      ".sol-card .sol-rank{font-size:15px}",
      ".sol-card .sol-suit{font-size:14px}",
      ".sol-card.red{color:#d92d20}",
      ".sol-card.back{background:repeating-linear-gradient(45deg,#2563eb 0 5px,#1d4ed8 5px 10px);border-color:#1e3a8a;cursor:pointer}",
      ".sol-col .sol-card{position:absolute;left:0;top:0}",
      ".sol-card.hint,.sol-slot.hint{outline:3px solid #f59e0b;outline-offset:1px}",
      ".sol-stock-count{font-size:11px;opacity:.8;text-align:center;margin-top:2px}"
    ].join("\n");
    el.appendChild(style);

    var wrap = ctx.el("div", "sol-wrap");
    el.appendChild(wrap);

    var toolbar = ctx.el("div", "toolbar");
    var newBtn = ctx.el("button", "btn btn-primary", "新局");
    var undoBtn = ctx.el("button", "btn", "撤銷");
    var hintBtn = ctx.el("button", "btn", "提示");
    toolbar.appendChild(newBtn);
    toolbar.appendChild(undoBtn);
    toolbar.appendChild(hintBtn);
    wrap.appendChild(toolbar);

    var statRow = ctx.el("div", "stat-row");
    var timeStat = ctx.el("div", "stat");
    var moveStat = ctx.el("div", "stat");
    var bestStat = ctx.el("div", "stat");
    statRow.appendChild(timeStat);
    statRow.appendChild(moveStat);
    statRow.appendChild(bestStat);
    wrap.appendChild(statRow);

    var msg = ctx.el("div", "msg", "");
    wrap.appendChild(msg);

    var board = ctx.el("div", "game-board");
    wrap.appendChild(board);
    var topRow = ctx.el("div", "sol-top");
    var tableauRow = ctx.el("div", "sol-tableau");
    board.appendChild(topRow);
    board.appendChild(tableauRow);

    function save() {
      try { ctx.save("solitaire", { state: state }); } catch (e) {}
    }

    function pushHistory() {
      history.push(cloneState(state));
      if (history.length > 200) history.shift();
    }

    function afterMove() {
      state.moves += 1;
      hint = null;
      if (isWon(state)) {
        state.won = true;
        try { ctx.best("solitaire-time", state.seconds, true); } catch (e) {}
        try { ctx.vibrate(120); } catch (e) {}
        msg.textContent = "🎉 恭喜獲勝！用時 " + formatTime(state.seconds) + "，共 " + state.moves + " 步";
      }
      save();
      render();
    }

    function flipTop(colIndex) {
      var pile = state.tableau[colIndex];
      if (pile.length && !pile[pile.length - 1].faceUp) {
        pile[pile.length - 1].faceUp = true;
      }
    }

    // 從來源取出要移動的牌序列（不實際移除），source: {type,index,cardIndex}
    function movingCards(source) {
      if (source.type === "waste") {
        return state.waste.length ? [state.waste[state.waste.length - 1]] : [];
      }
      if (source.type === "foundation") {
        var f = state.foundations[source.index];
        return f.length ? [f[f.length - 1]] : [];
      }
      if (source.type === "tableau") {
        return state.tableau[source.index].slice(source.cardIndex);
      }
      return [];
    }

    function removeMoving(source, count) {
      if (source.type === "waste") state.waste.splice(state.waste.length - count, count);
      else if (source.type === "foundation") state.foundations[source.index].splice(state.foundations[source.index].length - count, count);
      else if (source.type === "tableau") {
        state.tableau[source.index].splice(source.cardIndex, count);
        flipTop(source.index);
      }
    }

    // 嘗試移動；mode: "auto"（優先基礎堆）或 "foundation"（只送基礎堆）
    function tryMove(source, mode) {
      if (state.won) return false;
      var cards = movingCards(source);
      if (!cards.length || !cards[0].faceUp) return false;
      var head = cards[0];
      var i, destTop;

      if (cards.length === 1) {
        for (i = 0; i < 4; i++) {
          destTop = state.foundations[i][state.foundations[i].length - 1] || null;
          if (canStackOnFoundation(head, destTop)) {
            pushHistory();
            removeMoving(source, 1);
            head.faceUp = true;
            state.foundations[i].push(head);
            afterMove();
            return true;
          }
        }
        if (mode === "foundation") return false;
      } else if (mode === "foundation") {
        return false;
      }

      // 其次牌堆：挑第一個可放的（空列放 K 時避開原列整列搬移）
      for (i = 0; i < 7; i++) {
        if (source.type === "tableau" && source.index === i) continue;
        var dest = state.tableau[i];
        destTop = dest[dest.length - 1] || null;
        if (!destTop && source.type === "tableau" && source.cardIndex === 0) continue;
        if (canStackOnTableau(head, destTop)) {
          pushHistory();
          removeMoving(source, cards.length);
          cards.forEach(function (c) { dest.push(c); });
          afterMove();
          return true;
        }
      }
      return false;
    }

    function drawStock() {
      if (state.won) return;
      if (state.stock.length) {
        pushHistory();
        var card = state.stock.pop();
        card.faceUp = true;
        state.waste.push(card);
        afterMove();
      } else if (state.waste.length) {
        pushHistory();
        state.stock = state.waste.reverse().map(function (c) {
          return { suit: c.suit, rank: c.rank, faceUp: false };
        });
        state.waste = [];
        afterMove();
      }
    }

    function cardEl(card, source) {
      var node;
      if (!card.faceUp) {
        node = ctx.el("div", "sol-card back");
      } else {
        node = ctx.el("div", "sol-card" + (isRed(card) ? " red" : ""));
        node.appendChild(ctx.el("span", "sol-rank", RANK_LABEL[card.rank] || String(card.rank)));
        node.appendChild(ctx.el("span", "sol-suit", SUIT_SYMBOL[card.suit]));
      }
      if (source) {
        node.addEventListener("click", function () {
          if (!card.faceUp) return;
          // 延遲單擊，讓雙擊（送基礎堆）可以攔截
          if (clickTimer) clearTimeout(clickTimer);
          clickTimer = setTimeout(function () {
            clickTimer = null;
            if (!tryMove(source, "auto")) {
              msg.textContent = "這張牌目前沒有可移動的位置";
              try { ctx.vibrate(30); } catch (e) {}
            } else if (!state.won) {
              msg.textContent = "";
            }
          }, 230);
        });
        node.addEventListener("dblclick", function () {
          if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; }
          if (!card.faceUp) return;
          if (!tryMove(source, "foundation")) {
            msg.textContent = "還不能送到基礎堆";
            try { ctx.vibrate(30); } catch (e) {}
          } else if (!state.won) {
            msg.textContent = "";
          }
        });
      }
      return node;
    }

    function isHintFrom(source) {
      if (!hint) return false;
      var f = hint.from;
      if (f.type !== source.type) return false;
      if (f.type === "tableau") return f.index === source.index && f.cardIndex === source.cardIndex;
      if (f.type === "foundation") return f.index === source.index;
      return true; // waste / stock
    }
    function isHintTo(dest) {
      if (!hint) return false;
      var t = hint.to;
      if (t.type !== dest.type) return false;
      if (t.type === "tableau" || t.type === "foundation") return t.index === dest.index;
      return true;
    }

    function render() {
      var best = null;
      try { best = ctx.getBest("solitaire-time"); } catch (e) {}
      timeStat.innerHTML = "";
      timeStat.appendChild(document.createTextNode("時間 "));
      timeStat.appendChild(ctx.el("b", "", formatTime(state.seconds)));
      moveStat.innerHTML = "";
      moveStat.appendChild(document.createTextNode("步數 "));
      moveStat.appendChild(ctx.el("b", "", String(state.moves)));
      bestStat.innerHTML = "";
      bestStat.appendChild(document.createTextNode("最佳 "));
      bestStat.appendChild(ctx.el("b", "", best ? formatTime(best) : "--:--"));
      undoBtn.disabled = history.length === 0;

      topRow.innerHTML = "";
      // 抽牌堆
      var stockCell = ctx.el("div", "");
      if (state.stock.length) {
        var stockCard = ctx.el("div", "sol-card back" + (isHintFrom({ type: "stock" }) ? " hint" : ""));
        stockCard.addEventListener("click", drawStock);
        stockCell.appendChild(stockCard);
      } else {
        var recycle = ctx.el("div", "sol-slot" + (isHintFrom({ type: "stock" }) ? " hint" : ""), state.waste.length ? "↻" : "");
        recycle.addEventListener("click", drawStock);
        stockCell.appendChild(recycle);
      }
      stockCell.appendChild(ctx.el("div", "sol-stock-count", String(state.stock.length)));
      topRow.appendChild(stockCell);

      // 廢牌堆
      var wasteCell = ctx.el("div", "");
      if (state.waste.length) {
        var wTop = state.waste[state.waste.length - 1];
        var wEl = cardEl(wTop, { type: "waste" });
        if (isHintFrom({ type: "waste" })) wEl.classList.add("hint");
        wasteCell.appendChild(wEl);
      } else {
        wasteCell.appendChild(ctx.el("div", "sol-slot" + (isHintTo({ type: "waste" }) ? " hint" : ""), ""));
      }
      topRow.appendChild(wasteCell);

      topRow.appendChild(ctx.el("div", "")); // 間隔

      // 基礎堆
      for (var i = 0; i < 4; i++) {
        (function (fi) {
          var cell = ctx.el("div", "");
          var pile = state.foundations[fi];
          if (pile.length) {
            var fEl = cardEl(pile[pile.length - 1], { type: "foundation", index: fi });
            if (isHintFrom({ type: "foundation", index: fi }) ||
                isHintTo({ type: "foundation", index: fi })) fEl.classList.add("hint");
            cell.appendChild(fEl);
          } else {
            cell.appendChild(ctx.el("div",
              "sol-slot" + (isHintTo({ type: "foundation", index: fi }) ? " hint" : ""),
              SUIT_SYMBOL[SUITS[fi]]));
          }
          topRow.appendChild(cell);
        })(i);
      }

      // 牌堆 7 列
      tableauRow.innerHTML = "";
      var maxLen = 0;
      state.tableau.forEach(function (p) { maxLen = Math.max(maxLen, p.length); });
      // 依最長列調整重疊間距，確保一螢幕放得下
      var colWidth = Math.min(56, (Math.min(el.clientWidth || 390, 420) - 24) / 7);
      var cardH = colWidth * 7 / 5;
      var offset = maxLen > 12 ? 13 : maxLen > 9 ? 16 : 20;
      for (var c = 0; c < 7; c++) {
        (function (ci) {
          var col = ctx.el("div", "sol-col");
          var pile = state.tableau[ci];
          col.style.height = (pile.length ? cardH + (pile.length - 1) * offset : cardH) + "px";
          if (!pile.length) {
            var slot = ctx.el("div", "sol-slot" + (isHintTo({ type: "tableau", index: ci }) ? " hint" : ""), "K");
            col.appendChild(slot);
          }
          pile.forEach(function (card, cardIndex) {
            var node = cardEl(card, { type: "tableau", index: ci, cardIndex: cardIndex });
            node.style.top = cardIndex * offset + "px";
            node.style.zIndex = String(cardIndex + 1);
            if (isHintFrom({ type: "tableau", index: ci, cardIndex: cardIndex })) node.classList.add("hint");
            if (cardIndex === pile.length - 1 && isHintTo({ type: "tableau", index: ci })) node.classList.add("hint");
            col.appendChild(node);
          });
          tableauRow.appendChild(col);
        })(c);
      }
    }

    newBtn.addEventListener("click", function () {
      state = deal();
      history = [];
      hint = null;
      msg.textContent = "";
      save();
      render();
    });

    undoBtn.addEventListener("click", function () {
      if (!history.length) return;
      state = history.pop();
      hint = null;
      msg.textContent = "";
      save();
      render();
    });

    hintBtn.addEventListener("click", function () {
      hint = findHint(state);
      if (!hint) {
        msg.textContent = "沒有可移動作了，試試新局";
      } else if (hint.from.type === "stock") {
        msg.textContent = "提示：點抽牌堆抽一張";
      } else {
        var label = (RANK_LABEL[hint.card.rank] || hint.card.rank) + SUIT_SYMBOL[hint.card.suit];
        msg.textContent = "提示：移動 " + label;
      }
      render();
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(function () {
        hint = null;
        if (!destroyed) render();
      }, 2500);
    });

    var timer = setInterval(function () {
      if (destroyed || state.won) return;
      state.seconds += 1;
      // 只更新時間顯示，避免整盤重繪打斷操作
      var b = timeStat.querySelector("b");
      if (b) b.textContent = formatTime(state.seconds);
      if (state.seconds % 5 === 0) save();
    }, 1000);

    if (state.moves > 0) msg.textContent = "已恢復上次進度";
    render();
    save();

    return function cleanup() {
      destroyed = true;
      clearInterval(timer);
      if (hintTimer) clearTimeout(hintTimer);
      if (clickTimer) clearTimeout(clickTimer);
      save();
    };
  }

  if (typeof window !== "undefined" && window.SoloGames) {
    window.SoloGames.register("solitaire", {
      title: "接龍",
      icon: "🃏",
      desc: "Klondike 接龍，點牌自動移動",
      mount: mount
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      createDeck: createDeck,
      canStackOnTableau: canStackOnTableau,
      canStackOnFoundation: canStackOnFoundation,
      deal: deal,
      findHint: findHint,
      isWon: isWon,
      isRed: isRed
    };
  }
})();
