import type { Metadata } from "next";

import { ReadLaterList } from "@/components/public/read-later-list";

export const metadata: Metadata = { title: "稍后读" };

export const instant = false;

export default function ReadLaterPage() {
  return <ReadLaterList />;
}
