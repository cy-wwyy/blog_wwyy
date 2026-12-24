export const POST_STATUS_LABEL: Record<string, string> = {
  draft: "草稿",
  published: "已发布",
};

export const POST_VISIBILITY_LABEL: Record<string, string> = {
  public: "公开",
  unlisted: "不列出",
  private: "私密",
};

export const COMMENT_STATUS_LABEL: Record<string, string> = {
  pending: "待审核",
  approved: "已通过",
  rejected: "已拒绝",
};

export const SHELF_KIND_LABEL: Record<string, string> = {
  book: "书籍",
  movie: "电影",
  series: "剧集",
};

export const SHELF_STATUS_LABEL: Record<string, string> = {
  wishlist: "想看 / 想读",
  doing: "在看 / 在读",
  done: "看过 / 读过",
};

/** Per-kind status wording for public shelf pages (e.g. 读过 / 看过 / 追完). */
export function shelfStatusLabel(item: { kind: string; status: string }): string {
  if (item.status === "done") {
    if (item.kind === "book") return "读过";
    if (item.kind === "movie") return "看过";
    return "追完";
  }
  if (item.status === "doing") {
    return item.kind === "book" ? "在读" : "在看";
  }
  return item.kind === "book" ? "想读" : "想看";
}
