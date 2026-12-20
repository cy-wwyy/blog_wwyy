"""Markdown rendering pipeline: markdown-it-py + plugins, Pygments code blocks, nh3 sanitizing."""

from __future__ import annotations

import html as html_lib
import re
from typing import Any, cast

import nh3
from markdown_it import MarkdownIt
from markdown_it.rules_inline import StateInline
from markdown_it.token import Token
from mdit_py_plugins.container import container_plugin
from mdit_py_plugins.deflist import deflist_plugin
from mdit_py_plugins.footnote import footnote_plugin
from mdit_py_plugins.front_matter import front_matter_plugin
from mdit_py_plugins.tasklists import tasklists_plugin
from pygments import highlight as pygments_highlight
from pygments.formatters.html import HtmlFormatter
from pygments.lexers import get_lexer_by_name
from pygments.lexers.special import TextLexer
from pygments.util import ClassNotFound

ALLOWED_TAGS = {
    "a",
    "blockquote",
    "br",
    "code",
    "dd",
    "del",
    "div",
    "dl",
    "dt",
    "em",
    "figure",
    "figcaption",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "img",
    "input",
    "li",
    "mark",
    "ol",
    "p",
    "pre",
    "s",
    "section",
    "span",
    "strong",
    "sub",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
}

ALLOWED_ATTRIBUTES: dict[str, set[str]] = {
    "*": {"class", "id"},
    "a": {"href", "title", "target", "rel"},
    "img": {"src", "alt", "title", "loading"},
    "input": {"type", "checked", "disabled", "class"},
    "div": {"data-lang"},
    "ol": {"start"},
    "th": {"align", "colspan", "rowspan"},
    "td": {"align", "colspan", "rowspan"},
}

_TAG_PATTERN = re.compile(r"<[^>]+>")
_VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "source", "track", "wbr",
}


def _slugify_heading(text: str) -> str:
    text = text.strip().lower()
    text = re.sub(r"[^\w\u4e00-\u9fff\- ]+", "", text)
    text = re.sub(r"[\s_]+", "-", text)
    text = re.sub(r"-{2,}", "-", text)
    return text.strip("-")


def _split_highlighted_lines(source: str) -> list[str]:
    """Split Pygments HTML output into lines while keeping open spans balanced."""
    lines: list[str] = []
    stack: list[str] = []
    current: list[str] = []
    i = 0
    length = len(source)
    while i < length:
        char = source[i]
        if char == "\n":
            closing = "".join(f"</{tag}>" for tag in reversed(stack))
            lines.append("".join(current) + closing)
            current = ["".join(f"<{tag}>" for tag in stack)]
            i += 1
            continue
        if char == "<":
            match = _TAG_PATTERN.match(source, i)
            if match:
                tag = match.group(0)
                if tag.startswith("</"):
                    name = tag[2:].split(">", 1)[0].strip().split()[0]
                    if name in stack:
                        while stack and stack[-1] != name:
                            stack.pop()
                        if stack:
                            stack.pop()
                    current.append(tag)
                else:
                    name_match = re.match(r"<([a-zA-Z][a-zA-Z0-9]*)", tag)
                    name = name_match.group(1).lower() if name_match else ""
                    if name and name not in _VOID_TAGS and not tag.endswith("/>"):
                        stack.append(name)
                    current.append(tag)
                i = match.end()
                continue
        j = i
        while j < length and source[j] not in "<\n":
            j += 1
        current.append(source[i:j])
        i = j
    closing = "".join(f"</{tag}>" for tag in reversed(stack))
    lines.append("".join(current) + closing)
    # Pygments ends its output with a newline, producing one trailing empty line.
    while lines and lines[-1] == "":
        lines.pop()
    return lines


def _render_fence(
    tokens: list[Token], idx: int, _options: Any, _env: Any
) -> str:
    token = tokens[idx]
    info = token.info.strip()
    lang = info.split()[0] if info else ""
    try:
        lexer = get_lexer_by_name(lang, stripnl=False, ensurenl=False)
    except ClassNotFound:
        lexer = TextLexer(stripnl=False, ensurenl=False)
    code = token.content.rstrip("\n")
    highlighted = pygments_highlight(
        code, lexer, HtmlFormatter(nowrap=True)
    ).rstrip("\n")
    lines = _split_highlighted_lines(highlighted)
    body = "".join(f'<span class="ln">{line}</span>' for line in lines)
    label = html_lib.escape(lang or "text")
    return (
        f'<div class="codeblock" data-lang="{label}">'
        f'<div class="codeblock__bar"><span class="codeblock__lang">{label}</span></div>'
        f"<pre><code>{body}</code></pre></div>\n"
    )


def _heading_ids(state: Any) -> None:
    used: dict[str, int] = {}
    tokens: list[Token] = state.tokens
    for i, token in enumerate(tokens):
        if token.type != "heading_open":
            continue
        inline = tokens[i + 1] if i + 1 < len(tokens) else None
        text = inline.content if inline is not None else ""
        slug = _slugify_heading(text) or "section"
        if slug in used:
            used[slug] += 1
            slug = f"{slug}-{used[slug]}"
        else:
            used[slug] = 0
        token.attrSet("id", slug)


