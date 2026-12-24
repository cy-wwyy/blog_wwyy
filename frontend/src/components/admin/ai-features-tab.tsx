"use client";

import { BotIcon } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import {
  FEATURE_DEFS,
  META_FIELD_LABELS,
  resolveModelLabel,
  type AiDraft,
  type FeatureDraft,
  type FeatureKey,
  type MetaField,
} from "./ai-settings-model";

export function AiFeaturesTab({
  draft,
  setDraft,
}: {
  draft: AiDraft;
  setDraft: Dispatch<SetStateAction<AiDraft>>;
}) {
  function updateFeature(key: FeatureKey, patch: Partial<FeatureDraft>) {
    setDraft((current) => ({
      ...current,
      features: {
        ...current.features,
        [key]: { ...current.features[key], ...patch },
      },
    }));
  }

  function toggleMetaField(field: MetaField, checked: boolean) {
    setDraft((current) => {
      const currentFields = current.features.meta_fields;
      const next = checked
        ? Array.from(new Set([...currentFields, field]))
        : currentFields.filter((item) => item !== field);
      return { ...current, features: { ...current.features, meta_fields: next } };
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Alert>
        <BotIcon />
        <AlertTitle>AI 助手功能开关</AlertTitle>
        <AlertDescription>
          对应 Halo AI 助手插件设置。Copilot、文章属性生成与文章总结在 Halo 中为免费功能；
          Editor Agent 与 RAG 智能问答需要专业版/商城版许可证。这里仅记录开关与所选模型。
        </AlertDescription>
      </Alert>
      {draft.models.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          尚未配置模型，请先在「模型服务」中添加供应商和模型。
        </p>
      ) : null}
      {FEATURE_DEFS.map((definition) => {
        const feature = draft.features[definition.key];
        return (
          <div
            key={definition.key}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold">{definition.title}</h3>
                  <Badge variant={definition.requiresLicense ? "outline" : "secondary"}>
                    {definition.requiresLicense ? "需许可证" : "免费"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{definition.description}</p>
              </div>
              <Switch
                checked={feature.enabled}
                onCheckedChange={(checked) =>
                  updateFeature(definition.key, { enabled: Boolean(checked) })
                }
                aria-label={`启用${definition.title}`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">使用模型</span>
              <Select
                value={feature.model_id ?? "none"}
                onValueChange={(value) =>
                  updateFeature(definition.key, {
                    model_id: String(value) === "none" ? null : String(value),
                  })
                }
              >
                <SelectTrigger className="w-64">
                  <SelectValue>
                    {resolveModelLabel(draft.models, draft.providers, feature.model_id)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">未选择模型</SelectItem>
                    {draft.models.map((model) => (
                      <SelectItem key={model.id} value={model.id}>
                        {resolveModelLabel(draft.models, draft.providers, model.id)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {definition.key === "article_meta" ? (
              <div className="flex flex-col gap-2">
                <span className="text-xs text-muted-foreground">生成字段</span>
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(META_FIELD_LABELS) as MetaField[]).map((field) => (
                    <label key={field} className="flex items-center gap-1.5 text-xs">
                      <Checkbox
                        checked={draft.features.meta_fields.includes(field)}
                        onCheckedChange={(checked) =>
                          toggleMetaField(field, Boolean(checked))
                        }
                        aria-label={`生成${META_FIELD_LABELS[field]}`}
                      />
                      {META_FIELD_LABELS[field]}
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
