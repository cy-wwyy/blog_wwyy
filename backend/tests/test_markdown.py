from app.core.markdown import make_excerpt, reading_minutes, render_markdown


def test_render_markdown_renders_heading_ids_and_codeblock() -> None:
    html = render_markdown(
        "## 平台正在吞噬你的文字\n\n```python\ndef hi():\n    return 'ok'\n```\n"
    )
    assert '<h2 id="平台正在吞噬你的文字">平台正在吞噬你的文字</h2>' in html
    assert 'class="codeblock"' in html
    assert 'data-lang="python"' in html
    assert 'class="ln"' in html
    assert 'class="k"' in html


def test_render_markdown_keeps_open_spans_balanced_across_lines() -> None:
    html = render_markdown("```python\nx = 'a'\ny = 'b'\n```")
    assert html.count('<span class="ln">') == 2
    assert html.count("<span") == html.count("</span>")


def test_render_markdown_sanitizes_unsafe_html_and_links() -> None:
    html = render_markdown(
        '<script>alert(1)</script>\n\n[ok](https://example.com) [bad](javascript:alert(1))\n\n'
        '<img src="x" onerror="alert(1)">'
    )
    assert "<script" not in html
    assert "&lt;script&gt;" in html
    assert "<img" not in html
    assert 'target="_blank"' in html
    assert 'rel="noopener noreferrer"' in html
    assert 'href="javascript' not in html


def test_render_markdown_tables_tasklists_and_footnotes() -> None:
    html = render_markdown(
        "| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n\nNote[^1]\n\n[^1]: foot"
    )
    assert "<table>" in html
    assert 'class="task-list-item-checkbox"' in html
    assert "footnote" in html


def test_excerpt_and_reading_minutes() -> None:
    content = "# 标题\n\n这是一段 **正文**，包含 [链接](https://example.com) 和 `代码`。"
    excerpt = make_excerpt(content, 12)
    assert excerpt.endswith("…")
    assert "**" not in excerpt
    assert reading_minutes("字" * 1000) == 3
    assert reading_minutes("") == 1
