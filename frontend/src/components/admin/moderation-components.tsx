"use client";

import {
  CheckIcon,
  ExternalLinkIcon,
  ReplyIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { ReplyTemplates } from "@/components/admin/reply-templates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatDateTime } from "@/lib/format";
import { COMMENT_STATUS_LABEL } from "@/lib/labels";

export type ModerationFilter = "pending" | "approved" | "rejected" | "all";

export interface ModerationItem {
  id: string;
  author_name: string;
  author_email?: string | null;
  author_website?: string | null;
  content: string;
  status: string;
  is_author: boolean;
  parent_author_name?: string | null;
  like_count?: number;
  created_at: string;
}

export function ModerationStatusFilter({
  value,
  onChange,
  pendingCount,
  approvedCount,
}: {
  value: ModerationFilter;
  onChange: (value: ModerationFilter) => void;
  pendingCount?: number;
  approvedCount?: number;
}) {
  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      spacing={0}
      value={[value]}
      onValueChange={(next) => {
        const candidate = next[0];
        if (
          candidate === "pending" ||
          candidate === "approved" ||
          candidate === "rejected" ||
          candidate === "all"
        ) {
          onChange(candidate);
        }
      }}
    >
      <ToggleGroupItem value="pending">
        待审核{pendingCount !== undefined ? ` (${pendingCount})` : ""}
      </ToggleGroupItem>
      <ToggleGroupItem value="approved">
        已通过{approvedCount !== undefined ? ` (${approvedCount})` : ""}
      </ToggleGroupItem>
      <ToggleGroupItem value="rejected">已拒绝</ToggleGroupItem>
      <ToggleGroupItem value="all">全部</ToggleGroupItem>
    </ToggleGroup>
  );
}

export function ModerationBatchBar({
  selectedCount,
  allSelected,
  onToggleAll,
  pending,
  onApprove,
  onReject,
  onDelete,
}: {
  selectedCount: number;
  allSelected: boolean;
  onToggleAll: (checked: boolean) => void;
  pending: boolean;
  onApprove: () => void;
  onReject: () => void;
  onDelete: () => void;
}) {
  return (
    <section className="admin-glass-card flex flex-wrap items-center gap-2 rounded-2xl p-3">
      <Checkbox
        checked={allSelected}
        onCheckedChange={(checked) => onToggleAll(Boolean(checked))}
        aria-label="全选当前页"
      />
      <span className="text-sm text-muted-foreground">已选 {selectedCount} 条</span>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={onApprove}
      >
        <CheckIcon data-icon="inline-start" />
        批量通过
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={onReject}
      >
        <XIcon data-icon="inline-start" />
        批量拒绝
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="text-destructive hover:text-destructive"
        disabled={pending}
        onClick={onDelete}
      >
        <Trash2Icon data-icon="inline-start" />
        批量删除
      </Button>
    </section>
  );
}

function statusBadgeVariant(status: string) {
  if (status === "approved") return "default" as const;
  if (status === "pending") return "secondary" as const;
  return "outline" as const;
}

export function ModerationCard({
  item,
  selected,
  onSelectedChange,
  moderatePending,
  onApprove,
  onReject,
  onReply,
  onDelete,
  footer,
  noun = "评论",
}: {
  item: ModerationItem;
  selected: boolean;
  onSelectedChange: (checked: boolean) => void;
  moderatePending: boolean;
  onApprove: () => void;
  onReject: () => void;
  onReply: () => void;
  onDelete: () => void;
  footer?: ReactNode;
  noun?: string;
}) {
  return (
    <article className="admin-glass-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) => onSelectedChange(Boolean(checked))}
            aria-label={`选择 ${item.author_name} 的${noun}`}
          />
          <span className="admin-quick-icon grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">
            {item.author_name.slice(0, 1).toUpperCase()}
          </span>
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{item.author_name}</span>
              {item.is_author ? <Badge>博主</Badge> : null}
              <Badge variant={statusBadgeVariant(item.status)}>
                {COMMENT_STATUS_LABEL[item.status]}
              </Badge>
              {item.parent_author_name ? (
                <span className="text-xs text-muted-foreground">
                  回复 @{item.parent_author_name}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span>{item.author_email || "未填写邮箱"}</span>
              {item.author_website ? (
                <a
                  href={item.author_website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  {item.author_website.replace(/^https?:\/\//, "")}
                  <ExternalLinkIcon className="size-3" />
                </a>
              ) : null}
              <span>{formatDateTime(item.created_at)}</span>
              {item.like_count && item.like_count > 0 ? (
                <span>{item.like_count} 个赞</span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {item.status !== "approved" ? (
            <Button
              size="sm"
              variant="outline"
              disabled={moderatePending}
              onClick={onApprove}
            >
              <CheckIcon data-icon="inline-start" />
              通过
            </Button>
          ) : null}
          {item.status !== "rejected" ? (
            <Button
              size="sm"
              variant="outline"
              disabled={moderatePending}
              onClick={onReject}
            >
              <XIcon data-icon="inline-start" />
              拒绝
            </Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={onReply}>
            <ReplyIcon data-icon="inline-start" />
            回复
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            aria-label={`删除${noun}`}
            onClick={onDelete}
          >
            <Trash2Icon data-icon="inline-start" />
          </Button>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">
        {item.content}
      </p>
      {footer}
    </article>
  );
}

export function ReplyDialog({
  open,
  onOpenChange,
  title,
  fieldId,
  label,
  targetName,
  targetContent,
  value,
  onValueChange,
  onClear,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  fieldId: string;
  label: string;
  targetName: string;
  targetContent: string;
  value: string;
  onValueChange: (value: string) => void;
  onClear: () => void;
  pending: boolean;
  onSubmit: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            回复 @{targetName}：{targetContent.slice(0, 80)}
            {targetContent.length > 80 ? "…" : ""}
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>
            <ReplyTemplates currentText={value} onPick={onValueChange} />
            <Textarea
              id={fieldId}
              value={value}
              onChange={(event) => onValueChange(event.target.value)}
              rows={4}
              placeholder="写下你的回复…"
              autoFocus
            />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClear}>
            清空
          </Button>
          <Button type="button" disabled={pending} onClick={onSubmit}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            发布回复
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
