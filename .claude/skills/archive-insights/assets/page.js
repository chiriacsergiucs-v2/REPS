(function () {
  "use strict";
  var data = JSON.parse(document.getElementById("insights-data").textContent);
  var state = { actions: {}, reports: {} };
  var ready = {}, db = null, status = "Loading saved ticks…", pending = {};
  var entries = Array.prototype.slice.call(document.querySelectorAll("details.entry"));

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function today() { return new Date().toLocaleDateString("en-CA"); }
  function writable() { return Boolean(db && ready.actions && ready.reports); }
  function live(item) {
    return item.sources.filter(function (h) { return !(state.reports[h] || {}).completed; });
  }
  function shown(list) { return list.filter(function (x) { return live(x).length; }); }
  function laterThan(item, date) {
    return live(item).filter(function (h) { return data.reports[h] && data.reports[h].first > date; }).length;
  }

  function write(path, value) {
    pending[path] = true;
    draw();
    db.doc(path).set(value).catch(function () {
      status = "Could not save. Reload and try again.";
    }).then(function () { delete pending[path]; draw(); });
  }

  function sources(item) {
    var line = el("div", "ai-meta", live(item).length + " report(s): ");
    live(item).forEach(function (hash) {
      var entry = entries.filter(function (e) { return e.dataset.hash === hash; })[0];
      if (!entry) return;
      var a = el("a", "", entry.dataset.name);
      a.href = "#" + entry.id;
      a.addEventListener("click", function () { entry.open = true; });
      line.appendChild(a);
    });
    return line;
  }

  function median(values) {
    var v = values.slice().sort(function (a, b) { return a - b; }), m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  }
  function time(ms) {
    var s = Math.round(ms / 1000);
    return s < 60 ? s + "s" : Math.floor(s / 60) + "m " + (s % 60) + "s";
  }
  function tokens(n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(Math.round(n)); }
  function impact(doneAt) {
    var usable = data.sessions.filter(function (s) { return s.turns > 0; });
    var before = usable.filter(function (s) { return s.date < doneAt; });
    var after = usable.filter(function (s) { return s.date > doneAt; });
    var box = el("div", "ai-meta");
    if (before.length < 3 || after.length < 3) {
      box.textContent = "Measured: not enough data (" + before.length + " sessions before, " + after.length + " after)";
      return box;
    }
    [["per turn", function (s) { return s.turns; }], ["per session", function () { return 1; }]].forEach(function (unit) {
      function pair(get, fmt) {
        return [before, after].map(function (list) {
          return fmt(median(list.map(function (s) { return get(s) / unit[1](s); })));
        }).join(" → ");
      }
      box.appendChild(el("div", "", "Measured " + unit[0] + ": " +
        pair(function (s) { return s.durationMs; }, time) + " · " +
        pair(function (s) { return s.input + s.output + s.cacheRead + s.cacheWrite; }, tokens) + " tokens · " +
        pair(function (s) { return s.costUSD; }, function (c) { return "$" + c.toFixed(2); }) + " list price"));
    });
    box.appendChild(el("div", "", before.length + " sessions before, " + after.length + " after; correlation, not proof"));
    return box;
  }

  function actionRow(a) {
    var saved = state.actions[a.id] || {};
    var row = el("label", "ai-item");
    row.dataset.actionId = a.id;
    var check = el("input");
    check.type = "checkbox";
    check.checked = Boolean(saved.done);
    check.disabled = !writable() || Boolean(pending["actions/" + a.id]);
    check.addEventListener("change", function () {
      write("actions/" + a.id, { done: check.checked, doneAt: check.checked ? today() : null });
    });
    var body = el("div");
    var title = el("div", "ai-title", a.title);
    if (saved.done && laterThan(a, saved.doneAt)) title.appendChild(el("span", "ai-flag", "raised again"));
    body.appendChild(title);
    body.appendChild(el("div", "", a.detail));
    var e = a.estimate || {};
    body.appendChild(el("div", "ai-meta", "Estimate per occurrence: saves " + e.timeSaved + ", " + e.tokensSaved.replace(/ tokens?\b(?=[^;]*$)/, "") +
      " tokens; seen " + e.occurrences + "×. " + e.reason));
    if (saved.done) {
      body.appendChild(el("div", "ai-meta", "Done " + saved.doneAt));
      body.appendChild(impact(saved.doneAt));
    }
    body.appendChild(sources(a));
    row.appendChild(check);
    row.appendChild(body);
    return row;
  }

  function drawBar() {
    var root = document.getElementById("actions-bar");
    var wasOpen = root.querySelector("details.ai-bar"), wasDone = root.querySelector("details.ai-done");
    var actions = shown(data.actions).sort(function (a, b) { return live(b).length - live(a).length; });
    var done = actions.filter(function (a) { return (state.actions[a.id] || {}).done; });
    var open = actions.filter(function (a) { return done.indexOf(a) < 0; });
    var bar = el("details", "ai-bar");
    bar.open = Boolean(wasOpen && wasOpen.open);
    bar.appendChild(el("summary", "", "Actions: " + open.length + " open · " + done.length + " done"));
    bar.appendChild(el("div", "ai-status", status));
    var list = el("div", "ai-list");
    open.forEach(function (a) { list.appendChild(actionRow(a)); });
    if (!open.length) list.appendChild(el("div", "ai-item", "Nothing open."));
    var group = el("details", "ai-done");
    group.open = Boolean(wasDone && wasDone.open);
    group.appendChild(el("summary", "", "Done (" + done.length + ")"));
    done.forEach(function (a) { group.appendChild(actionRow(a)); });
    list.appendChild(group);
    bar.appendChild(list);
    var scroll = root.querySelector(".ai-list");
    scroll = scroll ? scroll.scrollTop : 0;
    root.replaceChildren(bar);
    list.scrollTop = scroll;
  }

  function drawSection(id, heading, items, extra) {
    var root = document.getElementById(id);
    var cards = [el("h2", "", heading)];
    shown(items).forEach(function (item) {
      var card = el("div", "ai-item ai-card");
      card.appendChild(el("div", "ai-title", item.title));
      card.appendChild(el("div", "", item.detail));
      if (extra) extra(item, card);
      card.appendChild(sources(item));
      cards.push(card);
    });
    if (cards.length === 1) cards.push(el("div", "ai-meta", "Nothing open."));
    root.replaceChildren.apply(root, cards);
  }

  function problemExtra(problem, card) {
    var dates = live(problem).map(function (h) { return data.reports[h]; }).filter(Boolean);
    var first = dates.map(function (d) { return d.first; }).sort()[0];
    var last = dates.map(function (d) { return d.last; }).sort().pop();
    card.appendChild(el("div", "ai-meta", "Seen " + first + " to " + last));
    (problem.actions || []).forEach(function (id) {
      var action = data.actions.filter(function (a) { return a.id === id; })[0];
      if (!action) return;
      var saved = state.actions[id] || {};
      var text = "Action: " + action.title + (saved.done ? " (done " + saved.doneAt + ")" : " (open)");
      var again = saved.done ? laterThan(problem, saved.doneAt) : 0;
      if (again) text += " · came back in " + again + " later report(s)";
      card.appendChild(el("div", "ai-meta", text));
    });
  }

  function drawReports() {
    entries.forEach(function (entry) {
      var hash = entry.dataset.hash, done = Boolean((state.reports[hash] || {}).completed);
      var button = entry.querySelector(":scope > summary .complete-toggle");
      entry.classList.toggle("completed", done);
      button.textContent = done ? "Completed ✓ (undo)" : "Mark completed";
      button.disabled = !writable() || Boolean(pending["reports/" + hash]);
    });
  }

  function draw() {
    drawBar();
    drawSection("problems", "What isn't working", data.problems, problemExtra);
    drawSection("goals", "Goals", data.goals);
    drawReports();
  }

  entries.forEach(function (entry) {
    var hash = entry.dataset.hash, summary = entry.querySelector(":scope > summary");
    entry.id = "r-" + hash.slice(0, 12);
    entry.dataset.reportHash = hash;
    entry.dataset.name = summary.textContent.split(" (Europe")[0].trim();
    var button = el("button", "complete-toggle");
    button.type = "button";
    button.addEventListener("click", function (event) {
      event.preventDefault();
      var done = !(state.reports[hash] || {}).completed;
      write("reports/" + hash, { completed: done, completedAt: done ? today() : null });
    });
    summary.appendChild(button);
  });
  draw();

  var unavailable = "Ticks can't be saved here: the page database is unavailable.";
  var timer = setTimeout(function () { status = "Still waiting for saved ticks."; draw(); }, 10000);
  function failed() { clearTimeout(timer); db = null; status = unavailable; draw(); }
  Promise.resolve(window.claude && window.claude.use("db")).then(function (found) {
    if (!found) return failed();
    db = found;
    ["actions", "reports"].forEach(function (name) {
      db.collection(name).onSnapshot(function (snap) {
        var next = {};
        snap.docs.forEach(function (d) { next[d.id] = d.data(); });
        state[name] = next;
        // a cached snapshot can be stale: only a confirmed one unlocks writing
        if (!snap.metadata.fromCache) ready[name] = true;
        if (writable()) { clearTimeout(timer); status = ""; }
        draw();
      }, failed);
    });
  }).catch(failed);
})();
