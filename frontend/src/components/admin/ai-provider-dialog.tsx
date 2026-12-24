"use client";

import {
  CircleAlertIcon,
  PlugZapIcon,
  RefreshCwIcon,
  SearchIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  useDiscoverAIProviderModels,
  useTestAIProvider,
  type AIDiscoveredModel,
} from "@/hooks/use-ai";
import type { AIModelConfig, AIProviderConfig } from "@/hooks/use-settings";

import {
  filterDiscoveredModels,
  PROVIDER_PRESETS,
} from "./ai-settings-model";

export interface ProviderDiscoverySync {
  discoveredModels: AIDiscoveredModel[];
  selectedModelIds: string[];
}

function providerForProbe(value: AIProviderConfig): AIProviderConfig {
  return { ...value, name: value.name.trim() || "未命名供应商" };
}

export function AiProviderDialog({
  index,
  initialProvider,
  proxyUrl,
  models,
  autoDiscover = false,
  onClose,
  onSave,
}: {
  index: number | null;
  initialProvider: AIProviderConfig;
  proxyUrl: string;
  models: AIModelConfig[];
  autoDiscover?: boolean;
  onClose: () => void;
  onSave: (provider: AIProviderConfig, sync: ProviderDiscoverySync | null) => void;
}) {
  const testProvider = useTestAIProvider();
  const discoverModels = useDiscoverAIProviderModels();
  const { mutateAsync: discoverAsync } = discoverModels;

  const [value, setValue] = useState<AIProviderConfig>(() => ({
    ...initialProvider,
  }));
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(autoDiscover);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [discoveredModels, setDiscoveredModels] = useState<AIDiscoveredModel[]>([]);
  const [discoveredForProviderId, setDiscoveredForProviderId] = useState<
    string | null
  >(() => (autoDiscover ? initialProvider.id : null));
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [modelSearch, setModelSearch] = useState("");

  function patch(patchValue: Partial<AIProviderConfig>) {
    setValue((current) => ({ ...current, ...patchValue }));
    setTestResult(null);
    if (
      "provider_type" in patchValue ||
      "base_url" in patchValue ||
      "api_key" in patchValue
    ) {
      setDiscoveredModels([]);
      setDiscoveredForProviderId(null);
      setSelectedModelIds([]);
      setDiscoveryError(null);
      setModelSearch("");
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testProvider.mutateAsync({
        provider: providerForProbe(value),
        proxy_url: proxyUrl,
      });
      setTestResult({ success: result.success, message: result.message });
    } catch (error) {
      setTestResult({ success: false, message: (error as Error).message });
    } finally {
      setTesting(false);
    }
  }

  function existingModelIdsFor(providerId: string): string[] {
    return models
      .filter((item) => item.provider_id === providerId)
      .map((item) => item.model_id);
  }

  async function runDiscover(providerValue: AIProviderConfig) {
    const provider = providerForProbe(providerValue);
    const existingModelIds = existingModelIdsFor(provider.id);
    setDiscoveryLoading(true);
    setDiscoveryError(null);
    setDiscoveredModels([]);
    setDiscoveredForProviderId(provider.id);
    setSelectedModelIds([]);
    setModelSearch("");
    try {
      const result = await discoverAsync({
        provider,
        proxy_url: proxyUrl,
      });
      const found = result.models ?? [];
      setDiscoveredModels(found);
      const available = new Set(found.map((item) => item.id));
      setSelectedModelIds(existingModelIds.filter((id) => available.has(id)));
    } catch (error) {
      setDiscoveryError((error as Error).message);
    } finally {
      setDiscoveryLoading(false);
    }
  }

  useEffect(() => {
    if (!autoDiscover) return;
    let cancelled = false;
    const provider = providerForProbe(initialProvider);
    const existingModelIds = models
      .filter((item) => item.provider_id === provider.id)
      .map((item) => item.model_id);
    discoverAsync({ provider, proxy_url: proxyUrl })
      .then((result) => {
        if (cancelled) return;
        const found = result.models ?? [];
        setDiscoveredModels(found);
        const available = new Set(found.map((item) => item.id));
        setSelectedModelIds(existingModelIds.filter((id) => available.has(id)));
      })
      .catch((error) => {
        if (!cancelled) setDiscoveryError((error as Error).message);
      })
      .finally(() => {
        if (!cancelled) setDiscoveryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [autoDiscover, discoverAsync, initialProvider, models, proxyUrl]);

  function toggleDiscoveredModel(id: string, checked: boolean) {
    setSelectedModelIds((current) =>
      checked
        ? Array.from(new Set([...current, id]))
        : current.filter((item) => item !== id)
    );
  }

  function save() {
    if (!value.name.trim()) return;
    const shouldSyncModels =
      discoveredModels.length > 0 && discoveredForProviderId === value.id;
    onSave(
      value,
      shouldSyncModels ? { discoveredModels, selectedModelIds } : null
    );
  }

  const filteredDiscovered = filterDiscoveredModels(
    discoveredModels,
    modelSearch
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {index === null ? "添加模型供应商" : "编辑模型供应商"}
          </DialogTitle>
          <DialogDescription>
            配置供应商类型、接口地址与 API Key；Base URL 留空时使用供应商默认地址。
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="ai-provider-name">显示名称</FieldLabel>
            <Input
              id="ai-provider-name"
              value={value.name}
              placeholder="例如：DeepSeek 生产"
              onChange={(event) => patch({ name: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-provider-type">供应商类型</FieldLabel>
            <Select
              value={value.provider_type}
              onValueChange={(next) => {
                const nextType = String(next ?? "openai");
                const previousPreset = PROVIDER_PRESETS.find(
                  (item) => item.id === value.provider_type
                )?.baseUrl;
                const nextPreset = PROVIDER_PRESETS.find(
                  (item) => item.id === nextType
                )?.baseUrl;
                const baseUrl =
                  !value.base_url || value.base_url === previousPreset
                    ? (nextPreset ?? "")
                    : value.base_url;
                patch({
                  provider_type: nextType,
                  base_url: baseUrl,
                });
              }}
            >
              <SelectTrigger id="ai-provider-type" className="w-full">
                <SelectValue>
                  {PROVIDER_PRESETS.find(
                    (item) => item.id === value.provider_type
                  )?.label ?? value.provider_type}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {PROVIDER_PRESETS.map((preset) => (
                    <SelectItem key={preset.id} value={preset.id}>
                      {preset.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-provider-base-url">Base URL</FieldLabel>
            <Input
              id="ai-provider-base-url"
              value={value.base_url}
              placeholder="https://api.example.com/v1"
              onChange={(event) => patch({ base_url: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ai-provider-api-key">API Key</FieldLabel>
            <Input
              id="ai-provider-api-key"
              type="password"
              autoComplete="off"
              value={value.api_key}
              placeholder="sk-..."
              onChange={(event) => patch({ api_key: event.target.value })}
            />
            <FieldDescription>API Key 仅保存在后台设置中，不会暴露给公开接口。</FieldDescription>
          </Field>
          <Field orientation="horizontal">
            <Switch
              id="ai-provider-enabled"
              checked={value.enabled}
              onCheckedChange={(checked) => patch({ enabled: Boolean(checked) })}
            />
            <FieldLabel htmlFor="ai-provider-enabled">启用该供应商</FieldLabel>
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={testing || discoveryLoading}
              onClick={() => void handleTestConnection()}
            >
              {testing ? (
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
              disabled={testing || discoveryLoading}
              onClick={() => void runDiscover(value)}
            >
              {discoveryLoading ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <RefreshCwIcon data-icon="inline-start" />
              )}
              获取模型列表
            </Button>
            <span className="text-xs text-muted-foreground">
              使用当前填写的地址与 API Key（未保存也可测试）
            </span>
          </div>
          {testResult ? (
            <Alert variant={testResult.success ? "default" : "destructive"}>
              {testResult.success ? (
                <PlugZapIcon />
              ) : (
                <CircleAlertIcon />
              )}
              <AlertTitle>
                {testResult.success ? "连接成功" : "连接失败"}
              </AlertTitle>
              <AlertDescription>{testResult.message}</AlertDescription>
            </Alert>
          ) : null}
          {discoveryError ? (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertTitle>获取模型列表失败</AlertTitle>
              <AlertDescription>{discoveryError}</AlertDescription>
            </Alert>
          ) : null}
          {discoveredForProviderId === value.id &&
          !discoveryLoading &&
          !discoveryError ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium">
                  发现 {discoveredModels.length} 个模型，已选择{" "}
                  {selectedModelIds.length} 个
                </span>
                {discoveredModels.length > 0 ? (
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setSelectedModelIds(
                          discoveredModels.map((item) => item.id)
                        )
                      }
                    >
                      全选
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedModelIds([])}
                    >
                      清空
                    </Button>
                  </div>
                ) : null}
              </div>
              {discoveredModels.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  供应商未返回模型列表，可以先关闭弹窗，再手动添加模型。
                </p>
              ) : (
                <>
                  <div className="relative">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="h-8 pl-8 text-xs"
                      value={modelSearch}
                      placeholder="搜索模型 ID 或名称"
                      onChange={(event) => setModelSearch(event.target.value)}
                    />
                  </div>
                  <div className="flex max-h-52 flex-col gap-1 overflow-y-auto">
                    {filteredDiscovered.length === 0 ? (
                      <p className="px-1 py-2 text-xs text-muted-foreground">
                        没有匹配的模型
                      </p>
                    ) : (
                      filteredDiscovered.map((item) => (
                        <label
                          key={item.id}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-muted/60"
                        >
                          <Checkbox
                            checked={selectedModelIds.includes(item.id)}
                            onCheckedChange={(checked) =>
                              toggleDiscoveredModel(item.id, Boolean(checked))
                            }
                            aria-label={`选择模型 ${item.id}`}
                          />
                          <span className="truncate font-mono">{item.id}</span>
                          {item.name && item.name !== item.id ? (
                            <span className="truncate text-muted-foreground">
                              {item.name}
                            </span>
                          ) : null}
                        </label>
                      ))
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    保存后会以默认能力类型添加到模型列表，可在模型列表中继续编辑能力与显示名称。
                  </p>
                </>
              )}
            </div>
          ) : null}
        </FieldGroup>
        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button
            disabled={!value.name.trim() || testing || discoveryLoading}
            onClick={save}
          >
            确定
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
