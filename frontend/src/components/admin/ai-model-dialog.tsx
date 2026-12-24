"use client";

import { useState } from "react";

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
import type { AIModelConfig, AIProviderConfig } from "@/hooks/use-settings";

import {
  CAPABILITY_LABELS,
  providerName,
  type Capability,
} from "./ai-settings-model";

export function AiModelDialog({
  index,
  initialModel,
  providers,
  onClose,
  onSave,
}: {
  index: number | null;
  initialModel: AIModelConfig;
  providers: AIProviderConfig[];
  onClose: () => void;
  onSave: (model: AIModelConfig) => void;
}) {
  const [value, setValue] = useState<AIModelConfig>(() => ({
    ...initialModel,
    capabilities: initialModel.capabilities?.length
      ? [...initialModel.capabilities]
      : ["chat"],
  }));

  function patch(patchValue: Partial<AIModelConfig>) {
    setValue((current) => ({ ...current, ...patchValue }));
  }

  function toggleCapability(capability: Capability, checked: boolean) {
    setValue((current) => {
      const existing = current.capabilities ?? [];
      let next: Capability[];
      if (checked) {
        next = Array.from(new Set([...existing, capability]));
      } else {
        if (existing.length <= 1) return current;
        next = existing.filter((item) => item !== capability);
      }
      return { ...current, capabilities: next };
    });
  }

  function save() {
    if (!value.model_id.trim() || !value.provider_id) return;
    onSave(value);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{index === null ? "添加模型" : "编辑模型"}</DialogTitle>
          <DialogDescription>
            模型 ID 为供应商侧的模型标识，例如 deepseek-chat、gpt-4o。
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="ai-model-provider">所属供应商</FieldLabel>
            <Select
              value={value.provider_id}
              onValueChange={(next) => patch({ provider_id: String(next ?? "") })}
            >
              <SelectTrigger id="ai-model-provider" className="w-full">
                <SelectValue>{providerName(providers, value.provider_id)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {providers.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-model-id">模型 ID</FieldLabel>
            <Input
              id="ai-model-id"
              value={value.model_id}
              placeholder="deepseek-chat"
              onChange={(event) => patch({ model_id: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-model-display-name">显示名称（可选）</FieldLabel>
            <Input
              id="ai-model-display-name"
              value={value.display_name}
              placeholder="留空时使用模型 ID"
              onChange={(event) => patch({ display_name: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>模型能力</FieldLabel>
            <div className="flex flex-wrap gap-3">
              {(Object.keys(CAPABILITY_LABELS) as Capability[]).map((capability) => (
                <label key={capability} className="flex items-center gap-1.5 text-xs">
                  <Checkbox
                    checked={(value.capabilities ?? ["chat"]).includes(capability)}
                    onCheckedChange={(checked) =>
                      toggleCapability(capability, Boolean(checked))
                    }
                    aria-label={CAPABILITY_LABELS[capability]}
                  />
                  {CAPABILITY_LABELS[capability]}
                </label>
              ))}
            </div>
          </Field>
          <Field orientation="horizontal">
            <Switch
              id="ai-model-enabled"
              checked={value.enabled}
              onCheckedChange={(checked) => patch({ enabled: Boolean(checked) })}
            />
            <FieldLabel htmlFor="ai-model-enabled">启用该模型</FieldLabel>
          </Field>
        </FieldGroup>
        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button disabled={!value.model_id.trim()} onClick={save}>
            确定
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
