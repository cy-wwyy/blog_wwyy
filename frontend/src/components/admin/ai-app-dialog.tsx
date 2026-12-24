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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type {
  AIKnowledgeBase,
  AIModelConfig,
  AIProviderConfig,
  AIQaApp,
} from "@/hooks/use-settings";

import { resolveModelLabel } from "./ai-settings-model";

export function AiAppDialog({
  index,
  initialApp,
  models,
  providers,
  knowledgeBases,
  onClose,
  onSave,
}: {
  index: number | null;
  initialApp: AIQaApp;
  models: AIModelConfig[];
  providers: AIProviderConfig[];
  knowledgeBases: AIKnowledgeBase[];
  onClose: () => void;
  onSave: (app: AIQaApp) => void;
}) {
  const [value, setValue] = useState<AIQaApp>(() => ({ ...initialApp }));
  const chatModels = models.filter((item) =>
    item.capabilities?.includes("chat")
  );

  function patch(patchValue: Partial<AIQaApp>) {
    setValue((current) => ({ ...current, ...patchValue }));
  }

  function save() {
    if (!value.name.trim()) return;
    if (
      !Number.isInteger(value.top_k) ||
      value.top_k < 1 ||
      value.top_k > 20
    ) {
      toast.add({ title: "Top K 必须是 1 到 20 的整数", type: "error" });
      return;
    }
    if (
      Number.isNaN(value.similarity_threshold) ||
      value.similarity_threshold < 0 ||
      value.similarity_threshold > 1
    ) {
      toast.add({ title: "相似度阈值必须在 0 到 1 之间", type: "error" });
      return;
    }
    onSave(value);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{index === null ? "新建问答应用" : "编辑问答应用"}</DialogTitle>
          <DialogDescription>
            对应 Halo 智能问答的应用配置；当前仅保存配置，不执行问答。
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="ai-app-name">应用名称</FieldLabel>
            <Input
              id="ai-app-name"
              value={value.name}
              placeholder="例如：站内问答"
              onChange={(event) => patch({ name: event.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ai-app-kb">知识库</FieldLabel>
              <Select
                value={value.knowledge_base_id ?? "none"}
                onValueChange={(next) =>
                  patch({
                    knowledge_base_id:
                      String(next) === "none" ? null : String(next),
                  })
                }
              >
                <SelectTrigger id="ai-app-kb" className="w-full">
                  <SelectValue>
                    {knowledgeBases.find(
                      (kb) => kb.id === value.knowledge_base_id
                    )?.name ?? "未选择知识库"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">未选择知识库</SelectItem>
                    {knowledgeBases.map((kb) => (
                      <SelectItem key={kb.id} value={kb.id}>
                        {kb.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ai-app-chat-model">聊天模型</FieldLabel>
              <Select
                value={value.chat_model_id ?? "none"}
                onValueChange={(next) =>
                  patch({
                    chat_model_id:
                      String(next) === "none" ? null : String(next),
                  })
                }
              >
                <SelectTrigger id="ai-app-chat-model" className="w-full">
                  <SelectValue>
                    {resolveModelLabel(models, providers, value.chat_model_id)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">未选择聊天模型</SelectItem>
                    {chatModels.map((model) => (
                      <SelectItem key={model.id} value={model.id}>
                        {resolveModelLabel(models, providers, model.id)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="ai-app-greeting">开场白</FieldLabel>
            <Input
              id="ai-app-greeting"
              value={value.greeting}
              placeholder="你好，有什么可以帮你？"
              onChange={(event) => patch({ greeting: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-app-system-prompt">系统提示词</FieldLabel>
            <Textarea
              id="ai-app-system-prompt"
              rows={3}
              value={value.system_prompt}
              placeholder="只依据提供的博客内容回答问题。"
              onChange={(event) => patch({ system_prompt: event.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ai-app-top-k">Top K</FieldLabel>
              <Input
                id="ai-app-top-k"
                type="number"
                min={1}
                max={20}
                value={value.top_k}
                onChange={(event) =>
                  patch({ top_k: Number(event.target.value) })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ai-app-threshold">相似度阈值（0-1）</FieldLabel>
              <Input
                id="ai-app-threshold"
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={value.similarity_threshold}
                onChange={(event) =>
                  patch({ similarity_threshold: Number(event.target.value) })
                }
              />
            </Field>
          </div>
          <Field orientation="horizontal">
            <Switch
              id="ai-app-enabled"
              checked={value.enabled}
              onCheckedChange={(checked) => patch({ enabled: Boolean(checked) })}
            />
            <FieldLabel htmlFor="ai-app-enabled">启用该问答应用</FieldLabel>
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
