"use client";

import { useState } from "react";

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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AIKnowledgeBase,
  AIModelConfig,
  AIProviderConfig,
} from "@/hooks/use-settings";

import { resolveModelLabel } from "./ai-settings-model";

export function AiKbDialog({
  index,
  initialKb,
  models,
  providers,
  onClose,
  onSave,
}: {
  index: number | null;
  initialKb: AIKnowledgeBase;
  models: AIModelConfig[];
  providers: AIProviderConfig[];
  onClose: () => void;
  onSave: (kb: AIKnowledgeBase) => void;
}) {
  const [value, setValue] = useState<AIKnowledgeBase>(() => ({ ...initialKb }));
  const embeddingModels = models.filter((item) =>
    item.capabilities?.includes("embedding")
  );

  function patch(patchValue: Partial<AIKnowledgeBase>) {
    setValue((current) => ({ ...current, ...patchValue }));
  }

  function save() {
    if (!value.name.trim()) return;
    onSave(value);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{index === null ? "新建知识库" : "编辑知识库"}</DialogTitle>
          <DialogDescription>
            对应 Halo 智能问答的知识库配置；当前仅保存参数，不建立索引。
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="ai-kb-name">知识库名称</FieldLabel>
            <Input
              id="ai-kb-name"
              value={value.name}
              placeholder="例如：博客文章"
              onChange={(event) => patch({ name: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-kb-scope">内容范围</FieldLabel>
            <Select
              value={value.content_scope}
              onValueChange={(next) =>
                patch({ content_scope: String(next) === "pages" ? "pages" : "posts" })
              }
            >
              <SelectTrigger id="ai-kb-scope" className="w-full">
                <SelectValue>
                  {value.content_scope === "pages" ? "独立页面" : "文章"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="posts">文章</SelectItem>
                  <SelectItem value="pages">独立页面</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-kb-embedding-model">嵌入模型</FieldLabel>
            <Select
              value={value.embedding_model_id ?? "none"}
              onValueChange={(next) =>
                patch({
                  embedding_model_id:
                    String(next) === "none" ? null : String(next),
                })
              }
            >
              <SelectTrigger id="ai-kb-embedding-model" className="w-full">
                <SelectValue>
                  {resolveModelLabel(models, providers, value.embedding_model_id)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">未选择嵌入模型</SelectItem>
                  {embeddingModels.map((model) => (
                    <SelectItem key={model.id} value={model.id}>
                      {resolveModelLabel(models, providers, model.id)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              只显示标记为 Embedding 能力的模型。
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-kb-dimension">向量维度（可选）</FieldLabel>
            <Input
              id="ai-kb-dimension"
              type="number"
              min={1}
              max={8192}
              value={value.vector_dimension ?? ""}
              placeholder="留空则由模型决定"
              onChange={(event) => {
                const raw = event.target.value;
                patch({ vector_dimension: raw === "" ? null : Number(raw) });
              }}
            />
          </Field>
        </FieldGroup>
        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button disabled={!value.name.trim()} onClick={save}>
            确定
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
