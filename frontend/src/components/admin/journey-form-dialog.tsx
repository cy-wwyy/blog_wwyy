"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { CoverImagePicker } from "@/components/admin/cover-image-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import {
  useCreateJourney,
  useUpdateJourney,
  type JourneyAdmin,
} from "@/hooks/use-footprints";

export function JourneyFormDialog({
  open,
  onOpenChange,
  journey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  journey: JourneyAdmin | null;
}) {
  const router = useRouter();
  const createJourney = useCreateJourney();
  const updateJourney = useUpdateJourney();
  const [title, setTitle] = useState(journey?.title ?? "");
  const [slug, setSlug] = useState(journey?.slug ?? "");
  const [description, setDescription] = useState(journey?.description ?? "");
  const [startedOn, setStartedOn] = useState(journey?.started_on ?? "");
  const [endedOn, setEndedOn] = useState(journey?.ended_on ?? "");
  const [cover, setCover] = useState<{ id: string | null; url: string | null }>({
    id: journey?.cover_media_id ?? null,
    url: journey?.cover_media_id ? (journey.cover_url ?? null) : null,
  });
  const [isPublic, setIsPublic] = useState(journey?.is_public ?? true);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.add({ title: "请填写行程名称", type: "error" });
      return;
    }
    if (startedOn && endedOn && endedOn < startedOn) {
      toast.add({ title: "结束日期不能早于开始日期", type: "error" });
      return;
    }
    const payload = {
      title: trimmedTitle,
      slug: slug.trim(),
      description: description.trim() || null,
      started_on: startedOn || null,
      ended_on: endedOn || null,
      cover_media_id: cover.id,
      is_public: isPublic,
    };
    try {
      if (journey) {
        await updateJourney.mutateAsync({ id: journey.id, payload });
        toast.add({ title: "行程已更新", description: trimmedTitle, type: "success" });
        onOpenChange(false);
      } else {
        const created = await createJourney.mutateAsync(payload);
        toast.add({ title: "行程已创建", description: trimmedTitle, type: "success" });
        onOpenChange(false);
        router.push(`/admin/footprints/${created.id}`);
      }
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  const saving = createJourney.isPending || updateJourney.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{journey ? "编辑行程" : "新建行程"}</DialogTitle>
          <DialogDescription>
            行程用来按顺序串联标记点；创建后可以逐个添加带定位的点位。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="journey-title">名称</FieldLabel>
              <Input
                id="journey-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
                placeholder="例如：川西小环线"
                autoFocus
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="journey-slug">Slug（可选）</FieldLabel>
              <Input
                id="journey-slug"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                maxLength={100}
                placeholder="留空根据名称自动生成"
                className="font-mono text-xs"
              />
              <FieldDescription>行程页地址：/footprints/&lt;slug&gt;</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="journey-description">简介</FieldLabel>
              <Textarea
                id="journey-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="简单介绍这次行程…"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="journey-started">开始日期</FieldLabel>
                <Input
                  id="journey-started"
                  type="date"
                  value={startedOn}
                  onChange={(event) => setStartedOn(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="journey-ended">结束日期</FieldLabel>
                <Input
                  id="journey-ended"
                  type="date"
                  value={endedOn}
                  onChange={(event) => setEndedOn(event.target.value)}
                />
              </Field>
            </div>
            <CoverImagePicker
              label="封面图（可选）"
              value={cover}
              onChange={setCover}
              pickerTitle="选择行程封面"
            />
            <Field orientation="horizontal">
              <Switch
                id="journey-public"
                checked={isPublic}
                onCheckedChange={(checked) => setIsPublic(Boolean(checked))}
              />
              <FieldLabel htmlFor="journey-public">在前台公开显示</FieldLabel>
            </Field>
          </FieldGroup>
          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Spinner data-icon="inline-start" /> : null}
              {journey ? "保存修改" : "创建行程"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
