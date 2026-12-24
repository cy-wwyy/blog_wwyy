"use client";

import {
  CheckIcon,
  ExternalLinkIcon,
  PaletteIcon,
  SaveIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AdminPageActions } from "@/components/admin/page-actions";
import { SettingsSectionHeading } from "@/components/admin/settings-section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useAdminSettings, useUpdateSetting } from "@/hooks/use-settings";
import { cn } from "@/lib/utils";
import { DEFAULT_THEME_ID, THEME_CATALOG, themeCatalogItem } from "@/themes/catalog";

const THEME_TOKEN_FIELDS: Record<
  "flavor" | "harmony",
  Array<{ key: string; label: string }>
> = {
  flavor: [
    { key: "--bg", label: "背景色" },
    { key: "--surface", label: "卡片背景" },
    { key: "--surface-2", label: "次级背景" },
    { key: "--text-1", label: "主文字" },
    { key: "--text-2", label: "正文文字" },
    { key: "--accent", label: "强调色" },
    { key: "--tag-tint", label: "标签色" },
  ],
  harmony: [
    { key: "--bg", label: "背景色" },
    { key: "--surface", label: "卡片背景" },
    { key: "--text-1", label: "主文字" },
    { key: "--text-2", label: "正文文字" },
    { key: "--primary", label: "主色" },
    { key: "--primary-strong", label: "主色悬停" },
    { key: "--accent-warm", label: "暖色强调" },
    { key: "--border", label: "边框色" },
  ],
};

export function AdminAppearanceView() {
  const router = useRouter();
  const settingsQuery = useAdminSettings();
  const updateSetting = useUpdateSetting();
  const activeTheme = settingsQuery.data
    ? themeCatalogItem(settingsQuery.data.appearance.theme).id
    : DEFAULT_THEME_ID;
  const tokenInitialized = useRef(false);
  const [tokenDrafts, setTokenDrafts] = useState<
    Record<string, Record<string, string>>
  >({});

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data || tokenInitialized.current) return;
    tokenInitialized.current = true;
    const drafts: Record<string, Record<string, string>> = {};
    for (const theme of THEME_CATALOG) {
      drafts[theme.id] = {};
      for (const field of THEME_TOKEN_FIELDS[theme.id]) {
        drafts[theme.id][field.key] =
          data.appearance.tokens?.[theme.id]?.[field.key] ?? "";
      }
    }
    setTokenDrafts(drafts);
  }, [settingsQuery.data]);

  async function selectTheme(themeId: string) {
    try {
      await updateSetting.mutateAsync({
        key: "appearance",
        value: {
          theme: themeId,
          tokens: settingsQuery.data?.appearance.tokens ?? {},
        },
      });
      toast.add({
        title: "前台主题已切换",
        description: `当前主题：${themeCatalogItem(themeId).name}`,
        type: "success",
      });
      router.refresh();
    } catch (error) {
      toast.add({ title: "切换失败", description: (error as Error).message, type: "error" });
    }
  }

  async function saveTokenOverrides() {
    const tokens: Record<string, Record<string, string>> = {};
    for (const theme of THEME_CATALOG) {
      const values: Record<string, string> = {};
      for (const field of THEME_TOKEN_FIELDS[theme.id]) {
        const value = (tokenDrafts[theme.id]?.[field.key] ?? "").trim();
        if (value) values[field.key] = value;
      }
      if (Object.keys(values).length > 0) tokens[theme.id] = values;
    }
    try {
      await updateSetting.mutateAsync({
        key: "appearance",
        value: { theme: activeTheme, tokens },
      });
      toast.add({ title: "主题变量已保存", type: "success" });
      router.refresh();
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button
          variant="outline"
          render={<Link href="/" target="_blank" rel="noreferrer" />}
          nativeButton={false}
        >
          <ExternalLinkIcon data-icon="inline-start" />
          查看前台
        </Button>
      </AdminPageActions>

      {settingsQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>设置加载失败</AlertTitle>
          <AlertDescription>{(settingsQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {THEME_CATALOG.map((theme) => {
            const active = theme.id === activeTheme;
            const pending =
              updateSetting.isPending && updateSetting.variables?.key === "appearance";
            return (
              <Card
                key={theme.id}
                className={cn(
                  "admin-glass-card overflow-hidden rounded-2xl border py-0 transition-shadow",
                  active ? "ring-2 ring-primary/50" : ""
                )}
              >
                <div
                  className="relative flex h-40 items-end justify-between p-4"
                  style={{ background: theme.previewGradient }}
                >
                  <div className="flex items-center gap-2 rounded-full bg-black/25 px-3 py-1 text-xs font-medium text-white backdrop-blur">
                    <PaletteIcon className="size-3.5" />
                    {theme.defaultMode === "dark" ? "深色默认" : "浅色默认"}
                  </div>
                  {active ? (
                    <Badge className="rounded-full bg-white text-primary hover:bg-white">
                      <CheckIcon data-icon="inline-start" />
                      当前使用
                    </Badge>
                  ) : null}
                </div>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    {theme.name}
                    <span className="text-xs font-normal text-muted-foreground">
                      {theme.tagline}
                    </span>
                  </CardTitle>
                  <CardDescription>{theme.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-1.5">
                    {theme.features.map((feature) => (
                      <Badge key={feature} variant="secondary" className="font-normal">
                        {feature}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
                <CardFooter className="justify-between gap-2 border-t border-border bg-muted/20 px-4 py-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    appearance.theme = &quot;{theme.id}&quot;
                  </span>
                  <div className="flex items-center gap-2">
                    {active ? null : (
                      <Button
                        size="sm"
                        disabled={pending || settingsQuery.isPending}
                        onClick={() => void selectTheme(theme.id)}
                      >
                        {pending ? <Spinner data-icon="inline-start" /> : null}
                        切换到此主题
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link href="/" target="_blank" rel="noreferrer" />}
                      nativeButton={false}
                    >
                      预览
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {!settingsQuery.isError ? (
        <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
          <SettingsSectionHeading
            icon={<PaletteIcon />}
            title="主题变量覆盖"
            description="覆盖两套前台主题的 CSS 变量（颜色等），留空使用主题默认值。"
          />
          <div className="flex flex-col gap-5">
            {THEME_CATALOG.map((theme) => (
              <div key={theme.id} className="flex flex-col gap-3">
                <h3 className="text-sm font-semibold">{theme.name}</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {THEME_TOKEN_FIELDS[theme.id].map((field) => (
                    <Field key={field.key}>
                      <FieldLabel htmlFor={`token-${theme.id}-${field.key}`}>
                        {field.label}
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {field.key}
                        </span>
                      </FieldLabel>
                      <Input
                        id={`token-${theme.id}-${field.key}`}
                        value={tokenDrafts[theme.id]?.[field.key] ?? ""}
                        placeholder="默认"
                        onChange={(event) => {
                          const value = event.target.value;
                          setTokenDrafts((current) => ({
                            ...current,
                            [theme.id]: {
                              ...(current[theme.id] ?? {}),
                              [field.key]: value,
                            },
                          }));
                        }}
                      />
                    </Field>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              disabled={updateSetting.isPending}
              onClick={() => void saveTokenOverrides()}
            >
              {updateSetting.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              保存主题变量
            </Button>
          </div>
        </section>
      ) : null}
    </>
  );
}
