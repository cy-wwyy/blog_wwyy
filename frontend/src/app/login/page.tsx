import type { Metadata } from "next";

import { LoginExperience } from "@/components/auth/login-experience";

export const metadata: Metadata = {
  title: "登录 · blog_wwyy",
  description: "登录 blog_wwyy 管理后台",
};

export default function LoginPage() {
  return <LoginExperience />;
}
