"use client";

/* eslint-disable @next/next/no-img-element */

import {
  CheckIcon,
  ImageIcon,
  ImagePlusIcon,
  PlusIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import type { PostStatus, PostVisibility } from "@/components/admin/post-editor-utils";
import { SeoFields, type SeoFieldValues } from "@/components/admin/seo-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useCreateTag, type TagAdmin } from "@/hooks/use-taxonomy";
import { formatDateTime, shanghaiInputToIso } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PostSettingsSheet({
  open,
  onOpenChange,
  slug,
  onSlugChange,
  status,
  onStatusChange,
  isScheduled,
  publishedAtInput,
  onPublishedAtChange,
  visibility,
  onVisibilityChange,
  isPinned,
  onIsPinnedChange,
  categoryId,
  onCategoryIdChange,
  categoryOptions,
  password,
  onPasswordChange,
  hasPassword,
  removePassword,
  onToggleRemovePassword,
  coverId,
  coverUrl,
  onCoverChange,
  tags,
  tagsPending,
  tagIds,
  setTagIds,
  summary,
  onSummaryChange,
  onGenerateSummary,
  seoValues,
  onSeoChange,
  prePublishWarnings,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  onSlugChange: (value: string) => void;
  status: PostStatus;
  onStatusChange: (value: PostStatus) => void;
  isScheduled: boolean;
  publishedAtInput: string;
  onPublishedAtChange: (value: string) => void;
  visibility: PostVisibility;
  onVisibilityChange: (value: PostVisibility) => void;
  isPinned: boolean;
  onIsPinnedChange: (value: boolean) => void;
  categoryId: string;
  onCategoryIdChange: (value: string) => void;
  categoryOptions: Array<{ id: string; label: string }>;
  password: string;
  onPasswordChange: (value: string) => void;
  hasPassword: boolean;
  removePassword: boolean;
  onToggleRemovePassword: () => void;
  coverId: string | null;
  coverUrl: string | null;
  onCoverChange: (cover: { id: string | null; url: string | null }) => void;
  tags: TagAdmin[];
  tagsPending: boolean;
  tagIds: string[];
  setTagIds: Dispatch<SetStateAction<string[]>>;
  summary: string;
  onSummaryChange: (value: string) => void;
  onGenerateSummary: () => void;
  seoValues: SeoFieldValues;
  onSeoChange: (patch: Partial<SeoFieldValues>) => void;
  prePublishWarnings: string[];
}) {
  const createTag = useCreateTag();
  const [newTagName, setNewTagName] = useState("");
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);

  function toggleTag(id: string) {
    setTagIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  async function handleCreateTag() {
    const name = newTagName.trim();
    if (!name) return;
    try {
      const tag = await createTag.mutateAsync({ name });
      setNewTagName("");
      setTagIds((current) => [...current, tag.id]);
      toast.add({ title: "标签已创建", description: `#${tag.name}`, type: "success" });
    } catch (error) {
      toast.add({ title: "创建标签失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="gap-0 p-0 data-[side=right]:w-[min(26rem,92vw)] data-[side=right]:sm:max-w-md"
        >
          <SheetHeader className="border-b border-border px-4 py-3.5 pr-12">
            <SheetTitle>文章设置</SheetTitle>
            <SheetDescription>发布选项、封面图、标签与摘要。</SheetDescription>
          </SheetHeader>
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="关闭文章设置"
                className="absolute top-2.5 right-3"
              />
            }
          >
            <XIcon />
          </SheetClose>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="flex flex-col gap-4">
              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <h2 className="mb-3 text-[15px] font-semibold tracking-tight">发布设置</h2>
                <FieldGroup className="gap-4">
                  <Field>
                    <FieldLabel htmlFor="post-slug">Slug</FieldLabel>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        /post/
                      </span>
                      <Input
                        id="post-slug"
                        value={slug}
                        onChange={(event) => onSlugChange(event.target.value)}
                        placeholder="留空自动生成"
                        className="font-mono text-xs"
                        maxLength={200}
                      />
                    </div>
                    <FieldDescription>文章地址的路径部分，留空时自动生成。</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel>状态</FieldLabel>
                    <Select
                      value={status}
                      onValueChange={(value) => {
                        if (value === "draft" || value === "published") {
                          onStatusChange(value);
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{status === "draft" ? "草稿" : "已发布"}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="draft">草稿</SelectItem>
                          <SelectItem value="published">已发布</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldDescription>顶栏的「发布」按钮会同时把状态设为已发布。</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="post-published-at">发布时间（北京时间）</FieldLabel>
                    <div className="flex items-center gap-2">
                      <Input
                        id="post-published-at"
                        type="datetime-local"
                        value={publishedAtInput}
                        onChange={(event) => onPublishedAtChange(event.target.value)}
                        className="flex-1"
                      />
                      {publishedAtInput ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onPublishedAtChange("")}
                        >
                          立即
                        </Button>
                      ) : null}
                    </div>
                    <FieldDescription>
                      {isScheduled
                        ? "已设置为定时发布：到达该时间后文章才会出现在前台。"
                        : publishedAtInput
                          ? "留空则保存发布时立即生效；填写未来时间可定时发布。"
                          : "留空表示保存发布时立即生效。"}
                    </FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel>可见性</FieldLabel>
                    <Select
                      value={visibility}
                      onValueChange={(value) => {
                        if (value === "public" || value === "unlisted" || value === "private") {
                          onVisibilityChange(value);
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {visibility === "public"
                            ? "公开 · 列表可见"
                            : visibility === "unlisted"
                              ? "不列出 · 仅链接可访问"
                              : "私密 · 仅作者可见"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="public">公开 · 列表可见</SelectItem>
                          <SelectItem value="unlisted">不列出 · 仅链接可访问</SelectItem>
                          <SelectItem value="private">私密 · 仅作者可见</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field orientation="horizontal">
                    <Switch
                      id="post-pinned"
                      checked={isPinned}
                      onCheckedChange={(checked) => onIsPinnedChange(Boolean(checked))}
                    />
                    <FieldLabel htmlFor="post-pinned">置顶文章</FieldLabel>
                  </Field>
                  <Field>
                    <FieldLabel>分类</FieldLabel>
                    <Select
                      value={categoryId}
                      onValueChange={(value) => onCategoryIdChange(String(value ?? "none"))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {categoryId === "none"
                            ? "未分类"
                            : (categoryOptions.find((option) => option.id === categoryId)?.label ??
                              "未分类")}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="none">未分类</SelectItem>
                          {categoryOptions.map((option) => (
                            <SelectItem key={option.id} value={option.id}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="post-password">访问密码</FieldLabel>
                    <Input
                      id="post-password"
                      type="text"
                      value={password}
                      disabled={removePassword}
                      onChange={(event) => onPasswordChange(event.target.value)}
                      placeholder={
                        hasPassword ? "已设置密码，输入新密码可修改" : "留空表示不设置密码"
                      }
                      autoComplete="off"
                    />
                    {hasPassword ? (
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">当前已设置密码</Badge>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto px-0"
                          onClick={onToggleRemovePassword}
                        >
                          {removePassword ? "取消清除" : "清除密码"}
                        </Button>
                      </div>
                    ) : (
                      <FieldDescription>设置后读者需要输入密码才能阅读正文。</FieldDescription>
                    )}
                  </Field>
                </FieldGroup>
              </section>

              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <h2 className="mb-3 text-[15px] font-semibold tracking-tight">发布检查</h2>
                {prePublishWarnings.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm text-primary">
                    <CheckIcon className="size-4" />
                    发布要素齐全，可以发布了。
                  </div>
                ) : (
                  <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                    {prePublishWarnings.map((warning) => (
                      <li key={warning} className="flex items-center gap-2">
                        <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                          建议
                        </Badge>
                        {warning}
                      </li>
                    ))}
                  </ul>
                )}
                {isScheduled ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    当前为定时发布，{formatDateTime(shanghaiInputToIso(publishedAtInput))} 后自动上线。
                  </p>
                ) : null}
              </section>

              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <h2 className="mb-3 text-[15px] font-semibold tracking-tight">封面图</h2>
                {coverUrl ? (
                  <div className="flex flex-col gap-2">
                    <div className="aspect-[16/9] overflow-hidden rounded-xl border border-border bg-muted">
                      <img src={coverUrl} alt="封面预览" className="size-full object-cover" />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCoverPickerOpen(true)}
                      >
                        <ImagePlusIcon data-icon="inline-start" />
                        更换封面
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onCoverChange({ id: null, url: null })}
                      >
                        <XIcon data-icon="inline-start" />
                        移除
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCoverPickerOpen(true)}
                    className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    <ImageIcon className="size-6" />
                    <span className="text-xs">选择封面图</span>
                  </button>
                )}
              </section>

              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <h2 className="mb-3 text-[15px] font-semibold tracking-tight">标签</h2>
                {tagIds.length > 0 ? (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {tagIds.map((id) => {
                      const tag = tags.find((item) => item.id === id);
                      if (!tag) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
                          onClick={() => toggleTag(id)}
                        >
                          #{tag.name}
                          <XIcon className="size-3" />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {tags.length === 0 && !tagsPending ? (
                  <Empty className="border-0 p-2">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <PlusIcon />
                      </EmptyMedia>
                      <EmptyTitle>还没有标签</EmptyTitle>
                      <EmptyDescription>在下方输入名称快速创建标签。</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <div className="mb-3 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border p-2">
                    {tags.map((tag) => {
                      const selected = tagIds.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleTag(tag.id)}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-xs transition-colors",
                            selected
                              ? "border-primary/40 bg-primary/12 font-medium text-primary"
                              : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          )}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="flex gap-2">
                  <Input
                    value={newTagName}
                    onChange={(event) => setNewTagName(event.target.value)}
                    placeholder="新建标签"
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void handleCreateTag();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="创建并选中标签"
                    disabled={createTag.isPending || !newTagName.trim()}
                    onClick={() => void handleCreateTag()}
                  >
                    <PlusIcon data-icon="inline-start" />
                  </Button>
                </div>
              </section>

              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <FieldLabel htmlFor="post-summary">摘要</FieldLabel>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={onGenerateSummary}
                  >
                    <SparklesIcon data-icon="inline-start" />
                    从正文提取
                  </Button>
                </div>
                <Textarea
                  id="post-summary"
                  value={summary}
                  onChange={(event) => onSummaryChange(event.target.value)}
                  rows={4}
                  placeholder="留空时前台列表会从正文自动提取摘要"
                />
              </section>

              <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
                <h3 className="mb-3 text-sm font-semibold">SEO 设置</h3>
                <SeoFields
                  idPrefix="post"
                  values={seoValues}
                  onChange={onSeoChange}
                />
              </section>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <MediaPickerDialog
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        title="选择封面图"
        description="从媒体库选择文章封面，或上传一张新图片。"
        selectedId={coverId}
        onSelect={(media) => onCoverChange({ id: media.id, url: media.url })}
      />
    </>
  );
}
