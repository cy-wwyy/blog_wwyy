export interface AuthorDraft {
  author_name: string;
  author_email: string;
  author_website: string;
}

const AUTHOR_DRAFT_KEY = "blog-comment-author";
const COMMENT_TOKENS_KEY = "blog-comment-tokens";

export function loadAuthorDraft(): AuthorDraft {
  try {
    const raw = window.localStorage.getItem(AUTHOR_DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuthorDraft>;
      return {
        author_name: parsed.author_name ?? "",
        author_email: parsed.author_email ?? "",
        author_website: parsed.author_website ?? "",
      };
    }
  } catch {
    // ignore malformed storage
  }
  return { author_name: "", author_email: "", author_website: "" };
}

export function saveAuthorDraft(draft: AuthorDraft) {
  try {
    window.localStorage.setItem(AUTHOR_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage errors
  }
}

export function loadCommentTokens(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(COMMENT_TOKENS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const tokens: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") tokens[key] = value;
    }
    return tokens;
  } catch {
    return {};
  }
}

export function storeCommentTokens(tokens: Record<string, string>) {
  try {
    window.localStorage.setItem(COMMENT_TOKENS_KEY, JSON.stringify(tokens));
  } catch {
    // ignore storage failures
  }
}
