import type { Metadata } from "next";

import { PostEditorScreen } from "@/components/admin/post-editor-screen";

export const metadata: Metadata = {
  title: "新建文章",
};

export default function AdminNewPostPage() {
  return <PostEditorScreen />;
}
