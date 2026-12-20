import type { PostDetailPublic } from "@/lib/public-api";

import { ArticleEnhancer } from "./ArticleEnhancer";
import { PasswordGate } from "./PasswordGate";

export function ArticleContentArea({ post }: { post: PostDetailPublic }) {
  if (post.locked) {
    return <PasswordGate slug={post.slug} />;
  }
  return (
    <>
      <div
        className="article-content"
        dangerouslySetInnerHTML={{ __html: post.content_html ?? "" }}
      />
      <ArticleEnhancer />
    </>
  );
}
