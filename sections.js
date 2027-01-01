/* جواهر في رسائل — الأقسام الجديدة (قصص الصحابة/الصحابيات/التابعين/التراجم/تفسير الأحلام/علامات الساعة)
   + أقسام مستقلة (العقيدة، الفقه، قصص القرآن، الطب النبوي)
   كل قسم بيقرا بياناته من ملف JSON لوحده، والملف بيتحمّل أول مرة يتفتح القسم بس. */
(function () {
  "use strict";

  var STORE = "jawaher:sections:";

  // تابات جوه «زاد المسلم» بعد «قصص الأنبياء»
  var KNOWLEDGE_TABS = [
    { key: "sahaba", label: "قصص الصحابة", file: "qisas-sahaba.json" },
    { key: "sahabiyyat", label: "قصص الصحابيات", file: "qisas-sahabiyyat.json" },
    { key: "tabiin", label: "قصص التابعين", file: "qisas-tabiin.json" },
    { key: "tarajim", label: "تراجم أهل العلم", file: "tarajim-ulama.json" }
  ];

  // أقسام مستقلة بشريط التنقل
  var PANELS = [
    { id: "qisasQuranSection", key: "qisas-quran", label: "قصص القرآن", file: "qisas-quran.json", after: "hadithSection" },
    { id: "aqeedahSection", key: "aqeedah", label: "العقيدة", file: "knowledge.json", pick: "aqeedah", after: "knowledgeSection" },
    { id: "fiqhSection", key: "fiqh", label: "الفقه", file: "knowledge.json", pick: "fiqh", extra: "fiqh/index.json", after: "aqeedahSection" },
    { id: "tibSection", key: "tib", label: "الطب النبوي", file: "tib-nabawi.json", after: "librarySection" },
    { id: "historyYearsSection", key: "history-years", label: "تاريخ الإسلام", file: "books/hist-years.json", custom: "years", after: "tibSection" },
    { id: "zakatSection", key: "zakat", label: "حاسبة الزكاة", file: "books/zakat-rules.json", custom: "zakat", after: "historyYearsSection" },
    { id: "istiqamaSection", key: "istiqama", label: "على حافة الاستقامة", placeholder: "سيتم رفع الكتاب قريبًا", after: "fiqhSection" }
  ];

  var cache = {};
  var current = null; // {key, data, index}

  function el(id) { return document.getElementById(id); }

  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; });
  }

  function precache(urls) {
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "precache", urls: urls });
      }
    } catch (e) {}
  }

  function loadJSON(path) {
    if (!cache[path]) {
      cache[path] = fetch(path, { cache: "no-cache" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).catch(function (e) {
        cache[path] = null;
        throw e;
      });
    }
    return cache[path];
  }

  function savedMark(key) {
    try {
      var raw = localStorage.getItem(STORE + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveMark(key, index, scrollTop) {
    try {
      localStorage.setItem(STORE + key, JSON.stringify({ index: index, top: scrollTop || 0, at: Date.now() }));
    } catch (e) {}
  }

  /* ============ لوحة القراءة ============ */

  function ensureReader() {
    var reader = el("secReader");
    if (reader) return reader;

    reader = node("div", "reader");
    reader.id = "secReader";
    reader.hidden = true;

    var sheet = node("div", "reader-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");

    var head = node("div", "reader-head");
    var close = node("button", "action-btn", "← رجوع");
    close.type = "button";
    close.addEventListener("click", closeReader);
    var idxBtn = node("button", "action-btn", "☰ الفهرس");
    idxBtn.type = "button";
    idxBtn.addEventListener("click", function () {
      el("secReaderIndex").classList.toggle("open");
    });
    var nav = node("div", "reader-nav");
    var prev = node("button", "action-btn", "السابق");
    prev.type = "button";
    prev.addEventListener("click", function () { step(-1); });
    var next = node("button", "action-btn", "التالي");
    next.type = "button";
    next.addEventListener("click", function () { step(1); });
    nav.append(prev, next);
    head.append(close, idxBtn, nav);

    var main = node("div", "reader-main");
    var aside = node("aside", "reader-index");
    aside.id = "secReaderIndex";
    var idxTitle = node("div", "reader-index-title", "الفهرس");
    idxTitle.id = "secReaderIndexTitle";
    var idxList = node("div", "reader-index-list");
    idxList.id = "secReaderIndexList";
    aside.append(idxTitle, idxList);

    var body = node("div", "reader-body");
    body.id = "secReaderBody";

    main.append(aside, body);
    sheet.append(head, main);
    reader.appendChild(sheet);
    document.body.appendChild(reader);

    body.addEventListener("scroll", function () {
      if (current) saveMark(current.key, current.index, body.scrollTop);
    }, { passive: true });

    document.addEventListener("keydown", function (e) {
      if (reader.hidden) return;
      if (e.key === "Escape") closeReader();
    });

    return reader;
  }

  function closeReader() {
    var reader = el("secReader");
    if (reader) reader.hidden = true;
    document.body.classList.remove("reader-open");
  }

  function openReader() {
    var reader = ensureReader();
    reader.hidden = false;
    document.body.classList.add("reader-open");
  }

  function step(delta) {
    if (!current) return;
    var items = current.data.items || [];
    var i = current.index + delta;
    if (i < 0 || i >= items.length) return;
    showItem(current.key, current.data, i);
  }

  function showItem(key, data, index) {
    var item = data.items[index];
    if (!item) return;
    ensureReader();
    current = { key: key, data: data, index: index };

    var body = el("secReaderBody");
    var inner = node("div", "reader-inner");

    inner.appendChild(node("h2", "knowledge-chapter-title", item.title));
    if (item.subtitle) inner.appendChild(node("p", "knowledge-subtitle", item.subtitle));

    if (item.note) {
      var noteBox = node("section", "knowledge-section");
      noteBox.appendChild(node("h3", "", "تنبيه"));
      noteBox.appendChild(node("p", "knowledge-paragraph", item.note));
      inner.appendChild(noteBox);
    }

    var sectionNodes = [];
    (item.sections || []).forEach(function (section) {
      var box = node("section", "knowledge-section");
      box.appendChild(node("h3", "", section.heading || ""));
      (section.paragraphs || []).forEach(function (p) {
        box.appendChild(node("p", "knowledge-paragraph", p));
      });
      inner.appendChild(box);
      sectionNodes.push(box);
    });

    if (item.evidences && item.evidences.length) {
      var ev = node("section", "knowledge-sources");
      ev.appendChild(node("h3", "", "مواضع النصوص"));
      var ul = node("ul");
      item.evidences.forEach(function (s) { ul.appendChild(node("li", "", s)); });
      ev.appendChild(ul);
      inner.appendChild(ev);
    }

    if (item.references && item.references.length) {
      var rf = node("section", "knowledge-references");
      rf.appendChild(node("h3", "", "المراجع"));
      var ul2 = node("ul");
      item.references.forEach(function (s) { ul2.appendChild(node("li", "", s)); });
      rf.appendChild(ul2);
      inner.appendChild(rf);
    }

    body.replaceChildren(inner);
    body.scrollTop = 0;

    // فهرس الفصول داخل الباب
    var list = el("secReaderIndexList");
    var title = el("secReaderIndexTitle");
    if (title) title.textContent = item.title;
    if (list) {
      list.replaceChildren();
      (item.sections || []).forEach(function (section, i) {
        var b = node("button", "reader-index-item", section.heading || "فصل " + arNum(i + 1));
        b.type = "button";
        b.addEventListener("click", function () {
          var target = sectionNodes[i];
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
          el("secReaderIndex").classList.remove("open");
          list.querySelectorAll(".reader-index-item").forEach(function (x) { x.classList.remove("active"); });
          b.classList.add("active");
        });
        list.appendChild(b);
      });
    }

    var prev = document.querySelector("#secReader .reader-nav .action-btn");
    var btns = document.querySelectorAll("#secReader .reader-nav .action-btn");
    if (btns.length === 2) {
      btns[0].hidden = index <= 0;
      btns[1].hidden = index >= (data.items.length - 1);
    }

    saveMark(key, index, 0);
    openReader();
  }

  /* ============ عرض شبكة الأبواب ============ */

  function renderGrid(container, key, data, opener) {
    container.replaceChildren();

    var head = node("h2", "knowledge-heading", data.title || "");
    container.appendChild(head);

    if (data.intro) container.appendChild(node("p", "knowledge-intro", data.intro));

    var mark = savedMark(key);
    if (mark && data.items && data.items[mark.index]) {
      var bar = node("div", "continue-reading");
      var b = node("button", "action-btn", "كمّل من حيث وقفت: " + data.items[mark.index].title);
      b.type = "button";
      b.addEventListener("click", function () { showItem(key, data, mark.index); });
      bar.appendChild(b);
      container.appendChild(bar);
    }

    var grid = node("div", "knowledge-grid");
    (data.items || []).forEach(function (item, index) {
      var card = node("button", "knowledge-item");
      card.type = "button";
      card.style.textAlign = "right";
      card.style.fontFamily = "inherit";
      card.appendChild(node("h3", "", item.title));
      if (item.subtitle) card.appendChild(node("p", "", item.subtitle));
      card.addEventListener("click", function () {
        if (opener && item.file && !item.sections) opener(key, item, index, data);
        else showItem(key, data, index);
      });
      grid.appendChild(card);
    });
    container.appendChild(grid);

    if (data.note) container.appendChild(node("p", "knowledge-note small", data.note));
  }

  /* ============ تابات «زاد المسلم» ============ */

  function buildKnowledgeTab(key, file) {
    var container = el("knowledgeContent");
    if (!container) return;
    container.replaceChildren(node("p", "knowledge-intro", "جارٍ التحميل…"));

    loadJSON(file).then(function (data) {
      precache([file]);
      var t = KNOWLEDGE_TABS.filter(function (x) { return x.key === key; })[0];
      registerSection(key, t ? t.label : "", data);
      renderGrid(container, key, data);
    }).catch(function () {
      container.replaceChildren();
      var head = node("h2", "knowledge-heading", "");
      var t = KNOWLEDGE_TABS.filter(function (x) { return x.key === key; })[0];
      head.textContent = t ? t.label : "";
      container.appendChild(head);
      container.appendChild(node("p", "knowledge-empty", "سيتم رفع هذا القسم قريبًا إن شاء الله."));
    });
  }

  function markActive(btn) {
    document.querySelectorAll(".knowledge-tab").forEach(function (b) { b.classList.remove("active"); });
    btn.classList.add("active");
  }

  function injectKnowledgeTabs() {
    var menu = document.querySelector(".knowledge-menu");
    if (!menu || menu.dataset.sectionsReady) return;
    menu.dataset.sectionsReady = "1";

    // شيل العقيدة والفقه من «زاد المسلم» — بقوا أقسام مستقلة
    menu.querySelectorAll(".knowledge-tab").forEach(function (b) {
      var tab = b.dataset.tab;
      if (tab === "fiqh" || tab === "aqeedah" || tab === "book") b.remove();
    });

    var prophets = menu.querySelector('.knowledge-tab[data-tab="prophets"]');
    var after = prophets || menu.firstElementChild;

    KNOWLEDGE_TABS.forEach(function (t) {
      var btn = node("button", "knowledge-tab", t.label);
      btn.type = "button";
      btn.dataset.tab = t.key;
      btn.addEventListener("click", function () {
        markActive(btn);
        buildKnowledgeTab(t.key, t.file);
      });
      if (after && after.parentNode === menu) {
        after.insertAdjacentElement("afterend", btn);
      } else {
        menu.appendChild(btn);
      }
      after = btn;
    });

    // «علامات الساعة» بعد «تفسير الأحلام» (اللي بيضيفه script.js)
    var saa = node("button", "knowledge-tab", "علامات الساعة");
    saa.type = "button";
    saa.dataset.tab = "saa";
    saa.addEventListener("click", function () {
      markActive(saa);
      buildKnowledgeTab("saa", "alamat-saa.json");
    });
    var dreams = menu.querySelector('.knowledge-tab[data-tab="dreams"]');
    if (dreams) dreams.insertAdjacentElement("afterend", saa);
    else if (after) after.insertAdjacentElement("afterend", saa);
    else menu.appendChild(saa);
  }

  /* ============ الأقسام المستقلة ============ */

  function buildPanel(panel) {
    var container = el(panel.id + "Content");
    if (!container) return;

    if (panel.placeholder) {
      container.replaceChildren();
      container.appendChild(node("h2", "knowledge-heading", panel.label));
      container.appendChild(node("p", "knowledge-empty", panel.placeholder));
      return;
    }
    container.replaceChildren(node("p", "knowledge-intro", "جارٍ التحميل…"));

    loadJSON(panel.file).then(function (raw) {
      var data = panel.pick ? raw[panel.pick] : raw;
      if (!data) throw new Error("no data");

      if (panel.extra) {
        return loadJSON(panel.extra).then(function (extra) {
          if (Array.isArray(extra) && Array.isArray(data.items)) {
            var known = {};
            data.items.forEach(function (it) { known[it.title] = true; });
            extra.forEach(function (it) {
              if (known[it.title]) return;
              data.items.push({ title: it.title, subtitle: it.subtitle, file: it.file, references: it.references });
            });
          }
          return data;
        });
      }
      return data;
    }).then(function (data) {
      var extra = [panel.file];
      if (panel.extra) extra.push(panel.extra);
      if (panel.extra && Array.isArray(data.items)) {
        data.items.forEach(function (it) { if (it.file) extra.push(it.file); });
      }
      precache(extra);
      if (panel.custom === "years") { buildYearsPanel(container, data); return; }
      if (panel.custom === "zakat") { buildZakatPanel(container, data); return; }
      registerSection(panel.key, panel.label, data);
      renderGrid(container, panel.key, data, openDeferredItem);
    }).catch(function () {
      container.replaceChildren();
      container.appendChild(node("h2", "knowledge-heading", panel.label));
      container.appendChild(node("p", "knowledge-empty", "تعذر تحميل القسم. جرّب تحديث الصفحة."));
    });
  }

  /* ============ «تاريخ الإسلام» — فلتر بالسنة الهجرية ============ */

  var YEARS_DATA = null;

  function yearLabel(n) { return "سنة " + arNum(n) + "هـ"; }

  function buildYearsPanel(container, data) {
    YEARS_DATA = data || { years: [] };
    container.replaceChildren();
    container.appendChild(node("h2", "knowledge-heading", data.title || "تاريخ الإسلام"));
    container.appendChild(node("p", "knowledge-intro", data.intro || ""));

    var controls = node("div", "year-filter");
    var input = document.createElement("input");
    input.type = "number";
    input.min = "1";
    input.max = "1000";
    input.placeholder = "اكتب السنة الهجرية… مثل ٦٥٦";
    input.className = "year-input";
    input.setAttribute("aria-label", "السنة الهجرية");

    var go = node("button", "action-btn", "اعرض حوادث السنة");
    go.type = "button";

    controls.append(input, go);

    var out = node("div", "year-results");

    // قايمة كل السنين مرتّبة بالعصور
    var eras = [
      { label: "الخلافة الراشدة", keys: ["hist-bakr", "hist-omar", "hist-othman", "hist-ali"] },
      { label: "الدولة الأموية", keys: ["hist-umawi2"] },
      { label: "الدولة العباسية", keys: ["hist-abbasid"] },
      { label: "بعد سقوط بغداد إلى ٧٦٨هـ", keys: ["hist-late"] }
    ];

    var eraBox = node("div", "year-eras");

    eras.forEach(function (era) {
      var years = {};
      (YEARS_DATA.years || []).forEach(function (x) {
        if (era.keys.indexOf(x.k) < 0) return;
        years[Number(x.y)] = true;
      });
      var list = Object.keys(years).map(Number).sort(function (a, b) { return a - b; });
      if (!list.length) return;

      var block = node("section", "year-era");
      var head = node("h3", "year-era-title", era.label);
      head.appendChild(node("span", "year-era-count", " — " + arNum(list.length) + " سنة (" + arNum(list[0]) + "–" + arNum(list[list.length - 1]) + "هـ)"));
      block.appendChild(head);

      var grid = node("div", "year-grid");
      list.forEach(function (y) {
        var b = node("button", "year-chip", arNum(y));
        b.type = "button";
        b.title = yearLabel(y);
        b.addEventListener("click", function () {
          input.value = y;
          renderYear(y);
          out.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        grid.appendChild(b);
      });
      block.appendChild(grid);
      eraBox.appendChild(block);
    });

    container.append(controls, eraBox, out);

    function renderYear(year) {
      var list = (YEARS_DATA.years || []).filter(function (x) { return Number(x.y) === Number(year); });
      out.replaceChildren();

      if (!list.length) {
        var near = (YEARS_DATA.years || [])
          .filter(function (x) { return Math.abs(Number(x.y) - Number(year)) <= 3; })
          .slice(0, 8);
        out.appendChild(node("p", "knowledge-note small", "مفيش أحداث مسجّلة لسنة " + arNum(year) + "هـ في «البداية والنهاية». أقرب السنوات:"));
        if (near.length) {
          var nb = node("div", "year-quick");
          near.forEach(function (x) {
            var b = node("button", "year-chip", arNum(x.y));
            b.type = "button";
            b.addEventListener("click", function () { input.value = x.y; renderYear(x.y); });
            nb.appendChild(b);
          });
          out.appendChild(nb);
        }
        return;
      }

      out.appendChild(node("h3", "knowledge-subheading", "حوادث " + yearLabel(year) + " — " + arNum(list.length) + " موضع"));

      var grid = node("div", "knowledge-grid");
      list.forEach(function (entry) {
        var period = HISTORY_LABELS[entry.k] || entry.k;
        var card = node("button", "knowledge-item");
        card.type = "button";
        card.style.textAlign = "right";
        card.style.fontFamily = "inherit";
        card.appendChild(node("h3", "", entry.h || yearLabel(entry.y)));
        card.appendChild(node("p", "", period + " — " + arNum(entry.n || 0) + " فقرة"));
        card.addEventListener("click", function () {
          if (window.openBook) window.openBook(entry.k, entry.i, 0);
        });
        grid.appendChild(card);
      });
      out.appendChild(grid);
    }

    go.addEventListener("click", function () { renderYear(input.value || 0); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); renderYear(input.value || 0); }
    });

    var start = (YEARS_DATA.years || []).filter(function (x) { return Number(x.y) >= 11; })[0] || (YEARS_DATA.years || [])[0];
    if (start) { input.value = start.y; renderYear(start.y); }
  }

  /* ============ حاسبة الزكاة ============ */

  function fmtNum(n) {
    var v = Number(n);
    if (!isFinite(v)) return "—";
    var rounded = Math.round(v * 100) / 100;
    return rounded.toLocaleString("ar-EG", { maximumFractionDigits: 2 });
  }

  function buildZakatPanel(container, data) {
    container.replaceChildren();
    container.appendChild(node("h2", "knowledge-heading", data.title || "حاسبة الزكاة"));
    container.appendChild(node("p", "knowledge-intro", data.intro || ""));

    var form = node("div", "zakat-form");

    function row(label, input) {
      var wrap = node("label", "zakat-row");
      wrap.appendChild(node("span", "zakat-label", label));
      wrap.appendChild(input);
      form.appendChild(wrap);
      return input;
    }

    var kind = document.createElement("select");
    kind.className = "zakat-input";
    [["cash", "نقود (ذهب وفضة وأوراق نقدية)"], ["trade", "عروض تجارة"], ["crops", "زروع وثمار"]].forEach(function (pair) {
      var opt = document.createElement("option");
      opt.value = pair[0];
      opt.textContent = pair[1];
      kind.appendChild(opt);
    });
    row("نوع المال", kind);

    var amount = document.createElement("input");
    amount.type = "number";
    amount.min = "0";
    amount.step = "any";
    amount.className = "zakat-input";
    amount.placeholder = "المبلغ";
    var amountRow = row("المبلغ / قيمة البضاعة", amount);

    var goldPrice = document.createElement("input");
    goldPrice.type = "number";
    goldPrice.min = "0";
    goldPrice.step = "any";
    goldPrice.className = "zakat-input";
    goldPrice.placeholder = "سعر جرام الذهب اليوم";
    var goldRow = row("سعر جرام الذهب", goldPrice);

    var silverPrice = document.createElement("input");
    silverPrice.type = "number";
    silverPrice.min = "0";
    silverPrice.step = "any";
    silverPrice.className = "zakat-input";
    silverPrice.placeholder = "سعر جرام الفضة اليوم";
    var silverRow = row("سعر جرام الفضة", silverPrice);

    var basis = document.createElement("select");
    basis.className = "zakat-input";
    [["silver", "نصاب الفضة (٥٩٥ جم) — الأحظ للفقراء"], ["gold", "نصاب الذهب (٨٥ جم)"], ["lower", "الأقل من النصابين"]].forEach(function (pair) {
      var opt = document.createElement("option");
      opt.value = pair[0];
      opt.textContent = pair[1];
      basis.appendChild(opt);
    });
    var basisRow = row("أي نصاب تحسب به", basis);

    var kg = document.createElement("input");
    kg.type = "number";
    kg.min = "0";
    kg.step = "any";
    kg.className = "zakat-input";
    kg.placeholder = "الكمية بالكيلو";
    var kgRow = row("كمية المحصول (كجم)", kg);

    var irrigation = document.createElement("select");
    irrigation.className = "zakat-input";
    [["rain", "سقي بماء السماء (العشر)"], ["cost", "سقي بمؤونة وتكلفة (نصف العشر)"]].forEach(function (pair) {
      var opt = document.createElement("option");
      opt.value = pair[0];
      opt.textContent = pair[1];
      irrigation.appendChild(opt);
    });
    var irrRow = row("طريقة السقي", irrigation);

    var go = node("button", "action-btn zakat-go", "احسب الزكاة");
    go.type = "button";
    form.appendChild(go);

    var out = node("div", "zakat-result");
    out.setAttribute("aria-live", "polite");

    container.append(form, out);

    function syncRows() {
      var v = kind.value;
      amountRow.hidden = v === "crops";
      goldRow.hidden = v === "crops";
      silverRow.hidden = v === "crops";
      basisRow.hidden = v === "crops";
      kgRow.hidden = v !== "crops";
      irrRow.hidden = v !== "crops";
    }
    kind.addEventListener("change", syncRows);
    syncRows();

    function calculate() {
      out.replaceChildren();
      var v = kind.value;

      if (v === "crops") {
        var k = Number(kg.value || 0);
        var nisabKg = Number(data.cropsNisabKg || 653);
        var sa = Number(data.cropsNisabSa || 300);
        var ratio = irrigation.value === "cost" ? 0.05 : 0.1;
        out.appendChild(node("p", "zakat-line", "النصاب: " + arNum(sa) + " صاعًا ≈ " + fmtNum(nisabKg) + " كجم"));
        if (k < nisabKg) {
          out.appendChild(node("p", "zakat-line zakat-no", "المحصول أقل من النصاب، فمفيش زكاة."));
          return;
        }
        out.appendChild(node("p", "zakat-line zakat-yes", "المحصول بلغ النصاب."));
        out.appendChild(node("p", "zakat-line zakat-amount", "الواجب: " + fmtNum(k * ratio) + " كجم (" + (irrigation.value === "cost" ? "نصف العشر" : "العشر") + ")"));
        return;
      }

      var m = Number(amount.value || 0);
      var gp = Number(goldPrice.value || 0);
      var sp = Number(silverPrice.value || 0);
      var nisabGold = gp > 0 ? gp * Number(data.goldNisabGrams || 85) : 0;
      var nisabSilver = sp > 0 ? sp * Number(data.silverNisabGrams || 595) : 0;

      var chosen = 0;
      if (basis.value === "gold") chosen = nisabGold;
      else if (basis.value === "silver") chosen = nisabSilver;
      else {
        var list = [nisabGold, nisabSilver].filter(function (x) { return x > 0; });
        chosen = list.length ? Math.min.apply(null, list) : 0;
      }

      if (!chosen) {
        out.appendChild(node("p", "zakat-line zakat-no", "اكتب سعر جرام الذهب أو الفضة الأول عشان نحدد النصاب."));
        return;
      }

      out.appendChild(node("p", "zakat-line", "النصاب المحسوب: " + fmtNum(chosen)));
      if (m < chosen) {
        out.appendChild(node("p", "zakat-line zakat-no", "مالك أقل من النصاب، فمفيش زكاة."));
        return;
      }
      out.appendChild(node("p", "zakat-line zakat-yes", "مالك بلغ النصاب."));
      out.appendChild(node("p", "zakat-line zakat-amount", "الواجب: " + fmtNum(m * Number(data.rate || 0.025)) + " (ربع العشر = ٢٫٥٪)"));
    }

    go.addEventListener("click", calculate);
    form.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); calculate(); }
    });

    if (data.texts && data.texts.length) {
      var box = node("section", "knowledge-sources");
      box.appendChild(node("h3", "", "الأصل والنصاب"));
      var ul = node("ul");
      data.texts.forEach(function (t) {
        var li = node("li");
        li.appendChild(node("strong", "", t.h + ": "));
        li.appendChild(document.createTextNode(t.t + " "));
        li.appendChild(node("span", "small", "[" + t.ref + "]"));
        ul.appendChild(li);
      });
      box.appendChild(ul);
      container.appendChild(box);
    }

    if (data.notes && data.notes.length) {
      var nb = node("section", "knowledge-references");
      nb.appendChild(node("h3", "", "تنبيهات"));
      var nul = node("ul");
      data.notes.forEach(function (t) { nul.appendChild(node("li", "", t)); });
      nb.appendChild(nul);
      container.appendChild(nb);
    }
  }

  // أسماء الفترات زي ما هي في التاريخ الإسلامي
  var HISTORY_LABELS = {
    "hist-pre": "ما قبل الهجرة",
    "hist-bakr": "خلافة أبي بكر",
    "hist-omar": "خلافة عمر",
    "hist-othman": "خلافة عثمان",
    "hist-ali": "خلافة علي",
    "hist-umawi2": "الدولة الأموية",
    "hist-abbasid": "الدولة العباسية",
    "hist-late": "بعد سقوط بغداد إلى ٧٦٨هـ"
  };

  // باب الفقه اللي في ملف منفصل
  function openDeferredItem(key, item, index, data) {
    var container = el("secReaderBody");
    openReader();
    container.replaceChildren(node("p", "knowledge-intro", "جارٍ تحميل «" + item.title + "»…"));
    loadJSON(item.file).then(function (ch) {
      item.sections = ch.sections || [];
      item.evidences = ch.evidences || [];
      item.references = ch.references || [];
      if (!item.subtitle && ch.subtitle) item.subtitle = ch.subtitle;
      showItem(key, data, index);
    }).catch(function () {
      container.replaceChildren(node("p", "knowledge-empty", "تعذر تحميل الباب. جرّب تاني."));
    });
  }

  function injectPanels() {
    var nav = document.querySelector("header nav");
    if (!nav) return;

    PANELS.forEach(function (panel) {
      if (el(panel.id)) return;

      var section = node("section", "panel knowledge-panel");
      section.id = panel.id;
      section.hidden = true;
      var title = node("h2", "section-title", panel.label);
      var content = node("div", "knowledge-content");
      content.id = panel.id + "Content";
      section.append(title, content);

      var anchor = el("knowledgeSection");
      if (anchor && anchor.parentNode) {
        anchor.parentNode.insertBefore(section, anchor.nextSibling);
      } else {
        document.querySelector("main").appendChild(section);
      }

      var btn = node("button", "nav-btn nav-extra", panel.label);
      btn.type = "button";
      btn.dataset.target = panel.id;
      btn.addEventListener("click", function () {
        if (window.showSiteSection) window.showSiteSection(panel.id);
        else if (window.scrollToSection) window.scrollToSection(panel.id);
      });

      var afterBtn = nav.querySelector('.nav-btn[data-target="' + panel.after + '"]');
      if (afterBtn) afterBtn.insertAdjacentElement("afterend", btn);
      else nav.appendChild(btn);

      if (typeof SITE_SECTIONS !== "undefined" && SITE_SECTIONS.indexOf(panel.id) < 0) {
        SITE_SECTIONS.push(panel.id);
      }

      // الفهرس الجانبي في الديسكتوب
      var sidebar = document.querySelector(".index-side .index-list, .index-side");
      var anchorItem = sidebar && sidebar.querySelector('.index-item[data-target="' + panel.after + '"]');
      if (sidebar && anchorItem) {
        var item = node("button", "index-item", panel.label);
        item.type = "button";
        item.dataset.target = panel.id;
        item.addEventListener("click", function () {
          if (window.showSiteSection) window.showSiteSection(panel.id);
        });
        anchorItem.insertAdjacentElement("afterend", item);
      }
    });
  }

  // تسجيل بيانات القسم في فهرس البحث الشامل بعد ما تتحمّل
  function registerSection(key, label, data) {
    if (!data) return;
    cache[key] = data;
    window.__jawaherSections = window.__jawaherSections || {};
    window.__jawaherSections[key] = { label: label || "", data: data };
    if (window.__resetSiteSearch) window.__resetSiteSearch();
  }

  // البحث الشامل بيفتح نتيجة من الأقسام الجديدة عن طريق الدالة دي
  window.__openSectionItem = function (key, index) {
    var data = cache[key];
    if (!data || !data.items || !data.items[index]) return;
    var item = data.items[index];
    if (item.file && !item.sections) { openDeferredItem(key, item, index, data); return; }
    showItem(key, data, index);
    openReader();
  };

  // تحميل بيانات كل الأقسام في الخلفية أول ما المستخدم يفتح البحث الشامل
  window.__prefetchSections = function () {
    if (window.__prefetchStarted) return;
    window.__prefetchStarted = true;
    var files = KNOWLEDGE_TABS.map(function (t) { return { key: t.key, label: t.label, file: t.file }; })
      .concat([{ key: "saa", label: "علامات الساعة", file: "alamat-saa.json" }])
      .concat(PANELS.filter(function (p) { return !p.placeholder; })
        .map(function (p) { return { key: p.key, label: p.label, file: p.file, pick: p.pick }; }));
    files.forEach(function (f) {
      if (window.__jawaherSections && window.__jawaherSections[f.key]) return;
      loadJSON(f.file).then(function (raw) {
        var data = f.pick ? raw[f.pick] : raw;
        if (data && data.items) registerSection(f.key, f.label, data);
      }).catch(function () {});
    });
  };

  function init() {
    injectKnowledgeTabs();
    injectPanels();

    PANELS.forEach(function (panel) {
      // البيانات بتتحمّل أول ما القسم يتفتح
      var btn = document.querySelector('.nav-btn[data-target="' + panel.id + '"]');
      if (btn) {
        btn.addEventListener("click", function () {
          if (el(panel.id + "Content").dataset.loaded) return;
          el(panel.id + "Content").dataset.loaded = "1";
          buildPanel(panel);
        });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
