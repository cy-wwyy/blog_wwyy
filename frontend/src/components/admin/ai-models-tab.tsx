"use client";

import {
  BotIcon,
  KeyRoundIcon,
  PencilIcon,
  PlugZapIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useTestAIProvider } from "@/hooks/use-ai";
import type { AIProviderConfig } from "@/hooks/use-settings";

import {
  CAPABILITY_LABELS,
  PROVIDER_PRESETS,
  providerName,
  type AiDraft,
  type Capability,
  type DeleteKind,
} from "./ai-settings-model";

export function AiModelsTab({
  draft,
  setDraft,
  onAddProvider,
  onEditProvider,
  onDiscoverProvider,
  onAddModel,
  onEditModel,
  onDelete,
}: {
  draft: AiDraft;
  setDraft: Dispatch<SetStateAction<AiDraft>>;
  onAddProvider: () => void;
  onEditProvider: (index: number) => void;
  onDiscoverProvider: (index: number) => void;
  onAddModel: () => void;
  onEditModel: (index: number) => void;
  onDelete: (kind: DeleteKind, id: string, name: string) => void;
}) {
  const testProvider = useTestAIProvider();
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);

  async function handleCardTest(provider: AIProviderConfig) {
    setTestingProviderId(provider.id);
    try {
      const result = await testProvider.mutateAsync({
        provider,
        proxy_url: draft.proxy_url,
      });
      toast.add({
        title: result.success ? "连接成功" : "连接失败",
        description: result.message,
        type: result.success ? "success" : "error",
      });
    } catch (error) {
      toast.add({
        title: "连接失败",
        description: (error as Error).message,
        type: "error",
      });
    } finally {
      setTestingProviderId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">全局代理</h2>
        <Field>
          <FieldLabel htmlFor="ai-proxy-url">代理地址（可选）</FieldLabel>
          <Input
            id="ai-proxy-url"
            value={draft.proxy_url}
            placeholder="http://127.0.0.1:7890"
            onChange={(event) =>
              setDraft((current) => ({ ...current, proxy_url: event.target.value }))
            }
          />
          <FieldDescription>
            对应 Halo AI Foundation 的代理设置，仅在后续接入 AI 调用时生效。
          </FieldDescription>
        </Field>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">模型供应商</h2>
            <p className="text-xs text-muted-foreground">
              管理供应商类型、Base URL 与 API Key，对应 Halo 的 AI Foundation。
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onAddProvider}>
            <PlusIcon data-icon="inline-start" />
            添加供应商
          </Button>
        </div>
        {draft.providers.length === 0 ? (
          <Empty className="py-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <KeyRoundIcon />
              </EmptyMedia>
              <EmptyTitle>还没有模型供应商</EmptyTitle>
              <EmptyDescription>
                添加一个供应商并配置 API Key 后，就可以继续添加模型。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {draft.providers.map((provider, index) => (
              <Card key={provider.id} className="rounded-xl">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <span className="truncate">{provider.name}</span>
                        {provider.enabled ? (
                          <Badge variant="secondary">已启用</Badge>
                        ) : (
                          <Badge variant="outline">已停用</Badge>
                        )}
                      </CardTitle>
                      <CardDescription>
                        {PROVIDER_PRESETS.find(
                          (item) => item.id === provider.provider_type
                        )?.label ?? provider.provider_type}
                      </CardDescription>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`编辑供应商 ${provider.name}`}
                        onClick={() => onEditProvider(index)}
                      >
                        <PencilIcon data-icon="inline-start" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        aria-label={`删除供应商 ${provider.name}`}
                        onClick={() => onDelete("provider", provider.id, provider.name)}
                      >
                        <Trash2Icon data-icon="inline-start" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
                  <div className="flex flex-col gap-1">
                    <span className="truncate font-mono">
                      {provider.base_url || "使用供应商默认地址"}
                    </span>
                    <span className="font-mono">
                      API Key：{provider.api_key ? "已配置" : "未配置"} · 已添加模型：
                      {draft.models.filter((item) => item.provider_id === provider.id).length}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={testingProviderId === provider.id}
                      onClick={() => void handleCardTest(provider)}
                    >
                      {testingProviderId === provider.id ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <PlugZapIcon data-icon="inline-start" />
                      )}
                      测试连接
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onDiscoverProvider(index)}
                    >
                      <RefreshCwIcon data-icon="inline-start" />
                      获取模型
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">模型列表</h2>
            <p className="text-xs text-muted-foreground">
              为供应商添加语言、Embedding、Rerank 或图像生成模型。
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={draft.providers.length === 0}
            onClick={onAddModel}
          >
            <PlusIcon data-icon="inline-start" />
            添加模型
          </Button>
        </div>
        {draft.models.length === 0 ? (
          <Empty className="py-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BotIcon />
              </EmptyMedia>
              <EmptyTitle>还没有模型</EmptyTitle>
              <EmptyDescription>
                添加模型后，可以在「助手功能」或「智能问答」中引用。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">显示名称</th>
                  <th className="px-3 py-2 text-left font-medium">模型 ID</th>
                  <th className="px-3 py-2 text-left font-medium">供应商</th>
                  <th className="px-3 py-2 text-left font-medium">能力</th>
                  <th className="px-3 py-2 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {draft.models.map((model, index) => (
                  <tr key={model.id} className="border-t border-border">
                    <td className="px-3 py-2">
                      {model.display_name || model.model_id}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{model.model_id}</td>
                    <td className="px-3 py-2 text-xs">
                      {providerName(draft.providers, model.provider_id)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {(model.capabilities ?? ["chat"]).map((capability) => (
                          <Badge key={capability} variant="outline">
                            {CAPABILITY_LABELS[capability as Capability]}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑模型 ${model.model_id}`}
                          onClick={() => onEditModel(index)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除模型 ${model.model_id}`}
                          onClick={() =>
                            onDelete(
                              "model",
                              model.id,
                              model.display_name || model.model_id
                            )
                          }
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
