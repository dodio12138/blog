"""双语文章：一种语言一个文件，看起来是一篇。

写法：在其中一篇的开头加一行，写另一个版本的文件名（同一个文件夹里）：

    translation: GivingUpFilmSimulationZH.md

其余自动生成：标题下和顶栏的语言开关、文章列表里合成一条、给搜索引擎的语言标记。
另外把所有文章写成一份 posts.json，主页桌面上的兔子靠它播报新文章。
标题里有汉字的算中文，另一篇算英文。切换时的动作在 docs/javascripts/bilingual.js。
"""

import json
import re
from html import escape
from pathlib import Path
from posixpath import dirname, join

from mkdocs.exceptions import PluginError
from mkdocs.plugins import event_priority
from mkdocs.utils import get_relative_url

NAMES = {"zh": "中文", "en": "English"}
CODES = {"zh": "zh-Hans", "en": "en"}

# 画面出来之前就定好列表显示哪种语言，免得闪一下
EARLY = (
    "<script>try{document.documentElement.dataset.read="
    'localStorage.getItem("blog-lang")||"en"}catch(e){}</script>'
)

pairs = {}
posts = []


def language(page):
    return "zh" if re.search(r"[\u4e00-\u9fff]", str(page.meta.get("title", ""))) else "en"


# 博客插件在 on_nav 里才把文章放回文件表，要排在它（-50）后面
@event_priority(-100)
def on_nav(nav, *, config, files):
    """两篇互相认得，只写一边也行"""
    pairs.clear()
    posts[:] = [
        file.page for file in files.documentation_pages()
        if getattr(getattr(file.page, "config", None), "date", None) and not file.page.config.draft
    ]
    for file in files.documentation_pages():
        name = file.page and file.page.meta.get("translation")
        if not name:
            continue
        other = files.get_file_from_path(join(dirname(file.src_uri), name))
        if not other or not other.page:
            raise PluginError(f"{file.src_uri}：找不到 translation 写的 {name}")
        if language(file.page) == language(other.page):
            raise PluginError(f"{file.src_uri} 和 {name} 看起来是同一种语言")
        pairs[file.src_uri] = other.page
        pairs[other.src_uri] = file.page


# 列表的摘要由博客插件在同一步里生成（-100），也要排在它后面
@event_priority(-110)
def on_page_context(context, *, page, config, nav):
    """列表里两条都留着，各带上另一种语言的标题；显示哪条由 extra.css 决定"""
    for excerpt in context.get("posts") or []:
        other = pairs.get(excerpt.file.src_uri)
        if not other:
            continue
        lang = language(other)
        link = get_relative_url(other.url, page.url)
        alt = (
            f'<p class="post-alt post-alt--{lang}" lang="{CODES[lang]}">'
            f'<a href="{link}" data-lang="{lang}">{escape(other.meta["title"])}</a></p>'
        )
        excerpt.content = excerpt.content.replace("</h2>", "</h2>" + alt, 1)
    return context


def on_post_page(output, *, page, config):
    if "post-alt--" in output:
        output = output.replace("</head>", EARLY + "</head>", 1)

    other = pairs.get(page.file.src_uri)
    if not other:
        return output

    here = {language(page): page, language(other): other}
    lang = language(page)
    links = {k: get_relative_url(p.url, page.url) for k, p in here.items()}

    def item(key):
        if key == lang:
            return f'<span aria-current="true">{NAMES[key]}</span>'
        return (
            f'<a href="{links[key]}" lang="{CODES[key]}" hreflang="{CODES[key]}" '
            f'data-lang="{key}">{NAMES[key]}</a>'
        )

    switch = (
        '<nav class="lang-switch" aria-label="Language">'
        f'{item("zh")}<i aria-hidden="true">/</i>{item("en")}</nav>'
    )
    top = item(language(other)).replace("<a ", '<a class="lang-top" ', 1)
    # rel 末尾的空格是故意的：主题会把 rel="alternate" 当成另一种语言的整站，
    # 去取站点地图，还会抢走开关的点击。多个空格它就认不出，搜索引擎照样认
    alternates = "".join(
        f'<link rel="alternate " hreflang="{CODES[k]}" href="{p.canonical_url}">'
        for k, p in here.items()
    )

    output = output.replace("</head>", alternates + "</head>", 1)
    output = output.replace("</h1>", "</h1>" + switch, 1)
    output = re.sub(r"</nav>(\s*</header>)", lambda m: top + m[0], output, count=1)
    return re.sub(r'<html lang="[^"]*"', f'<html lang="{CODES[lang]}"', output, count=1)


def on_post_build(*, config):
    """posts.json：一篇一条，新的在前，每种语言各有标题和地址"""
    items = {}
    for page in posts:
        other = pairs.get(page.file.src_uri)
        key = min(page.file.src_uri, other.file.src_uri) if other else page.file.src_uri
        item = items.setdefault(key, {"date": page.config.date.created.strftime("%Y-%m-%d")})
        item[language(page)] = {"title": page.meta["title"], "url": page.canonical_url}
    data = sorted(items.values(), key=lambda item: item["date"], reverse=True)
    Path(config.site_dir, "posts.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8"
    )
