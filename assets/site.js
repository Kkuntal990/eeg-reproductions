(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var norm = function (s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); };
  var words = function (s) { return norm(s).split(/\s+/).filter(Boolean); };
  var hit = function (text, ws) { return ws.every(function (w) { return text.indexOf(w) >= 0; }); };
  var setUrl = function (p) { try { var q = p.toString(); history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash); } catch (e) {} };

  // Open the claim or finding a link points to.
  function openTarget() {
    var id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id);
    if (!el) return;
    if (el.hidden) { var all = $('.chip[data-f="all"]'); if (all) all.click(); var q = $("#claim-q"); if (q && q.value) { q.value = ""; q.dispatchEvent(new Event("input")); } }
    if (el.tagName === "DETAILS") el.open = true;
    el.scrollIntoView();
  }
  addEventListener("hashchange", openTarget);

  // Chips and text search over a list on a paper or run page.
  $$("[data-list]").forEach(function (box) {
    var items = $$("[data-tags]", box), chips = $$(".chip[data-f]", box), q = $("input[type=search]", box), n = $("[data-n]", box), f = "all";
    var text = items.map(function (i) { return norm(i.textContent); });
    function run() {
      var ws = q ? words(q.value) : [], k = 0;
      items.forEach(function (i, x) { var ok = (f === "all" || (" " + i.dataset.tags + " ").indexOf(" " + f + " ") >= 0) && hit(text[x], ws); i.hidden = !ok; if (ok) k++; });
      if (n) n.textContent = k + " of " + items.length + " " + box.dataset.list;
    }
    chips.forEach(function (c) { c.addEventListener("click", function () { f = c.dataset.f; chips.forEach(function (d) { d.setAttribute("aria-pressed", d === c); }); run(); }); });
    if (q) q.addEventListener("input", run);
    var ex = $("[data-expand]", box);
    if (ex) ex.addEventListener("click", function () { var open = ex.dataset.expand === "open"; items.forEach(function (i) { if (!i.hidden) i.open = open; }); ex.dataset.expand = open ? "close" : "open"; ex.textContent = open ? "Close all" : "Open all"; });
    run();
  });

  // Registry of papers.
  var reg = $("#registry");
  if (reg) {
    var rows = $$(".paper", reg), rq = $("#q"), sort = $("#sort"), list = $("#papers"), boxes = $$(".rail input", reg);
    var p0 = new URLSearchParams(location.search);
    rq.value = p0.get("q") || ""; if (p0.get("sort")) sort.value = p0.get("sort"); if (!sort.value) sort.selectedIndex = 0;
    boxes.forEach(function (b) { b.checked = p0.getAll(b.name).indexOf(b.value) >= 0; });
    var txt = rows.map(function (r) { return norm(r.textContent + " " + r.dataset.text); });
    var apply = function () {
      var ws = words(rq.value), g = {}, p = new URLSearchParams(), k = 0;
      boxes.forEach(function (b) { if (b.checked) { (g[b.name] = g[b.name] || []).push(b.value); p.append(b.name, b.value); } });
      rows.forEach(function (r, i) {
        var ok = hit(txt[i], ws) && Object.keys(g).every(function (n) { var t = r.dataset[n].split("|"); return g[n].some(function (v) { return t.indexOf(v) >= 0; }); });
        r.hidden = !ok; if (ok) k++;
      });
      if (rq.value) p.set("q", rq.value); if (sort.selectedIndex) p.set("sort", sort.value);
      $("#n").textContent = k + (k === 1 ? " paper" : " papers"); $("#none").hidden = k > 0; $("#clear").hidden = !p.toString(); setUrl(p);
    };
    var order = function () {
      var s = sort.value;
      rows.slice().sort(function (a, b) { return s === "year" ? b.dataset.year - a.dataset.year : s === "split" ? b.dataset.split - a.dataset.split : s === "name" ? a.dataset.name.localeCompare(b.dataset.name) : a.dataset.i - b.dataset.i; }).forEach(function (r) { list.appendChild(r); });
    };
    rq.addEventListener("input", apply); boxes.forEach(function (b) { b.addEventListener("change", apply); });
    sort.addEventListener("change", function () { order(); apply(); });
    $("#clear").addEventListener("click", function () { rq.value = ""; sort.selectedIndex = 0; boxes.forEach(function (b) { b.checked = false; }); order(); apply(); });
    // Filters: always shown on wide screens; closed on phones until the reader opens them, and that choice is kept.
    var rail = $(".rail"), wide = matchMedia("(min-width: 901px)"), keep = "0";
    try { keep = sessionStorage.getItem("filters") || "0"; } catch (e) {}
    var fit = function () { rail.open = wide.matches || keep === "1"; };
    $("summary", rail).addEventListener("click", function () { keep = rail.open ? "0" : "1"; try { sessionStorage.setItem("filters", keep); } catch (e) {} });
    wide.addEventListener("change", fit); fit();
    order(); apply();
  }

  // Search over every claim. window.CLAIMS = {papers:[[slug,label]], claims:[[paper, arm, outcome, id, statement]]}
  var cs = $("#claimsearch");
  if (cs && window.CLAIMS) {
    var D = window.CLAIMS, NAMES = { r: "Reproduced", p: "Partially reproduced", n: "Not reproduced", b: "Blocked" }, ARMS = { "encore": "Encore", "eeg-v2": "EEG v2" };
    var f1 = { q: $("#q"), agent: $("#agent"), outcome: $("#outcome"), paper: $("#paper") }, show = 40, out = $("#hits"), more = $("#more");
    var u = new URLSearchParams(location.search);
    Object.keys(f1).forEach(function (k) { if (u.get(k)) f1[k].value = u.get(k); if (f1[k].tagName === "SELECT" && f1[k].selectedIndex < 0) f1[k].selectedIndex = 0; });
    var idx = D.claims.map(function (c) { return norm(c[4] + " " + c[3] + " " + D.papers[c[0]][1]); });
    var draw = function () {
      var ws = words(f1.q.value), a = f1.agent.value, o = f1.outcome.value, pp = f1.paper.value, p = new URLSearchParams();
      Object.keys(f1).forEach(function (k) { if (f1[k].value) p.set(k, f1[k].value); }); setUrl(p);
      var m = D.claims.filter(function (c, i) { return (!a || c[1] === a) && (!o || c[2] === o) && (!pp || D.papers[c[0]][0] === pp) && hit(idx[i], ws); });
      $("#n").textContent = m.length + (m.length === 1 ? " claim" : " claims"); out.textContent = "";
      m.slice(0, show).forEach(function (c) {
        var row = document.createElement("div"), lab = document.createElement("span"), d = document.createElement("div"), t = document.createElement("a"), s = document.createElement("p");
        row.className = "hit"; lab.innerHTML = $("#g-" + c[2]).innerHTML;
        t.href = "../papers/" + D.papers[c[0]][0] + "/" + c[1] + "/index.html#claim-" + encodeURIComponent(c[3]); t.textContent = c[4];
        s.className = "small soft"; s.textContent = D.papers[c[0]][1] + ", tested by " + ARMS[c[1]];
        d.appendChild(t); d.appendChild(s); row.appendChild(lab); row.appendChild(d); out.appendChild(row);
      });
      more.hidden = m.length <= show;
    };
    Object.keys(f1).forEach(function (k) { f1[k].addEventListener(k === "q" ? "input" : "change", function () { show = 40; draw(); }); });
    more.addEventListener("click", function () { show += 80; draw(); });
    draw();
  }
  openTarget();
})();
