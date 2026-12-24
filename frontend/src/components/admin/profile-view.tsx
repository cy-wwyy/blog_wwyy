"use client";

import { KeyRoundIcon, SaveIcon, UserRoundIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { SessionsCard } from "@/components/admin/sessions-card";
import { SettingsSectionHeading } from "@/components/admin/settings-section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useChangePassword, useUpdateProfile } from "@/hooks/use-settings";
import type { CurrentUser } from "@/lib/types";

export function AdminProfileView({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [displayName, setDisplayName] = useState(user.display_name);
  const [email, setEmail] = useState(user.email ?? "");
  const [bio, setBio] = useState(user.bio ?? "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handleProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!displayName.trim()) {
      toast.add({ title: "显示名称不能为空", type: "error" });
      return;
    }
    try {
      await updateProfile.mutateAsync({
        display_name: displayName.trim(),
        email: email.trim() || null,
        bio: bio.trim() || null,
      });
      toast.add({ title: "个人资料已保存", type: "success" });
      router.refresh();
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handlePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    if (!currentPassword) return setPasswordError("请输入当前密码");
    if (newPassword.length < 4 || newPassword.length > 20) {
      return setPasswordError("新密码长度需要在 4–20 位之间");
    }
    if (newPassword !== confirmPassword) return setPasswordError("两次输入的新密码不一致");
    try {
      await changePassword.mutateAsync({
        current_password: currentPassword,
        new_password: newPassword,
      });
      toast.add({ title: "密码已修改", type: "success" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordError((error as Error).message);
    }
  }

  return (
    <>
      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <SettingsSectionHeading
          icon={<UserRoundIcon />}
          title="基本资料"
          description={`登录用户名 @${user.username} 不可修改。`}
        />
        <form onSubmit={handleProfile}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="profile-display-name">显示名称</FieldLabel>
                <Input
                  id="profile-display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={100}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="profile-email">邮箱</FieldLabel>
                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={255}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="profile-bio">简介</FieldLabel>
              <Textarea
                id="profile-bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                rows={3}
                placeholder="一句话介绍自己"
                maxLength={2000}
              />
            </Field>
          </FieldGroup>
          <Separator className="my-4" />
          <div className="flex justify-end">
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              保存资料
            </Button>
          </div>
        </form>
      </section>

      <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
        <SettingsSectionHeading
          icon={<KeyRoundIcon />}
          title="修改密码"
          description="修改后当前会话保持有效，新登录需要使用新密码。"
        />
        <form onSubmit={handlePassword}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="profile-current-password">当前密码</FieldLabel>
              <Input
                id="profile-current-password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="profile-new-password">新密码</FieldLabel>
                <Input
                  id="profile-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  aria-invalid={Boolean(passwordError) || undefined}
                />
                <FieldDescription>4–20 位</FieldDescription>
              </Field>
              <Field data-invalid={Boolean(passwordError) || undefined}>
                <FieldLabel htmlFor="profile-confirm-password">确认新密码</FieldLabel>
                <Input
                  id="profile-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  aria-invalid={Boolean(passwordError) || undefined}
                />
              </Field>
            </div>
            {passwordError ? (
              <Alert variant="destructive">
                <AlertTitle>无法修改密码</AlertTitle>
                <AlertDescription>{passwordError}</AlertDescription>
              </Alert>
            ) : null}
          </FieldGroup>
          <Separator className="my-4" />
          <div className="flex justify-end">
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? <Spinner data-icon="inline-start" /> : null}
              修改密码
            </Button>
          </div>
        </form>
      </section>

      <SessionsCard />
    </>
  );
}
