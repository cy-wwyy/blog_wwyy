"use client";

import { FeatherIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { CharacterPuppets } from "@/components/auth/character-puppets";
import { LoginForm } from "@/components/auth/login-form";

export function LoginExperience() {
  const [showPassword, setShowPassword] = useState(false);
  const [passwordLength, setPasswordLength] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
    },
    []
  );

  const handlePasswordChange = useCallback((value: string) => {
    setPasswordLength(value.length);
    setIsTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setIsTyping(false), 800);
  }, []);

  return (
    <main className="grid min-h-screen max-h-screen overflow-hidden lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-muted-foreground via-muted-foreground/90 to-foreground/80 p-12 text-background lg:flex">
        <div className="relative z-20 flex items-center gap-2 text-lg font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-background/10 p-1 backdrop-blur-sm">
            <FeatherIcon />
          </span>
          <span>blog_wwyy</span>
        </div>

        <div
          className="relative z-20 flex h-[500px] items-end justify-center"
          aria-hidden="true"
        >
          <CharacterPuppets
            isTyping={isTyping}
            showPassword={showPassword}
            passwordLength={passwordLength}
          />
        </div>

        <p className="relative z-20 text-sm text-background/70">
          © 2026 blog_wwyy
        </p>

        <div className="pointer-events-none absolute inset-0 bg-login-grid opacity-[0.06]" />
        <div className="pointer-events-none absolute top-1/4 right-1/4 size-64 rounded-full bg-background/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-1/4 left-1/4 size-96 rounded-full bg-background/15 blur-3xl" />
      </section>

      <section className="flex items-center justify-center bg-background p-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-12 flex items-center justify-center gap-2 text-lg font-semibold lg:hidden">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary p-1 text-primary-foreground">
              <FeatherIcon />
            </span>
            <span>blog_wwyy</span>
          </div>

          <div className="mb-10 text-center">
            <h1 className="mb-2 text-3xl font-bold tracking-tight">
              欢迎回来！
            </h1>
            <p className="text-sm text-muted-foreground">请输入您的登录信息</p>
          </div>

          <LoginForm
            showPassword={showPassword}
            onToggleShowPassword={() => setShowPassword((visible) => !visible)}
            onPasswordChange={handlePasswordChange}
          />
        </div>
      </section>
    </main>
  );
}
