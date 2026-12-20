"""Seed demo content for local development and visual acceptance.

Usage (from the backend directory):
    uv run python -m scripts.seed_demo --reset

The script populates the admin account (arya / 123456), site settings, media,
categories, tags, posts, pages, memos, shelf items, friend links, comments and
notifications. Use --reset to wipe existing content first.
"""

from __future__ import annotations

import argparse
import hashlib
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from PIL import Image, ImageDraw
from sqlalchemy import delete
from sqlmodel import Session, select

from app.core.db import engine
from app.core.media import inspect_image, media_url, save_media_file
from app.core.security import hash_password
from app.models import (
    Category,
    Comment,
    CommentLike,
    CommentStatus,
    FriendLink,
    Media,
    Memo,
    Notification,
    NotificationType,
    Page,
    Post,
    PostLike,
    PostStatus,
    PostTag,
    PostVisibility,
    ShelfItem,
    SiteSetting,
    Tag,
    User,
)

ASSETS_DIR = Path(__file__).resolve().parent / "seed_assets"


def _dt(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _media_from_bytes(
    session: Session, uploader_id, data: bytes, filename: str
) -> Media:
    ext, mime_type, width, height = inspect_image(data)
    storage_key = save_media_file(data, ext)
    media = Media(
        uploader_id=uploader_id,
        original_name=filename,
        storage_key=storage_key,
        mime_type=mime_type,
        size_bytes=len(data),
        width=width,
        height=height,
    )
    session.add(media)
    session.commit()
    session.refresh(media)
    return media


def _media_from_asset(session: Session, uploader_id, filename: str) -> Media:
    data = (ASSETS_DIR / filename).read_bytes()
    return _media_from_bytes(session, uploader_id, data, filename)


def _make_avatar(session: Session, uploader_id, name: str, color: str, letter: str) -> Media:
    import io

    image = Image.new("RGB", (96, 96), color)
    draw = ImageDraw.Draw(image)
    draw.ellipse((8, 8, 88, 88), fill="#ffffff")
    draw.text((40, 38), letter.upper(), fill=color)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return _media_from_bytes(session, uploader_id, buffer.getvalue(), f"avatar-{letter}.png")


def _article(intro: str, sections: list[tuple[str, list[str]]]) -> str:
    parts = [intro]
    for heading, paragraphs in sections:
        parts.append(f"## {heading}")
        parts.extend(paragraphs)
    return "\n\n".join(parts)


HERO_CONTENT = """你可能听过很多次这样的说法：“博客已经过时了”、“现在谁还看博客”、“有公众号和小红书就够了”。

但事实是——2026 年的今天，全球有超过 6 亿个博客，每天产生 750 万篇新文章，77% 的互联网用户仍然在定期阅读博客。

博客从未死过。真正在死的，是那些没有灵魂的博客。

## 平台正在吞噬你的文字

我们先聊一个不太舒服的事实。

你花了三个小时写完一篇长文，发在公众号上。它的命运取决于什么？不是内容质量，而是你在几点钟按下了发送键。错过了黄金时间，这篇文章就沉了，可能永远不会再被打开。

**这不是假设，这是每天都在发生的事。**

平台要的不是你的内容好，而是你的内容能让用户多刷几分钟。你的利益和平台的利益，从来就不在一条线上。

> “我们只能不断奔跑，才能留在原地。” —— 红皇后假说

## AI 时代，独立博客反而更值钱了

当 AI 可以在几秒钟内生成一篇“还不错”的文章时，互联网上正在被大量的“还不错”淹没。

在这片千篇一律中，**一个有真实经历、有独立观点、有人格温度的博客，变得前所未有的稀缺。**

## 独立博客给你的，平台给不了

- **数据主权。** 你的域名是你的，你的文章是你的，你的读者数据是你的。
- **长期价值。** 你的每一篇文章都在为你的域名积累权重。
- **完全自由。** 你想写什么就写什么，不用担心算法偏好。
- **个人品牌。** 一个持续更新的独立博客是最好的个人简历。

| 维度 | 平台 | 独立博客 |
| --- | --- | --- |
| 内容归属 | 平台 | 自己 |
| 生命周期 | 48 小时 | 长期 |
| 分发规则 | 算法 | 订阅与搜索 |

在 AI 时代，写作的门槛降低了，但被看见的门槛变高了。那些愿意花时间把一件事讲清楚、把一段经历写完整的人，反而更容易被记住。搜索引擎和 AI 摘要会把答案直接推给提问者，却不会代替一个人去经历、去怀疑、去形成自己的判断。

更重要的是，博客是一个可以慢慢长大的地方。你不必赶热点，也不必迎合推荐算法。今天写下的一个想法，可能三年后会被另一个正在困惑的人读到，然后在某个深夜给他一点安慰。这种跨越时间的连接，是平台信息流给不了的。

## 但是，平庸的博客确实在死

AI 已经可以在几秒钟内生成一篇“什么是 React Hooks”的入门教程。如果你的文章只是把官方文档换个说法抄一遍，那读者为什么不直接问 AI？

**AI 能写出正确的内容，但写不出真实的内容。** 而读者越来越能分辨这两者的区别。

## 中文独立博客：小众，但有韧性

你可能觉得中文世界的独立博客已经没人看了。事实上，有一群人一直在默默坚持：他们不是为了流量在写，而是因为想写。

有人说中文独立博客的内容太同质化——“除了技术就是日记”。这恰恰说明，如果你能写出不一样的东西，你就已经赢了。

中文博主也面临一些独特的挑战：备案制度让使用国内服务器变得麻烦，CDN 配置对非技术用户不够友好。但这些障碍反而筛选出了一批真正热爱写作的人。他们更在意的是，十年后这个域名还能不能打开那些旧文章。

## 所以你应该开始写吗

如果你看到这里，心里有一个声音在说“我也想试试”，那就是答案。

不需要等到有了完美的主题、想好了定位、学会了所有 Markdown 语法。那些你喜欢的博主，他们的第一篇文章大概率写得很烂。但他们开始了。

你也不需要写给任何人看。写给自己就够了。记录你学到的东西、你经历的事情、你想明白的和没想明白的。

> “种一棵树最好的时间是十年前，其次是现在。”

打开编辑器，写下第一行字。"""


POSTS: list[dict] = [
    {
        "slug": "indie-blog-is-not-dead",
        "title": "独立博客没有死，正在死的是平庸的博客",
        "summary": "博客从未死过。真正在死的，是那些没有灵魂的博客。",
        "published_at": "2026-04-06T13:05:46+08:00",
        "views": 212,
        "category": "deep-thinking",
        "tags": ["indie-blog", "philosophy", "trends"],
        "cover": "indie-blog-is-not-dead-cover.webp",
        "content": HERO_CONTENT,
        "is_pinned": False,
    },
    {
        "slug": "ai-era-indie-blog-gridea-pro-strategy",
        "title": "AI 时代独立博客生态与 Gridea Pro 战略定位分析",
        "summary": "AI 搜索让博客点击率大跌，独立博客还有没有未来？本文用全球博客规模、AI Overview 流量冲击、静态博客工具数据，分析独立博客与写作平台的关系与 POSSE 策略。",
        "published_at": "2026-03-03T18:46:01+08:00",
        "views": 574,
        "category": "product",
        "tags": ["gridea-pro", "gridea", "indie-blog", "jing-tai-bo-ke"],
        "cover": "ai-era-indie-blog-gridea-pro-strategy-cover.webp",
        "content": _article(
            "AI 搜索正在改变内容分发的规则。本文尝试用一组公开数据，看看独立博客在这个时代的位置。",
            [
                (
                    "全球博客规模仍在增长",
                    [
                        "每天仍有数百万篇新文章诞生，长期主义的写作依然有它的价值。",
                        "读者从搜索引擎迁移到 AI 摘要，意味着单篇内容的入口变少了，但深度阅读的转化更高。",
                    ],
                ),
                (
                    "POSSE：先发布在自己的地方",
                    [
                        "先在自己的网站发布内容，再将副本或链接分发到第三方平台。博客是大本营，平台是渠道。",
                    ],
                ),
                (
                    "静态博客工具的 GitHub 活跃度",
                    [
                        "Hexo、Hugo 等工具的 star 与提交趋势依然平稳，桌面端写作工具正在迎来新的机会。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "loria-muse-read-my-whole-blog",
        "title": "我让 AI 把我的博客从头读了一遍，它给每篇文章都留了言",
        "summary": "我让 AI 助手 Loria 逐篇读完博客的文章，以读者身份在每篇下面留言。它真的读完了，还给自己注册了头像。有些评论问的问题，我到现在还没想好怎么回答。",
        "published_at": "2026-12-17T16:21:42+08:00",
        "views": 20,
        "category": "dev-notes",
        "tags": ["ai-agent", "claude", "muse", "anthropic"],
        "cover": "loria-muse-read-my-whole-blog.webp",
        "content": _article(
            "前段时间我给自己搭了一个 AI 读者，让它把博客从头到尾读一遍。",
            [
                (
                    "它是怎么读完的",
                    [
                        "先抓取全部文章的 Markdown 源文件，再按时间顺序逐篇阅读，并生成一条有上下文的评论。",
                        "所有评论走的是和访客一样的审核流程，通过之后才会出现在文章下面。",
                    ],
                ),
                (
                    "它问了哪些问题",
                    [
                        "有些问题关于写作动机，有些直接质疑文章里的结论。坦白说，有几个我到现在还没想好怎么回答。",
                    ],
                ),
                (
                    "一点代码",
                    [
                        "核心逻辑其实很短：",
                        "```python\ndef read_blog(posts):\n    for post in posts:\n        note = reader.read(post.content)\n        queue.append(CommentDraft(post=post, content=note))\n    return queue\n```",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "clawd-crab",
        "title": "Claude 里的小螃蟹，现在住在我的博客里",
        "summary": "Claude App 小游戏里的像素小螃蟹 Clawd，被我从安装包里的文本像素数据还原了出来，放进了博客。本文介绍它的动作、设计取舍以及素材的版权边界。",
        "published_at": "2026-10-29T06:01:25+08:00",
        "views": 277,
        "category": "theme-dev",
        "tags": ["claude", "theme-dev", "jing-tai-bo-ke"],
        "cover": "clawd-crab.webp",
        "content": _article(
            "某天整理安装包的时候，我发现了一组有意思的文本像素数据。",
            [
                (
                    "从文本像素到动画",
                    [
                        "把字符矩阵还原成帧图之后，再按照统一的节奏重新编排，就得到了会走路、会眨眼的小螃蟹。",
                        "它只占几 KB，不需要任何图片请求，加载速度几乎为零。",
                    ],
                ),
                (
                    "版权边界",
                    [
                        "画面是我自己重绘的，只保留了“像素小动物”这个通用概念，不包含任何官方素材。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "distilling-myself",
        "title": "我蒸馏了自己，并让 AI 用我的决策习惯进行决策",
        "summary": "用 AI 写代码，一天要拍板上百次。我把九个月的对话记录蒸馏成 11 条决策内核，让 Claude 按我的决策习惯自己做判断。本文复盘踩过的坑与实测效果。",
        "published_at": "2026-09-04T12:00:00+08:00",
        "views": 150,
        "category": "deep-thinking",
        "tags": ["ai", "jue-ce", "claude"],
        "cover": "distilling-myself.webp",
        "content": _article(
            "和 AI 协作最大的成本，不是写代码，而是不停地做决定。",
            [
                (
                    "把决策写下来",
                    [
                        "我把过去九个月的对话记录做了梳理，提炼出 11 条自己反复使用的判断原则。",
                        "这些原则不是“规则清单”，而是带条件和例外的决策内核。",
                    ],
                ),
                (
                    "踩过的坑",
                    [
                        "规则分类会杀死动机，矛盾多半是漏了条件。真正有用的做法是让 AI 先复述约束，再给建议。",
                    ],
                ),
                (
                    "实测效果",
                    [
                        "把决策内核交给 AI 之后，日常的琐碎选择明显变少了，我只处理真正需要自己拍板的部分。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "mail-me-when-done",
        "title": "我把 Mac 里沉睡的邮局，改造成了 Claude 的深夜汇报系统",
        "summary": "让 Claude Code 跑完深夜长任务后，用 macOS 自带的 Postfix 给你发一封 HTML 邮件汇报。本文讲 Postfix 中继配置与汇报技能的设计。",
        "published_at": "2026-08-14T12:40:00+08:00",
        "views": 140,
        "category": "tools",
        "tags": ["macos", "postfix", "claude", "productivity"],
        "cover": "mail-me-when-done.webp",
        "content": _article(
            "长任务跑在深夜，人已经睡了，怎么知道它有没有跑完？",
            [
                (
                    "利用系统自带的 Postfix",
                    [
                        "macOS 自带 Postfix，只需要补一份中继配置，就能通过任意 SMTP 服务发出邮件。",
                        "整个流程不需要常驻进程，也不依赖第三方云服务。",
                    ],
                ),
                (
                    "让 AI 自己判断何时发邮件",
                    [
                        "汇报技能里定义了几个触发条件：任务完成、遇到阻塞、或者耗时超过阈值。",
                        "邮件内容是简单的 HTML，关键信息放在第一屏。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "two-hundred-decisions-a-day",
        "title": "我一天做了两百个决定，然后开始怀疑自己的脑子",
        "summary": "和 AI 协作一天要拍板两百次，下班累得像跑完半马，前额叶是不是被磨损了？本文从决策疲劳谈起，聊聊如何给大脑造一副外骨骼。",
        "published_at": "2026-08-12T18:15:06+08:00",
        "views": 79,
        "category": "deep-thinking",
        "tags": ["jue-ce", "psychology", "productivity"],
        "cover": "two-hundred-decisions-a-day.webp",
        "content": _article(
            "一天下来，我发现自己真正做的决定比想象中多得多。",
            [
                (
                    "意志力是块肌肉吗",
                    [
                        "这个比喻塌了一半，但决策疲劳是真实存在的。",
                        "减少选项、固定流程、把重复判断交给工具，是更现实的应对方式。",
                    ],
                ),
                (
                    "给大脑造一副外骨骼",
                    [
                        "把注意力留给真正重要的决定，其余的事情尽量自动化或者模板化。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "nihaisha-tcm-agent-skill",
        "title": "把倪海厦的中医讲义，做成了一个能对话的 Skill",
        "summary": "把倪海厦的中医讲义整理成一个能对话的 AI Skill：从六经辨证、有汗无汗的分水岭讲起，介绍按三层索引检索与使用边界。",
        "published_at": "2026-08-06T11:30:00+08:00",
        "views": 176,
        "category": "tech",
        "tags": ["zhong-yi", "ni-hai-sha", "shang-han-lun", "jing-fang", "ai-agent"],
        "cover": "nihaisha-tcm-agent-skill-cover.webp",
        "content": _article(
            "中医讲义信息量大、前后呼应，很适合做成带索引的对话式知识库。",
            [
                (
                    "三层索引",
                    [
                        "第一层按篇目，第二层按证型，第三层按具体条文，让检索先粗后细。",
                        "每一条回答都要求给出处，方便回到原文核对。",
                    ],
                ),
                (
                    "使用边界",
                    [
                        "它只用于学习与整理资料，不能替代专业诊断。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "cold-04-immune-library",
        "title": "为什么我一感冒就要命，朋友却两三天就好？",
        "summary": "为什么有人感冒两三天就好，有人却很严重？本文区分“免疫力强”与“免疫库丰富”，解释恢复快慢与症状轻重的两回事。",
        "published_at": "2026-04-29T10:00:00+08:00",
        "views": 85,
        "category": "science",
        "tags": ["common-cold", "health", "popular-science", "immunity"],
        "cover": "cold-04-immune-library-cover.webp",
        "content": _article(
            "感冒的恢复速度，和免疫系统的“识别面”有很大关系。",
            [
                (
                    "免疫力强不等于免疫库丰富",
                    [
                        "能识别的病原体种类越多，遇到新病毒时反应越快。",
                        "症状轻重与恢复快慢，有时候是两件事。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "cold-03-evolution-design",
        "title": "一场感冒，让我开始想：人到底是不是被设计的？",
        "summary": "人体结构像被设计过，可进化论说没有设计。从气管与食道共用通道、智齿到“贴反了的视网膜”，聊聊进化留下的补丁。",
        "published_at": "2026-04-29T09:40:00+08:00",
        "views": 61,
        "category": "science",
        "tags": ["common-cold", "evolution", "popular-science"],
        "cover": "cold-03-evolution-design-cover.webp",
        "content": _article(
            "感冒时躺在床上，很容易开始想一些很大的问题。",
            [
                (
                    "进化留下的补丁",
                    [
                        "气管和食道共用通道、智齿、倒置的视网膜，都像是历史遗留的设计。",
                        "进化不追求完美，只追求当下能运行。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "cold-02-immune-battle",
        "title": "感冒时，身体里到底在打什么仗？",
        "summary": "为什么发烧还觉得冷，为什么鼻子堵、一边干咳？本文讲发烧、炎症与体温调定点。",
        "published_at": "2026-04-29T09:20:00+08:00",
        "views": 28,
        "category": "science",
        "tags": ["common-cold", "health", "popular-science", "immunity"],
        "cover": "cold-02-immune-battle-cover.webp",
        "content": _article(
            "发烧、酸痛、鼻塞，其实都是免疫系统作战时留下的痕迹。",
            [
                (
                    "体温调定点",
                    [
                        "炎症因子把体温调定点调高，身体于是觉得冷，开始打寒战产热。",
                    ],
                ),
            ],
        ),
    },
    {
        "slug": "why-we-write",
        "title": "都 2026 年了，我们为什么还要写博客",
        "summary": "都 2026 年了，为什么还要写博客？我们每天都在安静地遗忘自己。本文想说的是：记录本身就是对抗遗忘最好的方式。",
        "published_at": "2026-04-06T10:00:00+08:00",
        "views": 96,
        "category": "life",
        "tags": ["indie-blog", "ren-sheng-si-kao", "zi-wo"],
        "cover": "why-we-write-cover.webp",
        "content": _article(
            "记录本身就是对抗遗忘最好的方式。",
            [
                (
                    "不必写得多好",
                    [
                        "先把自己留下来，剩下的事情交给时间。",
                    ],
                ),
            ],
        ),
    },
]

EXTRA_TAGS: dict[str, list[str]] = {
    "ai-era-indie-blog-gridea-pro-strategy": [
        "hugo", "hexo", "cdn", "product-design", "shu-ju-qian-yi", "ru-men",
        "i18n", "jinja2", "nanoid", "pongo2", "uuid",
    ],
    "loria-muse-read-my-whole-blog": ["mcp", "deep-dive", "agi", "dev-notes"],
    "clawd-crab": ["go", "wails", "she-ji-li-nian"],
    "distilling-myself": [
        "dan-koe", "life-reset", "refactoring", "architecture-design", "tutorial",
    ],
    "mail-me-when-done": ["debugging", "tu-chuang"],
    "two-hundred-decisions-a-day": ["best-practice"],
    "cold-03-evolution-design": ["law-and-humanity"],
    "cold-04-immune-library": ["translation"],
}


def _extra_tags(slug: str) -> list[str]:
    return EXTRA_TAGS.get(slug, [])


EXTRA_POSTS = [
    {
        "slug": "draft-notes",
        "title": "草稿：写作计划与待办",
        "summary": "一篇还未完成的草稿。",
        "status": PostStatus.DRAFT.value,
        "visibility": PostVisibility.PUBLIC.value,
        "content": "## 待写选题\n\n- 年度总结\n- 博客改版记录\n",
        "category": "life",
        "tags": ["zi-wo"],
    },
    {
        "slug": "unlisted-note",
        "title": "不列出：随手测试",
        "summary": "只能通过链接访问的测试文章。",
        "status": PostStatus.PUBLISHED.value,
        "visibility": PostVisibility.UNLISTED.value,
        "published_at": "2025-11-11T11:11:00+08:00",
        "views": 3,
        "content": "这是一篇不在列表中显示的测试文章。",
        "category": "life",
        "tags": ["zi-wo"],
    },
    {
        "slug": "private-notes",
        "title": "私密：只给自己看的记录",
        "summary": "仅登录作者可见。",
        "status": PostStatus.PUBLISHED.value,
        "visibility": PostVisibility.PRIVATE.value,
        "published_at": "2025-10-01T08:00:00+08:00",
        "views": 1,
        "content": "这里是一些只给自己看的记录。",
        "category": "life",
        "tags": ["zi-wo"],
    },
    {
        "slug": "password-demo",
        "title": "密码保护：一封写给未来自己的信",
        "summary": "输入密码 123456 查看内容。",
        "status": PostStatus.PUBLISHED.value,
        "visibility": PostVisibility.PUBLIC.value,
        "published_at": "2025-12-24T20:00:00+08:00",
        "views": 12,
        "password": "123456",
        "cover": "why-we-write-cover.webp",
        "content": "## 写给未来\n\n这是一篇密码保护的测试文章，密码是 123456。\n\n希望你还在认真记录生活。",
        "category": "life",
        "tags": ["ren-sheng-si-kao"],
    },
]

CATEGORIES = [
    ("深度思考", "deep-thinking", None, "关于写作、技术与选择的长期思考。", 1),
    ("技术分享", "tech", None, "开发、架构与工程实践。", 2),
    ("开发手记", "dev-notes", "tech", "日常开发中的记录与复盘。", 1),
    ("主题开发", "theme-dev", "tech", "博客主题与前端细节。", 2),
    ("产品设计", "product", None, "产品、设计与用户体验。", 3),
    ("生活随笔", "life", None, "记录生活中的小事。", 4),
    ("工具效率", "tools", None, "让日常更顺手的小工具。", 5),
    ("科普", "science", None, "健康与科学相关的笔记。", 6),
]

TAGS = [
    ("Gridea", "gridea"),
    ("Gridea Pro", "gridea-pro"),
    ("MCP", "mcp"),
    ("Go", "go"),
    ("Wails", "wails"),
    ("AI Agent", "ai-agent"),
    ("AGI", "agi"),
    ("Refactoring", "refactoring"),
    ("i18n", "i18n"),
    ("Jinja2", "jinja2"),
    ("Pongo2", "pongo2"),
    ("UUID", "uuid"),
    ("NanoID", "nanoid"),
    ("AI", "ai"),
    ("Dan Koe", "dan-koe"),
    ("Hugo", "hugo"),
    ("Hexo", "hexo"),
    ("Deep Dive", "deep-dive"),
    ("哲学思辨", "philosophy"),
    ("法治与人文", "law-and-humanity"),
    ("趋势", "trends"),
    ("教程", "tutorial"),
    ("开发手记", "dev-notes"),
    ("主题开发", "theme-dev"),
    ("Bug 排查", "debugging"),
    ("架构设计", "architecture-design"),
    ("最佳实践", "best-practice"),
    ("人生重置", "life-reset"),
    ("效率", "productivity"),
    ("心理学", "psychology"),
    ("翻译", "translation"),
    ("Anthropic", "anthropic"),
    ("Claude", "claude"),
    ("CDN", "cdn"),
    ("图床", "tu-chuang"),
    ("静态博客", "jing-tai-bo-ke"),
    ("设计理念", "she-ji-li-nian"),
    ("产品设计", "product-design"),
    ("数据迁移", "shu-ju-qian-yi"),
    ("自我", "zi-wo"),
    ("人生思考", "ren-sheng-si-kao"),
    ("感冒", "common-cold"),
    ("健康", "health"),
    ("科普", "popular-science"),
    ("免疫", "immunity"),
    ("进化论", "evolution"),
    ("中医", "zhong-yi"),
    ("倪海厦", "ni-hai-sha"),
    ("伤寒论", "shang-han-lun"),
    ("经方", "jing-fang"),
    ("macOS", "macos"),
    ("Postfix", "postfix"),
    ("决策", "jue-ce"),
    ("入门", "ru-men"),
    ("独立博客", "indie-blog"),
    ("Muse", "muse"),
]


def _clear_content(session: Session) -> None:
    for model in (
        CommentLike,
        PostLike,
        Comment,
        PostTag,
        Post,
        ShelfItem,
        FriendLink,
        Page,
        Memo,
        Media,
        Tag,
        Category,
        SiteSetting,
        Notification,
    ):
        session.exec(delete(model))
    session.commit()


def seed(session: Session, *, reset: bool) -> None:
    if reset:
        _clear_content(session)

    admin = session.exec(select(User).where(User.username == "arya")).first()
    if admin is None:
        admin = User(
            username="arya",
            email="xxb9611@outlook.com",
            password_hash=hash_password("123456"),
            display_name="微云",
            bio="一个产品经理的碎碎念 | 温故而知新",
            is_active=True,
        )
        session.add(admin)
        session.commit()
        session.refresh(admin)
    else:
        admin.display_name = "微云"
        admin.bio = "一个产品经理的碎碎念 | 温故而知新"
        session.add(admin)
        session.commit()

    # Media
    media_by_asset: dict[str, Media] = {}
    asset_files = [
        "home-hero.webp",
        "avatar.png",
        "indie-blog-is-not-dead-cover.webp",
        "ai-era-indie-blog-gridea-pro-strategy-cover.webp",
        "loria-muse-read-my-whole-blog.webp",
        "clawd-crab.webp",
        "distilling-myself.webp",
        "mail-me-when-done.webp",
        "two-hundred-decisions-a-day.webp",
        "nihaisha-tcm-agent-skill-cover.webp",
        "cold-04-immune-library-cover.webp",
        "cold-03-evolution-design-cover.webp",
        "cold-02-immune-battle-cover.webp",
        "why-we-write-cover.webp",
    ]
    for filename in asset_files:
        media_by_asset[filename] = _media_from_asset(session, admin.id, filename)

    # Site settings
    site_value = {
        "title": "微云",
        "subtitle": "一个产品经理的碎碎念 | 温故而知新",
        "description": "微云的个人博客，记录 AI 时代的思考与心得。",
        "keywords": "述尔, 产品经理, 独立博客, AI, 技术, 生活记录",
        "footer_text": "All rights reserved.",
        "avatar_url": media_url(media_by_asset["avatar.png"].storage_key),
        "featured_post_slug": "indie-blog-is-not-dead",
        "hero_image_url": media_url(media_by_asset["home-hero.webp"].storage_key),
    }
    social_value = {
        "github_url": "https://github.com/Tespera",
        "weibo_url": "https://weibo.com/u/5364722640",
        "email": "are.ink@icloud.com",
    }
    for key, value in (
        ("site", site_value),
        ("social", social_value),
        ("appearance", {"theme": "flavor"}),
    ):
        existing = session.get(SiteSetting, key)
        if existing is None:
            session.add(SiteSetting(key=key, value=value, updated_by=admin.id))
        else:
            existing.value = value
            existing.updated_by = admin.id
            session.add(existing)
    session.commit()

    # Categories
    categories: dict[str, Category] = {}
    for name, slug, parent_slug, description, sort_order in CATEGORIES:
        category = Category(
            name=name,
            slug=slug,
            parent_id=categories[parent_slug].id if parent_slug else None,
            description=description,
            sort_order=sort_order,
        )
        session.add(category)
        session.commit()
        session.refresh(category)
        categories[slug] = category

    # Tags
    tags: dict[str, Tag] = {}
    for name, slug in TAGS:
        tag = Tag(name=name, slug=slug)
        session.add(tag)
        session.commit()
        session.refresh(tag)
        tags[slug] = tag

    # Posts
    posts: dict[str, Post] = {}
    for item in POSTS + EXTRA_POSTS:
        cover = item.get("cover")
        post = Post(
            author_id=admin.id,
            category_id=categories[item["category"]].id,
            cover_media_id=media_by_asset[cover].id if cover else None,
            title=item["title"],
            slug=item["slug"],
            summary=item.get("summary"),
            content=item["content"],
            status=item.get("status", PostStatus.PUBLISHED.value),
            visibility=item.get("visibility", PostVisibility.PUBLIC.value),
            is_pinned=item.get("is_pinned", False),
            views=item.get("views", 0),
            published_at=_dt(item["published_at"]) if item.get("published_at") else None,
        )
        if item.get("password"):
            post.password_hash = hash_password(item["password"])
        session.add(post)
        session.commit()
        session.refresh(post)
        assigned = list(dict.fromkeys([*item.get("tags", []), *_extra_tags(item["slug"])]))
        for tag_slug in assigned:
            session.add(PostTag(post_id=post.id, tag_id=tags[tag_slug].id))
        session.commit()
        posts[item["slug"]] = post

    # Page: about
    session.add(
        Page(
            title="关于",
            slug="about",
            is_published=True,
            content="""## 关于我

你好，我是述尔，一名产品经理。这里记录我在 AI 时代的一些思考与心得。

## 关于博客

「述尔」取自“说给你听”之意。博客用 FastAPI 与 Next.js 搭建，内容全部以 Markdown 保存，随时可以打包带走。

## 正在做的事

- 维护开源静态博客客户端 **Gridea Pro**
- 探索 AI 与个人知识管理
- 持续写作，保持记录

## 订阅本站

欢迎通过 [RSS](/feed.xml) 订阅更新。

## 一些数字

| 项目 | 数量 |
| --- | --- |
| 文章 | 已发布 12 篇 |
| 分类 | 8 个 |
| 标签 | 56 个 |
""",
        )
    )
    session.commit()

    # Memos
    memo_texts = [
        ("今天把博客主题又调了一遍，红色只留给当前所在的位置和已点赞。", 2),
        ("写作这件事，最重要的不是灵感，而是坐下来打开编辑器。", 30),
        ("给 AI 加了一个会自己写读者评论的 Skill，结果它比我还会提问。", 54),
        ("傍晚出去走了一圈，天边的云被染成橙红色。", 80),
        ("周末把书架整理了一遍，翻出好几本没读完的书。", 120),
        ("修好了 Postfix 的中继配置，深夜任务跑完终于能收到邮件了。", 160),
    ]
    now = datetime.now(UTC)
    for text, hours_ago in memo_texts:
        session.add(Memo(content=text, created_at=now - timedelta(hours=hours_ago)))
    session.commit()

    # Shelf
    shelf_items = [
        ("book", "设计心理学", "唐·诺曼", 9, "done", "日常物品的设计，应该让人一眼看懂怎么用。", date(2026, 11, 1)),
        ("book", "置身事内", "兰小欢", 9, "done", "把地方政府的运作讲得非常清楚。", date(2026, 10, 12)),
        ("book", "人类简史", "尤瓦尔·赫拉利", 8, "doing", "读到一半，视角很有意思。", None),
        ("movie", "沙丘 2", "丹尼斯·维伦纽瓦", 8, "done", "视听语言非常震撼。", date(2026, 9, 20)),
        ("series", "请回答 1988", "申源浩", 10, "done", "每年冬天都会想重看一遍。", date(2026, 1, 10)),
        ("movie", "花束般的恋爱", "土井裕泰", 8, "done", "关于同频与错位。", date(2026, 8, 2)),
    ]
    for kind, title, creator, rating, status, review, finished_at in shelf_items:
        session.add(
            ShelfItem(
                kind=kind,
                title=title,
                creator=creator,
                rating=rating,
                status=status,
                review=review,
                finished_at=finished_at,
            )
        )
    session.commit()

    # Friend links
    link_specs = [
        ("述尔", "https://are.ink", "一个产品经理的碎碎念", "A", "#ff3546"),
        ("Gridea Pro", "https://gridea.pro", "简洁的桌面端静态博客客户端", "G", "#2563eb"),
        ("Typecho", "https://typecho.org", "轻量级开源博客程序", "T", "#0ea5e9"),
        ("BIIBII", "https://biibii.cn", "记录生活中的技术脉搏", "B", "#f59e0b"),
        ("少数派", "https://sspai.com", "高效工作，品质生活", "S", "#e11d48"),
        ("GitHub", "https://github.com/Tespera", "我的开源项目与代码", "H", "#111827"),
    ]
    for index, (name, url, description, letter, color) in enumerate(link_specs):
        avatar = _make_avatar(session, admin.id, name, color, letter)
        session.add(
            FriendLink(
                name=name,
                url=url,
                description=description,
                avatar_url=media_url(avatar.storage_key),
                sort_order=index,
                is_active=True,
            )
        )
    session.commit()

    # Comments
    hero_post = posts["indie-blog-is-not-dead"]
    c1 = Comment(
        post_id=hero_post.id,
        author_name="小林",
        author_email="lin@example.com",
        author_website="https://example.com",
        content="写得真好。“真正在死的，是那些没有灵魂的博客”这句话很有共鸣。",
        status=CommentStatus.APPROVED.value,
        created_at=now - timedelta(days=2, hours=3),
    )
    c2 = Comment(
        post_id=hero_post.id,
        author_name="阿哲",
        author_email="zhe@example.com",
        content="想问一下博客的主题是自己写的吗？想参考一下排版。",
        status=CommentStatus.APPROVED.value,
        created_at=now - timedelta(days=1, hours=5),
    )
    session.add_all([c1, c2])
    session.commit()
    session.refresh(c1)
    session.refresh(c2)
    reply = Comment(
        post_id=hero_post.id,
        parent_id=c2.id,
        author_name=admin.display_name,
        author_email=admin.email,
        content="是自己写的，样式和交互都是照着喜欢的风格一点点调的，之后会整理一篇文章聊聊。",
        status=CommentStatus.APPROVED.value,
        is_author=True,
        created_at=now - timedelta(days=1, hours=4),
    )
    reply2 = Comment(
        post_id=hero_post.id,
        parent_id=c1.id,
        author_name="Loria",
        author_email="loria@example.com",
        content="同感，认真写作的人越来越少了，但留下来的都很有分量。",
        status=CommentStatus.APPROVED.value,
        created_at=now - timedelta(days=1, hours=2),
    )
    c3 = Comment(
        post_id=posts["ai-era-indie-blog-gridea-pro-strategy"].id,
        author_name="路人甲",
        author_email="passerby@example.com",
        content="POSSE 这个策略很关键，博客永远应该是大本营。",
        status=CommentStatus.APPROVED.value,
        created_at=now - timedelta(days=3),
    )
    pending_comment = Comment(
        post_id=hero_post.id,
        author_name="新读者",
        author_email="reader@example.com",
        content="刚发现这个博客，内容很对胃口，期待更多更新！",
        status=CommentStatus.PENDING.value,
        created_at=now - timedelta(hours=1),
    )
    pending_comment2 = Comment(
        post_id=posts["loria-muse-read-my-whole-blog"].id,
        author_name="好奇的猫",
        author_email="cat@example.com",
        content="想知道这个 AI 读者的提示词是怎么写的。",
        status=CommentStatus.PENDING.value,
        created_at=now - timedelta(minutes=40),
    )
    session.add_all([reply, reply2, c3, pending_comment, pending_comment2])
    session.commit()
    session.refresh(c1)
    session.refresh(reply)

    # Comment likes
    for hash_seed in ("liker-1", "liker-2", "liker-3"):
        session.add(
            CommentLike(
                comment_id=c1.id,
                visitor_hash=hashlib.sha256(hash_seed.encode()).hexdigest(),
            )
        )
    session.add(
        CommentLike(
            comment_id=reply.id,
            visitor_hash=hashlib.sha256(b"liker-1").hexdigest(),
        )
    )
    session.commit()

    # Likes on hero post
    for hash_seed in ("liker-1", "liker-2"):
        session.add(
            PostLike(
                post_id=hero_post.id,
                visitor_hash=hashlib.sha256(hash_seed.encode()).hexdigest(),
            )
        )
    session.commit()

    # Notifications
    session.add_all(
        [
            Notification(
                type=NotificationType.SYSTEM.value,
                title="欢迎使用博客后台",
                content="演示数据已准备完毕，可以在「文章」「设置」等页面开始管理内容。",
                created_at=now - timedelta(days=7),
                is_read=True,
                read_at=now - timedelta(days=6),
            ),
            Notification(
                type=NotificationType.COMMENT.value,
                title="新评论",
                content=f"{pending_comment.author_name} 在《{hero_post.title}》下发表了评论：{pending_comment.content}",
                link="/admin/comments",
                details={
                    "post_id": str(hero_post.id),
                    "post_slug": hero_post.slug,
                    "comment_id": str(pending_comment.id),
                    "author_name": pending_comment.author_name,
                },
                created_at=now - timedelta(hours=1),
            ),
            Notification(
                type=NotificationType.LIKE.value,
                title="文章被点赞",
                content=f"《{hero_post.title}》收到了新的点赞",
                link=f"/post/{hero_post.slug}",
                details={"post_id": str(hero_post.id), "post_slug": hero_post.slug},
                created_at=now - timedelta(hours=4),
                is_read=True,
                read_at=now - timedelta(hours=3),
            ),
        ]
    )
    session.commit()

    print("Seed complete:")
    print(f"  categories: {len(CATEGORIES)}  tags: {len(TAGS)}  posts: {len(POSTS) + len(EXTRA_POSTS)}")
    print(f"  memos: {len(memo_texts)}  shelf: {len(shelf_items)}  links: {len(link_specs)}")
    print("  admin login: arya / 123456")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete existing content (posts, media, settings, ...) before seeding.",
    )
    args = parser.parse_args()
    with Session(engine) as session:
        seed(session, reset=args.reset)


if __name__ == "__main__":
    main()
