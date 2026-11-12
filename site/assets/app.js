(function () {
  "use strict";
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  var body = document.body;
  var root = body.dataset.root || "";
  var pageId = body.dataset.page;
  var allPages = (window.SEARCH_INDEX || []).map(function (p) { return p.url; });

  // ---------- Theme ----------
  var themeBtn = document.getElementById("theme-btn");
  if (window.matchMedia("(min-width: 861px)").matches) themeBtn.classList.add("floating");
  themeBtn.addEventListener("click", function () {
    var cur = document.documentElement.dataset.theme ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    var next = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("m6-theme", next); } catch (e) {}
  });

  // ---------- Mobile menu ----------
  var menuBtn = document.getElementById("menu-btn");
  function setNav(open) { body.classList.toggle("nav-open", open); menuBtn.setAttribute("aria-expanded", open); }
  menuBtn.addEventListener("click", function () { setNav(!body.classList.contains("nav-open")); });
  document.getElementById("scrim").addEventListener("click", function () { setNav(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setNav(false); });
  var active = document.querySelector(".sidebar a.active");
  if (active) active.scrollIntoView({ block: "center" });

  // ---------- Progress ----------
  var done = store.get("m6-done", {});
  function renderProgress() {
    var count = allPages.filter(function (p) { return done[p]; }).length;
    document.getElementById("progress-text").textContent = count + "/" + allPages.length;
    document.getElementById("progress-fill").style.width = (allPages.length ? (100 * count) / allPages.length : 0) + "%";
    document.querySelectorAll("a[data-page]").forEach(function (a) { a.classList.toggle("done", !!done[a.dataset.page]); });
    document.querySelectorAll(".nav-lesson").forEach(function (d) {
      var links = d.querySelectorAll("a[data-page]");
      d.classList.toggle("complete", links.length > 0 && Array.prototype.every.call(links, function (a) { return done[a.dataset.page]; }));
    });
    document.querySelectorAll(".lesson-count").forEach(function (el) {
      var ids = el.dataset.count.split(",");
      var n = ids.filter(function (p) { return done[p]; }).length;
      el.textContent = n + " / " + ids.length + " klaar";
    });
    var cont = document.getElementById("continue-btn");
    if (cont && count > 0) {
      var nextPage = allPages.find(function (p) { return !done[p]; });
      if (nextPage) { cont.href = nextPage; cont.textContent = "Ga verder waar je was"; }
      else { cont.textContent = "Alles afgerond 🎉"; }
    }
  }
  var doneBtn = document.getElementById("done-btn");
  if (doneBtn && pageId) {
    var paint = function () {
      doneBtn.classList.toggle("is-done", !!done[pageId]);
      doneBtn.querySelector(".label").textContent = done[pageId] ? "Klaar!" : "Markeer als klaar";
    };
    doneBtn.addEventListener("click", function () {
      if (done[pageId]) delete done[pageId]; else done[pageId] = true;
      store.set("m6-done", done); paint(); renderProgress();
    });
    paint();
  }
  renderProgress();

  // ---------- Task checkboxes (persist per page) ----------
  if (pageId) {
    var tasks = store.get("m6-tasks", {});
    document.querySelectorAll(".content input.task").forEach(function (cb, i) {
      var key = pageId + "#" + i;
      if (key in tasks) cb.checked = tasks[key];
      cb.addEventListener("change", function () { tasks[key] = cb.checked; store.set("m6-tasks", tasks); });
    });
  }

  // ---------- Copy buttons ----------
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.closest(".code-block").querySelector("code").innerText;
      var ok = function () {
        btn.textContent = "Gekopieerd ✓"; btn.classList.add("copied");
        setTimeout(function () { btn.textContent = "Kopieer"; btn.classList.remove("copied"); }, 1600);
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fallback);
      else fallback();
      function fallback() {
        var ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); ok(); } catch (e) {}
        ta.remove();
      }
    });
  });

  // ---------- TOC scrollspy ----------
  var tocLinks = document.querySelectorAll(".toc a");
  if (tocLinks.length && "IntersectionObserver" in window) {
    var map = {};
    tocLinks.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var visible = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) visible.add(e.target.id); else visible.delete(e.target.id); });
      var first = Array.prototype.find.call(document.querySelectorAll(".content h2[id], .content h3[id]"), function (h) { return visible.has(h.id); });
      if (first) tocLinks.forEach(function (a) { a.classList.toggle("current", a === map[first.id]); });
    }, { rootMargin: "-60px 0px -60% 0px" });
    Object.keys(map).forEach(function (id) { var h = document.getElementById(id); if (h) io.observe(h); });
  }

  // ---------- Search ----------
  var input = document.getElementById("search");
  var results = document.getElementById("search-results");
  var index = window.SEARCH_INDEX || [];
  var sel = -1;
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function highlight(s, terms) {
    var out = esc(s);
    terms.forEach(function (t) {
      out = out.replace(new RegExp("(" + esc(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi"), "<mark>$1</mark>");
    });
    return out;
  }
  function search(q) {
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) { results.hidden = true; return; }
    var hits = index.map(function (p) {
      var title = p.title.toLowerCase(), text = p.text.toLowerCase(), score = 0;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], inTitle = title.indexOf(t) >= 0, pos = text.indexOf(t);
        if (!inTitle && pos < 0) return null;
        score += (inTitle ? 10 : 0) + (pos >= 0 ? 1 : 0);
      }
      var p0 = Math.max(0, text.indexOf(terms[0]));
      var start = Math.max(0, p0 - 40);
      var snip = (start > 0 ? "…" : "") + p.text.slice(start, start + 120) + "…";
      return { p: p, score: score, snip: snip };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
    sel = -1;
    results.innerHTML = hits.length
      ? hits.map(function (h) {
          return '<a href="' + root + h.p.url + '"><small>' + esc(h.p.lesson) + "</small><strong>" + highlight(h.p.title, terms) +
            '</strong><div class="snip">' + highlight(h.snip, terms) + "</div></a>";
        }).join("")
      : '<div class="empty">Niets gevonden voor “' + esc(q) + "”</div>";
    results.hidden = false;
  }
  input.addEventListener("input", function () { search(input.value.trim()); });
  input.addEventListener("focus", function () { if (input.value.trim()) search(input.value.trim()); });
  input.addEventListener("keydown", function (e) {
    var items = results.querySelectorAll("a");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!items.length) return;
      sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach(function (a, i) { a.classList.toggle("sel", i === sel); });
    } else if (e.key === "Enter" && items.length) {
      window.location.href = items[Math.max(sel, 0)].href;
    } else if (e.key === "Escape") { results.hidden = true; input.blur(); }
  });
  document.addEventListener("click", function (e) { if (!e.target.closest(".search")) results.hidden = true; });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement.tagName !== "INPUT") {
      e.preventDefault(); if (window.matchMedia("(max-width: 860px)").matches) setNav(true); input.focus();
    }
  });
})();
