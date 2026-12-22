# blog_wwyy

Personal blog for a single author: publishing Markdown posts organized by categories and tags through a web admin.

## Content

**Post**:
A piece of writing on the blog with a title, slug, optional summary, Markdown body, and optional cover image.
_Avoid_: Article, entry, content item

**Draft**:
A post that has not been published; visible only to the author.
_Avoid_: Unpublished post, preview

**Published**:
A post that has been released and is readable according to its visibility.
_Avoid_: Live, released

**Visibility**:
Who may read a published post: Public (listed and accessible), Unlisted (reachable by link but absent from lists), or Private (visible only to the signed-in author).
_Avoid_: Privacy, access level, status

**Password-protected post**:
A post whose body requires a password to read; the author is exempt and metadata remains visible without the password.
_Avoid_: Locked post, secret post

**Slug**:
The URL-safe identifier of a post, category, or tag, unique within its kind, generated from the title or name and editable by the author.
_Avoid_: URL key, permalink

**Summary**:
A short plain-text description of a post used in lists and SEO; may be omitted.
_Avoid_: Excerpt, teaser, description

## Organization

**Category**:
An optional classification for a post; categories form a tree with at most one parent each.
_Avoid_: Section, topic

**Tag**:
A label attached to any number of posts; a post may have many tags.
_Avoid_: Label, keyword

**Author**:
The single owner of the blog who signs in to manage posts, categories, tags, media, and site settings.
_Avoid_: User, admin, editor

## Assets and site

**Media**:
An uploaded file, usually an image, owned by the author and usable as a post cover or linked from post content.
_Avoid_: Attachment, asset, upload

**Album**:
A curated collection of photos drawn from the Media library, with an optional cover and caption per photo, shown on the public Albums page.
_Avoid_: Gallery (when meaning the whole entity), photo set

**Journey**:
A named, ordered collection of Footprint markers; a public journey appears as a connected route on the public Footprints globe.
_Avoid_: Series (when meaning posts grouped by category)

**Footprint**:
A geolocated marker on the Footprints globe with a specific date, optional note, and photos. A footprint either belongs to a Journey (points are connected in order) or stands alone as a visited place (an unconnected marker).
_Avoid_: Check-in, GPS track

**Site setting**:
A named group of site-wide configuration values, such as site title or SEO defaults, managed by the author.
_Avoid_: Option, preference, config

**Page**:
A standalone Markdown document with its own slug, such as the About page, managed separately from posts.
_Avoid_: Static page, doc

**Memo**:
A short, untitled note posted to the site's timeline.
_Avoid_: Tweet, status

**Shelf item**:
A book, movie, or series entry on the Shelf page with an optional rating, status, and short review.
_Avoid_: Book, film, media item

**AI configuration**:
Admin-only settings for model providers, models, AI assistant feature toggles, and knowledge-base / QA app definitions; stored separately from public site config and not yet wired into publishing or search.
_Avoid_: AI assistant (when meaning the configuration record)

**Theme**:
A built-in public-site appearance that combines layout components with its own design tokens; selected via the `appearance` site setting and independent of the admin console's fixed Ocean theme.
_Avoid_: Skin, template

**Locale**:
The language selected for public-site interface labels (`zh` or `en`), stored in the `blog_locale` cookie; post and page content is not translated.
_Avoid_: Language pack, translation

## Interaction

**Comment**:
A visitor's message on a post, held for moderation before appearing; may be a reply to an existing comment, and the author may reply directly.
_Avoid_: Message, reply (when meaning the whole entity)

**Like**:
An anonymous endorsement of a post or comment, toggled per visitor and stored as a unique visitor record.
_Avoid_: Favorite, upvote, star