def _post_process_inline(state: Any) -> None:
    for token in state.tokens:
        if token.type == "inline" and token.children:
            for child in token.children:
                if child.type == "image":
                    child.attrSet("loading", "lazy")


def _mark_inline(state: StateInline, silent: bool) -> bool:
    """Parse ``==highlight==`` into ``<mark>`` tokens."""
    src = state.src
    pos = state.pos
    if pos + 5 > state.posMax or src[pos : pos + 2] != "==":
        return False
    if pos > 0 and src[pos - 1] == "=":
        return False
    content_start = pos + 2
    if src[content_start].isspace():
        return False
    content_end = src.find("==", content_start, state.posMax)
    if (
        content_end == -1
        or src[content_end - 1].isspace()
        or (content_end + 2 < state.posMax and src[content_end + 2] == "=")
    ):
        return False
    if silent:
        return True
    inner = src[content_start:content_end]
    tokens: list[Token] = []
    state.md.inline.parse(inner, state.md, state.env, tokens)
    open_token = state.push("mark_open", "mark", 1)
    open_token.markup = "=="
    for token in tokens:
        token.level += state.level
        state.tokens.append(token)
        state.tokens_meta.append(None)
    close_token = state.push("mark_close", "mark", -1)
    close_token.markup = "=="
    state.pos = content_end + 2
    return True


def _admonition_render(
    _renderer: Any,
    tokens: list[Token],
    idx: int,
    _options: Any,
    _env: Any,
) -> str:
    token = tokens[idx]
    if token.nesting == 1:
        name = token.type.removeprefix("container_").removesuffix("_open")
        return f'<div class="admonition admonition-{html_lib.escape(name)}">\n'
    return "</div>\n"


def _build_markdown() -> MarkdownIt:
    md = MarkdownIt(
        "commonmark",
        {
            "html": True,
            "linkify": True,
            "typographer": False,
            "breaks": False,
        },
    )
    md.enable(["table", "strikethrough"])
    md.inline.ruler.after("emphasis", "mark", _mark_inline)
    md.use(footnote_plugin)
    md.use(tasklists_plugin)
    md.use(deflist_plugin)
    md.use(front_matter_plugin)
    for admonition_name in ("note", "tip", "info", "danger", "caution"):
        md.use(
            container_plugin,
            name=admonition_name,
            marker=":",
            render=_admonition_render,
        )
    md.core.ruler.after("inline", "heading_ids", _heading_ids)
    md.core.ruler.after("inline", "post_process_inline", _post_process_inline)
    renderer = cast(Any, md.renderer)
    renderer.rules["fence"] = _render_fence

    def render_link_open(
        tokens: list[Token], idx: int, options: Any, env: Any
    ) -> str:
        token = tokens[idx]
        href = str(token.attrGet("href") or "")
        if href.startswith(("http://", "https://")):
            token.attrSet("target", "_blank")
            token.attrSet("rel", "noopener noreferrer")
        return renderer.renderToken(tokens, idx, options, env)

    renderer.rules["link_open"] = render_link_open
    return md


_markdown = _build_markdown()


def render_markdown(content: str) -> str:
    """Render Markdown to sanitized HTML."""
    raw_html = _markdown.render(content or "")
    return nh3.clean(
        raw_html,
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        url_schemes={"http", "https", "mailto"},
        link_rel=None,
    )


_HEADING_TAG_RE = re.compile(r"<h([23])\b([^>]*)>(.*?)</h\1>", re.S)
_ID_ATTR_RE = re.compile(r'id="([^"]+)"')


def extract_toc(html_content: str) -> list[dict[str, str | int]]:
    """Extract h2/h3 headings (id, plain text, level) from rendered article HTML."""
    items: list[dict[str, str | int]] = []
    for match in _HEADING_TAG_RE.finditer(html_content or ""):
        level = int(match.group(1))
        attrs = match.group(2)
        id_match = _ID_ATTR_RE.search(attrs)
        if not id_match:
            continue
        text = html_lib.unescape(_TAG_PATTERN.sub("", match.group(3))).strip()
        if not text:
            continue
        items.append({"id": html_lib.unescape(id_match.group(1)), "text": text, "level": level})
    return items


def plain_text(content: str) -> str:
    """Best-effort plain-text extraction for excerpts and reading time."""
    text = re.sub(r"```.*?```", " ", content or "", flags=re.S)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+", "", text, flags=re.M)
    text = re.sub(r"[*_~`|]+", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def make_excerpt(content: str, limit: int = 120) -> str:
    text = plain_text(content)
    if len(text) <= limit:
        return text
    return text[:limit].rstrip() + "…"


def reading_minutes(content: str) -> int:
    text = plain_text(content)
    cjk_count = len(re.findall(r"[\u4e00-\u9fff]", text))
    word_count = len(re.findall(r"[A-Za-z0-9_]+", text))
    minutes = cjk_count / 300 + word_count / 150
    return max(1, round(minutes))


def first_heading_markdown(content: str) -> tuple[str, str]:
    """Return (heading, remaining markdown) for content with a leading H1/H2."""
    lines = (content or "").lstrip().splitlines()
    if lines and re.match(r"^#{1,2}\s+\S", lines[0]):
        heading = re.sub(r"^#{1,2}\s+", "", lines[0]).strip()
        return heading, "\n".join(lines[1:]).lstrip()
    return "", content or ""

