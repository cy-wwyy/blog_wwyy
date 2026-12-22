from app.core.markdown import render_markdown


def test_mermaid_fence_renders_container() -> None:
    html = render_markdown("```mermaid\ngraph TD\nA-->B\n```")
    assert '<div class="mermaid">' in html
    assert "graph TD" in html
    assert "A--&gt;B" in html
    assert "codeblock" not in html


def test_math_inline_and_block() -> None:
    html = render_markdown(r"质能方程 $E=mc^2$ 很好")
    assert '<span class="math inline">E=mc^2</span>' in html
    block = render_markdown("$$\n\\int_0^1 x^2 dx\n$$")
    assert '<div class="math block">' in block
    assert "\\int_0^1 x^2 dx" in block


def test_video_and_link_embeds() -> None:
    bilibili = render_markdown("https://www.bilibili.com/video/BV1xx411c7mD")
    assert 'class="video-embed"' in bilibili
    assert "player.bilibili.com/player.html?bvid=BV1xx411c7mD" in bilibili
    assert "iframe" in bilibili

    youtube = render_markdown("https://youtu.be/dQw4w9WgXcQ")
    assert "youtube.com/embed/dQw4w9WgXcQ" in youtube

    native = render_markdown("https://example.com/clip.mp4")
    assert '<video controls=""' in native
    assert 'src="https://example.com/clip.mp4"' in native

    link_card = render_markdown("https://example.com/some-article")
    assert '<div class="link-embed">' in link_card
    assert '<span class="link-embed__host">example.com</span>' in link_card
    assert "https://example.com/some-article" in link_card

    fence = render_markdown("```embed\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ\n```")
    assert "youtube.com/embed/dQw4w9WgXcQ" in fence

    # Explicit labelled links are not turned into link cards.
    normal = render_markdown("[文字](https://example.com/some-article)")
    assert "link-embed" not in normal
    assert "<p><a href=\"https://example.com/some-article\"" in normal


def test_embeds_do_not_allow_script_urls() -> None:
    html = render_markdown("[x](javascript:alert(1))")
    assert 'href="javascript:' not in html
    assert "video-embed" not in html
    assert "link-embed" not in html
