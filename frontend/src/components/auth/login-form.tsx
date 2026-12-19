"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { AlertCircleIcon, ArrowRightIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api/client";

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(4, "用户名至少 4 个字符")
    .max(50, "用户名不能超过 50 个字符"),
  password: z
    .string()
    .min(4, "密码至少 4 个字符")
    .max(20, "密码不能超过 20 个字符"),
  remember: z.boolean(),
});

type LoginValues = z.infer<typeof loginSchema>;

type LoginFormProps = {
  showPassword: boolean;
  onToggleShowPassword: () => void;
  onPasswordChange: (value: string) => void;
};

export function LoginForm({
  showPassword,
  onToggleShowPassword,
  onPasswordChange,
}: LoginFormProps) {
  const router = useRouter();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "", remember: false },
  });

  const loginMutation = useMutation({
    mutationFn: async (values: LoginValues) => {
      const { data, error, response } = await api.POST("/api/v1/auth/login", {
        body: values,
      });
      if (!data || error) {
        throw new Error(
          response.status === 401
            ? "用户名或密码错误。"
            : "登录失败，请稍后重试。"
        );
      }
      return data;
    },
    onSuccess: () => {
      router.replace("/admin");
      router.refresh();
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    loginMutation.reset();
    loginMutation.mutate(values);
  });

  const isPending = loginMutation.isPending;
  const usernameInvalid = Boolean(form.formState.errors.username);
  const passwordInvalid = Boolean(form.formState.errors.password);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <FieldGroup>
        <Field data-invalid={usernameInvalid || undefined}>
          <FieldLabel htmlFor="username">用户名</FieldLabel>
          <Input
            id="username"
            autoComplete="username"
            placeholder="请输入用户名"
            aria-invalid={usernameInvalid || undefined}
            disabled={isPending}
            className="h-12 rounded-full border-border/60 bg-background px-4 text-base focus-visible:border-primary"
            {...form.register("username")}
          />
          <FieldError errors={[form.formState.errors.username]} />
        </Field>
        <Field data-invalid={passwordInvalid || undefined}>
          <FieldLabel htmlFor="password">密码</FieldLabel>
          <InputGroup className="h-12 rounded-full border-border/60 bg-background px-1">
            <InputGroupInput
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="请输入密码"
              aria-invalid={passwordInvalid || undefined}
              disabled={isPending}
              className="h-full px-3 text-base"
              {...form.register("password", {
                onChange: (event) => onPasswordChange(event.target.value),
              })}
            />
            <InputGroupAddon align="inline-end" className="pr-1">
              <InputGroupButton
                size="icon-sm"
                className="rounded-full"
                aria-label={showPassword ? "隐藏密码" : "显示密码"}
                aria-pressed={showPassword}
                disabled={isPending}
                onClick={onToggleShowPassword}
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <FieldError errors={[form.formState.errors.password]} />
        </Field>
        <Controller
          control={form.control}
          name="remember"
          render={({ field }) => (
            <Field orientation="horizontal">
              <Checkbox
                id="remember"
                ref={field.ref}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked)}
                disabled={isPending}
              />
              <FieldLabel htmlFor="remember" className="font-normal">
                30 天内免登录
              </FieldLabel>
            </Field>
          )}
        />
      </FieldGroup>
      {loginMutation.error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>登录失败</AlertTitle>
          <AlertDescription>{loginMutation.error.message}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        type="submit"
        variant="outline"
        className="group relative h-12 w-full cursor-pointer overflow-hidden rounded-full px-6 text-base font-medium"
        disabled={isPending}
      >
        {isPending ? (
          <>
            <Spinner data-icon="inline-start" />
            登录中...
          </>
        ) : (
          <>
            <span className="inline-block transition-all duration-300 group-hover:translate-x-12 group-hover:opacity-0">
              登录
            </span>
            <span className="absolute inset-0 flex items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground opacity-0 transition-all duration-300 group-hover:opacity-100">
              登录
              <ArrowRightIcon />
            </span>
          </>
        )}
      </Button>
    </form>
  );
}
