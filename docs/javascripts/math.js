// 只在有公式的页面加载 KaTeX，其他页面不多下载东西。
// document$ 是主题的「页面好了」信号，切换语言换掉正文后也会再来一次。
(function () {
  const base = "https://cdn.jsdelivr.net/npm/katex@0.19.4/dist/";
  let loading = false;

  function draw() {
    document.querySelectorAll(".arithmatex:not(:has(.katex))").forEach(function (node) {
      // 内容是 \( … \) 或 \[ … \]，去掉外面的定界符
      const tex = node.textContent.trim();
      katex.render(tex.slice(2, -2), node, {
        displayMode: tex.startsWith("\\["),
        throwOnError: false
      });
    });
  }

  document$.subscribe(function () {
    if (window.katex) return draw();
    if (loading || !document.querySelector(".arithmatex")) return;
    loading = true;

    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = base + "katex.min.css";
    document.head.appendChild(css);

    const js = document.createElement("script");
    js.src = base + "katex.min.js";
    js.onload = draw;
    document.head.appendChild(js);
  });
})();
