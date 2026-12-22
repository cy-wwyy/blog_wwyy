import type { Metadata } from "next";

import { Providers } from "@/app/providers";
import { LoginExperience } from "@/components/auth/login-experience";

export const metadata: Metadata = {
  title: "登录 · blog_wwyy",
  description: "登录 blog_wwyy 管理后台",
};

export default function LoginPage() {
  return (
    <Providers>
      <LoginExperience />
    </Providers>
  );
}
