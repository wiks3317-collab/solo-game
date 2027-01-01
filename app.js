/* 單機遊戲外殼：註冊表、存檔、最佳紀錄、震動、風格/主題 */
(function () {
  var registry = {};
  var order = [];

  function lsGet(key, fallback) {
    try {
      var raw = localStorage.getItem("solo:" + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem("solo:" + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }

  var ctx = {
    save: function (key, obj) { lsSet("save:" + key, obj); },
    load: function (key, fallback) { return lsGet("save:" + key, fallback); },
    best: function (key, value, lowerBetter) {
      var cur = lsGet("best:" + key, null);
      var isNew = cur == null || (lowerBetter ? value < cur : value > cur);
      if (isNew) lsSet("best:" + key, value);
      return isNew;
    },
    getBest: function (key) { return lsGet("best:" + key, null); },
    vibrate: function (ms) {
      if (lsGet("vibrate", true) === false) return;
      try { if (navigator.vibrate) navigator.vibrate(ms == null ? 30 : ms); } catch (e) { /* ignore */ }
    },
    el: function (tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text != null) node.textContent = text;
      return node;
    },
    fmtTime: function (sec) {
      sec = Math.max(0, Math.floor(sec));
      var m = Math.floor(sec / 60), s = sec % 60;
      return m + ":" + (s < 10 ? "0" : "") + s;
    }
  };

  window.SoloGames = {
    register: function (id, def) {
      if (!registry[id]) order.push(id);
      registry[id] = def;
    },
    _registry: registry,
    _order: order,
    _ctx: ctx,
    _lsGet: lsGet,
    _lsSet: lsSet
  };
})();
