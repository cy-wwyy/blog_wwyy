import type { Metadata } from "next";

import { PostEditorScreen } from "@/components/admin/post-editor-screen";

export const metadata: Metadata = {
  title: "编辑文章",
};

export const instant = false;

export default async function AdminEditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PostEditorScreen postId={id} />;
}
