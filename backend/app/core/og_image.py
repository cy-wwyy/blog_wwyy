"""Dynamic Open Graph image generation (1200x630 PNG) using Pillow."""

from __future__ import annotations

import io
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

WIDTH = 1200
HEIGHT = 630

_BUNDLED_FONT = (
    Path(__file__).resolve().parent.parent / "assets" / "fonts" / "wqy-microhei.ttc"
)
_FONT_CANDIDATES = [
    _BUNDLED_FONT,
    Path("/usr/share/fonts/wqy-microhei/wqy-microhei.ttc"),
    Path("/usr/share/fonts/wqy-zenhei/wqy-zenhei.ttc"),
    Path("/usr/share/fonts/truetype/wqy/wqy-microhei.ttc"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
]

_BG = (243, 241, 237)
_INK = (29, 29, 31)
_MUTED = (107, 102, 96)
_ACCENT = (196, 87, 58)
_CARD_LINE = (222, 217, 210)


def _font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in _FONT_CANDIDATES:
        if path.exists():
            try:
                return ImageFont.truetype(str(path), size=size)
            except OSError:
                continue
    return ImageFont.load_default()


_TOKEN_RE = re.compile(r"[A-Za-z0-9_\-']+|\s+|.", re.S)


def _wrap_text(
    text: str, font: ImageFont.FreeTypeFont | ImageFont.ImageFont, max_width: int
) -> list[str]:
    lines: list[str] = []
    for paragraph in (text or "").splitlines() or [""]:
        current = ""
        for token in _TOKEN_RE.findall(paragraph):
            if token.isspace():
                token = " "
            candidate = current + token
            if font.getlength(candidate) <= max_width or not current:
                current = candidate
            else:
                lines.append(current.rstrip())
                current = token.lstrip()
        if current.strip():
            lines.append(current.rstrip())
    return lines


def _fit_lines(
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    max_width: int,
    max_lines: int,
) -> list[str]:
    lines = _wrap_text(text.strip(), font, max_width)
    if len(lines) <= max_lines:
        return lines
    kept = lines[:max_lines]
    last = kept[-1].rstrip()
    while last and font.getlength(last + "…") > max_width:
        last = last[:-1]
    kept[-1] = last + "…"
    return kept


def render_og_image(
    *,
    title: str,
    description: str = "",
    site_title: str = "",
    footer: str = "",
) -> bytes:
    image = Image.new("RGB", (WIDTH, HEIGHT), _BG)
    draw = ImageDraw.Draw(image)

    # Top accent bar and subtle inner frame.
    draw.rectangle((0, 0, WIDTH, 14), fill=_ACCENT)
    draw.rounded_rectangle(
        (56, 56, WIDTH - 56, HEIGHT - 56),
        radius=28,
        outline=_CARD_LINE,
        width=2,
    )

    # Site title chip.
    site_font = _font(30)
    chip_text = (site_title or "Blog").strip()
    chip_width = int(site_font.getlength(chip_text)) + 36
    draw.rounded_rectangle(
        (96, 96, 96 + chip_width, 148), radius=26, fill=_ACCENT
    )
    draw.text((114, 106), chip_text, font=site_font, fill=(255, 255, 255))

    # Title.
    title_font = _font(68)
    title_lines = _fit_lines(title.strip() or "Untitled", title_font, WIDTH - 200, 3)
    y = 196
    for line in title_lines:
        draw.text((96, y), line, font=title_font, fill=_INK)
        y += 88

    # Description.
    if description and y < 470:
        desc_font = _font(30)
        desc_lines = _fit_lines(description, desc_font, WIDTH - 200, 2)
        y += 16
        for line in desc_lines:
            if y > 520:
                break
            draw.text((96, y), line, font=desc_font, fill=_MUTED)
            y += 44

    # Footer.
    footer_text = footer or site_title
    if footer_text:
        footer_font = _font(24)
        footer_lines = _fit_lines(footer_text, footer_font, WIDTH - 200, 1)
        if footer_lines:
            draw.text((96, HEIGHT - 114), footer_lines[0], font=footer_font, fill=_MUTED)

    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()
