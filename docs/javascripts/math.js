// 只在有公式的页面加载 KaTeX，其他页面不多下载东西
(function () {
  const nodes = document.querySelectorAll(".arithmatex");
  if (!nodes.length) return;

  const base = "https://cdn.jsdelivr.net/npm/katex@0.19.4/dist/";

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = base + "katex.min.css";
  document.head.appendChild(css);

  const js = document.createElement("script");
  js.src = base + "katex.min.js";
  js.onload = function () {
    nodes.forEach(function (node) {
      // 内容是 \( … \) 或 \[ … \]，去掉外面的定界符
      const tex = node.textContent.trim();
      katex.render(tex.slice(2, -2), node, {
        displayMode: tex.startsWith("\\["),
        throwOnError: false
      });
    });
  };
  document.head.appendChild(js);
})();
