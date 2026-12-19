import type { Metadata } from "next";
import { UserRoundIcon } from "lucide-react";

import { AdminPlaceholderPage } from "@/components/admin/placeholder-page";

export const metadata: Metadata = {
  title: "个人资料",
};

export default function AdminProfilePage() {
  return (
    <AdminPlaceholderPage
      title="个人资料"
      description="更新作者信息与登录密码。"
      icon={UserRoundIcon}
      note="显示名、简介、邮箱与修改密码将在这里实现。"
    />
  );
}
