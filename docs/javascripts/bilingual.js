// 双语文章的开关：当场换成另一种语言，停在原来读到的地方。
// 取不到另一篇时就是普通链接，照常打开。开关本身由 hooks/bilingual.py 生成。
(function () {
  const KEY = "blog-lang";
  // 换掉的几块：顶栏的标题、正文连同目录、跳到正文的链接、顶栏的开关
  const PARTS = ["[data-md-component=header-topic]", "[data-md-component=container]", "[data-md-component=skip]", ".lang-top"];
  const pages = new Map();

  function remember(lang) {
    try { localStorage.setItem(KEY, lang); } catch (e) { /* 存不了就只在这一页有效 */ }
  }

  function load(url) {
    if (!pages.has(url)) {
      const page = fetch(url).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      });
      page.catch(function () { pages.delete(url); });
      pages.set(url, page);
    }
    return pages.get(url);
  }

  // 读到第几个标题、在这一节的几成处。两种语言的标题一一对应
  function marks() {
    const article = document.querySelector(".md-content__inner");
    const tops = [...article.querySelectorAll("h1, h2, h3")].map(function (h) { return h.getBoundingClientRect().top; });
    tops.push(article.getBoundingClientRect().bottom);
    return tops;
  }

  const line = function () { return document.querySelector(".md-header").getBoundingClientRect().bottom + 24; };

  function where() {
    const tops = marks(), y = line();
    let i = -1;
    while (i + 2 < tops.length && tops[i + 1] <= y) i++;
    return i < 0 ? null : { i: i, count: tops.length, part: (y - tops[i]) / (tops[i + 1] - tops[i]) };
  }

  function back(place) {
    if (!place) return;
    const tops = marks();
    if (tops.length !== place.count) return;
    const y = tops[place.i] + (tops[place.i + 1] - tops[place.i]) * place.part;
    window.scrollBy({ top: y - line(), behavior: "instant" });
  }

  function show(html, url) {
    const next = new DOMParser().parseFromString(html, "text/html");
    const place = where();
    // 地址先换，新内容里的相对链接才对得上
    history.replaceState(history.state, "", url);
    PARTS.forEach(function (part) {
      const a = document.querySelector(part), b = next.querySelector(part);
      if (a && b) a.replaceWith(b);
    });
    document.title = next.title;
    document.documentElement.lang = next.documentElement.lang;
    const old = document.querySelector("link[rel=canonical]"), now = next.querySelector("link[rel=canonical]");
    if (old && now) old.href = now.href;
    // 主题靠它重新接上目录高亮这些；公式也听它
    document$.next(document);
    back(place);
  }

  document.addEventListener("click", function (event) {
    const link = event.target.closest("a[data-lang]");
    if (!link) return;
    remember(link.dataset.lang);
    if (!link.matches(".lang-switch a, .lang-top")) return;
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    const url = link.href, spot = link.matches(".lang-top") ? ".lang-top" : ".lang-switch a";
    load(url).then(function (html) {
      const run = function () {
        show(html, url);
        document.querySelector(spot).focus({ preventScroll: true });
      };
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (document.startViewTransition && !still) document.startViewTransition(run);
      else run();
    }).catch(function () { location.href = url; });
  });

  // 手指或鼠标刚碰到就先取，点下去不用等
  ["pointerover", "focusin"].forEach(function (type) {
    document.addEventListener(type, function (event) {
      const link = event.target.closest(".lang-switch a, .lang-top");
      if (link) load(link.href).catch(function () {});
    });
  });

  // 从文章退回列表时，列表跟着刚选的语言
  window.addEventListener("pageshow", function () {
    if (!("read" in document.documentElement.dataset)) return;
    try { document.documentElement.dataset.read = localStorage.getItem(KEY) || "en"; } catch (e) { /* 同上 */ }
  });
})();
