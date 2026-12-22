"use client";

import {
  BotIcon,
  BookOpenIcon,
  CircleAlertIcon,
  KeyRoundIcon,
  PencilIcon,
  PlugZapIcon,
  PlusIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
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
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import {
  useDiscoverAIProviderModels,
  useTestAIProvider,
  type AIDiscoveredModel,
} from "@/hooks/use-ai";
import {
  useAdminSettings,
  useUpdateSetting,
  type AIKnowledgeBase,
  type AIModelConfig,
  type AIProviderConfig,
  type AIQaApp,
  type AISettings,
} from "@/hooks/use-settings";

type FeatureKey = "copilot" | "article_meta" | "article_summary" | "editor_agent" | "rag_qa";
type Capability = "chat" | "embedding" | "rerank" | "image";
type MetaField = "title" | "slug" | "summary" | "category" | "tags";

type FeatureDraft = { enabled: boolean; model_id: string | null };
type FeaturesDraft = Record<FeatureKey, FeatureDraft> & { meta_fields: MetaField[] };

interface AiDraft {
  proxy_url: string;
  providers: AIProviderConfig[];
  models: AIModelConfig[];
  features: FeaturesDraft;
  knowledge_bases: AIKnowledgeBase[];
  qa_apps: AIQaApp[];
}

const PROVIDER_PRESETS: Array<{ id: string; label: string; baseUrl: string }> = [
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  { id: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com" },
  { id: "kimi", label: "Kimi（月之暗面）", baseUrl: "https://api.moonshot.cn/v1" },
  { id: "siliconflow", label: "硅基流动 SiliconFlow", baseUrl: "https://api.siliconflow.cn/v1" },
  { id: "dashscope", label: "阿里云百炼", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1" },
  { id: "doubao", label: "豆包", baseUrl: "https://ark.cn-beijing.volces.com/api/v3" },
  { id: "zhipuai", label: "智谱 ZhipuAI", baseUrl: "https://open.bigmodel.cn/api/paas/v4" },
  { id: "ernie", label: "文心一言", baseUrl: "https://qianfan.baidubce.com/v2" },
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  { id: "ollama", label: "Ollama（本地）", baseUrl: "http://127.0.0.1:11434/v1" },
  { id: "openailike", label: "OpenAI 兼容（自定义）", baseUrl: "" },
  { id: "minimax", label: "MiniMax", baseUrl: "https://api.minimax.chat/v1" },
  { id: "aihubmix", label: "AIHubMix", baseUrl: "https://aihubmix.com/v1" },
  { id: "gitee-moark", label: "Gitee 模力方舟", baseUrl: "https://ai.gitee.com/v1" },
  { id: "xiaomi-mimo", label: "小米 MiMo", baseUrl: "" },
];

const FEATURE_DEFS: Array<{
  key: FeatureKey;
  title: string;
  description: string;
  requiresLicense: boolean;
}> = [
  {
    key: "copilot",
    title: "编辑器 Copilot",
    description: "在编辑器中根据上下文续写正文内容。",
    requiresLicense: false,
  },
  {
    key: "article_meta",
    title: "文章属性生成",
    description: "自动生成标题、别名、摘要、分类与标签，可选择需要生成的字段。",
    requiresLicense: false,
  },
  {
    key: "article_summary",
    title: "文章自动总结",
    description: "自动生成文章摘要，并可在前台展示总结小部件。",
    requiresLicense: false,
  },
  {
    key: "editor_agent",
    title: "Editor Agent",
    description: "阅读当前文章，按指令执行写作、改写、联网调研、附件检索、图片生成与修改审批。",
    requiresLicense: true,
  },
  {
    key: "rag_qa",
    title: "RAG 智能问答",
    description: "基于知识库创建问答应用，用于站内搜索弹窗、悬浮气泡或编辑器问答面板。",
    requiresLicense: true,
  },
];

const CAPABILITY_LABELS: Record<Capability, string> = {
  chat: "文本对话",
  embedding: "Embedding",
  rerank: "Rerank",
  image: "图像生成",
};

const META_FIELD_LABELS: Record<MetaField, string> = {
  title: "标题",
  slug: "别名",
  summary: "摘要",
  category: "分类",
  tags: "标签",
};

function newId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

function inferCapabilities(modelId: string): Capability[] {
  const id = modelId.toLowerCase();
  if (/(embed|bge-|text-embedding|gte-|e5-|m3e)/.test(id)) return ["embedding"];
  if (/rerank/.test(id)) return ["rerank"];
  if (/(dall-e|gpt-image|image|flux|stable-diffusion|midjourney|imagen|wanx|seedream|cogview)/.test(id)) {
    return ["image"];
  }
  return ["chat"];
}

function normalizeFeature(value?: { enabled?: boolean; model_id?: string | null } | null): FeatureDraft {
  return { enabled: Boolean(value?.enabled), model_id: value?.model_id ?? null };
}

function normalizeAi(ai?: AISettings | null): AiDraft {
  const features = ai?.features;
  return {
    proxy_url: ai?.proxy_url ?? "",
    providers: (ai?.providers ?? []).map((item) => ({
      ...item,
      base_url: item.base_url ?? "",
      api_key: item.api_key ?? "",
      enabled: item.enabled ?? true,
    })),
    models: (ai?.models ?? []).map((item) => ({
      ...item,
      display_name: item.display_name ?? "",
      capabilities: item.capabilities?.length ? item.capabilities : ["chat"],
      enabled: item.enabled ?? true,
    })),
    features: {
      copilot: normalizeFeature(features?.copilot),
      article_meta: normalizeFeature(features?.article_meta),
      article_summary: normalizeFeature(features?.article_summary),
      editor_agent: normalizeFeature(features?.editor_agent),
      rag_qa: normalizeFeature(features?.rag_qa),
      meta_fields: features?.meta_fields?.length
        ? [...features.meta_fields]
        : ["title", "slug", "summary", "category", "tags"],
    },
    knowledge_bases: (ai?.knowledge_bases ?? []).map((item) => ({
      ...item,
      embedding_model_id: item.embedding_model_id ?? null,
      vector_dimension: item.vector_dimension ?? null,
      content_scope: item.content_scope ?? "posts",
    })),
    qa_apps: (ai?.qa_apps ?? []).map((item) => ({
      ...item,
      knowledge_base_id: item.knowledge_base_id ?? null,
      chat_model_id: item.chat_model_id ?? null,
      greeting: item.greeting ?? "",
      system_prompt: item.system_prompt ?? "",
      top_k: item.top_k ?? 5,
      similarity_threshold: item.similarity_threshold ?? 0.7,
      enabled: item.enabled ?? false,
    })),
  };
}

export function AdminAiSettingsView() {
  const settingsQuery = useAdminSettings();
  const updateSetting = useUpdateSetting();
  const initialized = useRef(false);
  const [tab, setTab] = useState<"models" | "features" | "rag">("models");
  const [draft, setDraft] = useState<AiDraft>(() => normalizeAi());
  const [providerDialog, setProviderDialog] = useState<{
    index: number | null;
    value: AIProviderConfig;
  } | null>(null);
  const [modelDialog, setModelDialog] = useState<{
    index: number | null;
    value: AIModelConfig;
  } | null>(null);
  const [kbDialog, setKbDialog] = useState<{
    index: number | null;
    value: AIKnowledgeBase;
  } | null>(null);
  const [appDialog, setAppDialog] = useState<{
    index: number | null;
    value: AIQaApp;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "provider" | "model" | "kb" | "app";
    id: string;
    name: string;
  } | null>(null);
  const testProvider = useTestAIProvider();
  const discoverModels = useDiscoverAIProviderModels();
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [discoveredModels, setDiscoveredModels] = useState<AIDiscoveredModel[]>([]);
  const [discoveredForProviderId, setDiscoveredForProviderId] = useState<string | null>(
    null
  );
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [modelSearch, setModelSearch] = useState("");

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data || initialized.current) return;
    initialized.current = true;
    setDraft(normalizeAi(data.ai));
  }, [settingsQuery.data]);

  async function handleSave() {
    try {
      const saved = await updateSetting.mutateAsync({
        key: "ai",
        value: draft as unknown as Record<string, unknown>,
      });
      if (saved?.ai) setDraft(normalizeAi(saved.ai));
      toast.add({ title: "AI 配置已保存", type: "success" });
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  function providerName(providerId: string): string {
    return draft.providers.find((item) => item.id === providerId)?.name ?? "未知供应商";
  }

  function modelLabel(modelId: string | null | undefined): string {
    if (!modelId) return "未选择模型";
    const model = draft.models.find((item) => item.id === modelId);
    if (!model) return "未知模型";
    const name = model.display_name || model.model_id;
    return `${name}（${providerName(model.provider_id)}）`;
  }

  function resetProbeState() {
    setTesting(false);
    setTestResult(null);
    setDiscoveryLoading(false);
    setDiscoveryError(null);
    setDiscoveredModels([]);
    setDiscoveredForProviderId(null);
    setSelectedModelIds([]);
    setModelSearch("");
  }

  function closeProviderDialog() {
    setProviderDialog(null);
    resetProbeState();
  }

  function providerForProbe(value: AIProviderConfig): AIProviderConfig {
    return { ...value, name: value.name.trim() || "未命名供应商" };
  }

  function patchProviderDialog(patch: Partial<AIProviderConfig>) {
    setProviderDialog((current) =>
      current ? { ...current, value: { ...current.value, ...patch } } : current
    );
    setTestResult(null);
    if (
      "provider_type" in patch ||
      "base_url" in patch ||
      "api_key" in patch
    ) {
      setDiscoveredModels([]);
      setDiscoveredForProviderId(null);
      setSelectedModelIds([]);
      setDiscoveryError(null);
      setModelSearch("");
    }
  }

  async function handleTestConnection(providerValue?: AIProviderConfig) {
    const source = providerValue ?? providerDialog?.value;
    if (!source) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testProvider.mutateAsync({
        provider: providerForProbe(source),
        proxy_url: draft.proxy_url,
      });
      setTestResult({ success: result.success, message: result.message });
    } catch (error) {
      setTestResult({ success: false, message: (error as Error).message });
    } finally {
      setTesting(false);
    }
  }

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

  async function handleDiscoverModels(providerValue?: AIProviderConfig) {
    const source = providerValue ?? providerDialog?.value;
    if (!source) return;
    const provider = providerForProbe(source);
    const existingModelIds = draft.models
      .filter((item) => item.provider_id === provider.id)
      .map((item) => item.model_id);
    setDiscoveryLoading(true);
    setDiscoveryError(null);
    setDiscoveredModels([]);
    setDiscoveredForProviderId(provider.id);
    setSelectedModelIds([]);
    setModelSearch("");
    try {
      const result = await discoverModels.mutateAsync({
        provider,
        proxy_url: draft.proxy_url,
      });
      const models = result.models ?? [];
      setDiscoveredModels(models);
      const available = new Set(models.map((item) => item.id));
      setSelectedModelIds(existingModelIds.filter((id) => available.has(id)));
    } catch (error) {
      setDiscoveryError((error as Error).message);
    } finally {
      setDiscoveryLoading(false);
    }
  }

  function toggleDiscoveredModel(id: string, checked: boolean) {
    setSelectedModelIds((current) =>
      checked
        ? Array.from(new Set([...current, id]))
        : current.filter((item) => item !== id)
    );
  }

  function openProviderDialog(index: number | null, autoDiscover = false) {
    resetProbeState();
    if (index === null) {
      setProviderDialog({
        index: null,
        value: {
          id: newId("provider"),
          name: "",
          provider_type: "openai",
          base_url: PROVIDER_PRESETS[0].baseUrl,
          api_key: "",
          enabled: true,
        },
      });
      return;
    }
    const value = { ...draft.providers[index] };
    setProviderDialog({ index, value });
    if (autoDiscover) void handleDiscoverModels(value);
  }

  function saveProviderDialog() {
    if (!providerDialog || !providerDialog.value.name.trim()) return;
    const value = providerDialog.value;
    const index = providerDialog.index;
    const shouldSyncModels =
      discoveredModels.length > 0 && discoveredForProviderId === value.id;
    setDraft((current) => {
      const providers = [...current.providers];
      if (index === null) providers.push(value);
      else providers[index] = value;
      let models = [...current.models];
      if (shouldSyncModels) {
        const discoveredIds = new Set(discoveredModels.map((item) => item.id));
        const selectedIds = new Set(selectedModelIds);
        models = models.filter(
          (item) =>
            !(
              item.provider_id === value.id &&
              discoveredIds.has(item.model_id) &&
              !selectedIds.has(item.model_id)
            )
        );
        const existingIds = new Set(
          models
            .filter((item) => item.provider_id === value.id)
            .map((item) => item.model_id)
        );
        for (const item of discoveredModels) {
          if (!selectedIds.has(item.id) || existingIds.has(item.id)) continue;
          models.push({
            id: newId("model"),
            provider_id: value.id,
            model_id: item.id,
            display_name: item.name && item.name !== item.id ? item.name : "",
            capabilities: inferCapabilities(item.id),
            enabled: true,
          });
        }
      }
      return { ...current, providers, models };
    });
    closeProviderDialog();
  }

  function openModelDialog(index: number | null) {
    if (draft.providers.length === 0) {
      toast.add({ title: "请先添加模型供应商", type: "error" });
      return;
    }
    if (index === null) {
      setModelDialog({
        index: null,
        value: {
          id: newId("model"),
          provider_id: draft.providers[0].id,
          model_id: "",
          display_name: "",
          capabilities: ["chat"],
          enabled: true,
        },
      });
      return;
    }
    setModelDialog({
      index,
      value: {
        ...draft.models[index],
        capabilities: draft.models[index].capabilities?.length
          ? [...(draft.models[index].capabilities ?? [])]
          : ["chat"],
      },
    });
  }

  function saveModelDialog() {
    if (!modelDialog || !modelDialog.value.model_id.trim() || !modelDialog.value.provider_id) return;
    setDraft((current) => {
      const models = [...current.models];
      if (modelDialog.index === null) models.push(modelDialog.value);
      else models[modelDialog.index] = modelDialog.value;
      return { ...current, models };
    });
    setModelDialog(null);
  }

  function openKbDialog(index: number | null) {
    if (index === null) {
      setKbDialog({
        index: null,
        value: {
          id: newId("kb"),
          name: "",
          embedding_model_id: null,
          vector_dimension: null,
          content_scope: "posts",
        },
      });
      return;
    }
    setKbDialog({ index, value: { ...draft.knowledge_bases[index] } });
  }

  function saveKbDialog() {
    if (!kbDialog || !kbDialog.value.name.trim()) return;
    setDraft((current) => {
      const knowledge_bases = [...current.knowledge_bases];
      if (kbDialog.index === null) knowledge_bases.push(kbDialog.value);
      else knowledge_bases[kbDialog.index] = kbDialog.value;
      return { ...current, knowledge_bases };
    });
    setKbDialog(null);
  }

  function openAppDialog(index: number | null) {
    if (index === null) {
      setAppDialog({
        index: null,
        value: {
          id: newId("app"),
          name: "",
          knowledge_base_id: draft.knowledge_bases[0]?.id ?? null,
          chat_model_id: draft.models.find((item) => item.capabilities?.includes("chat"))?.id ?? null,
          greeting: "",
          system_prompt: "",
          top_k: 5,
          similarity_threshold: 0.7,
          enabled: false,
        },
      });
      return;
    }
    setAppDialog({ index, value: { ...draft.qa_apps[index] } });
  }

  function saveAppDialog() {
    if (!appDialog || !appDialog.value.name.trim()) return;
    if (
      !Number.isInteger(appDialog.value.top_k) ||
      appDialog.value.top_k < 1 ||
      appDialog.value.top_k > 20
    ) {
      toast.add({ title: "Top K 必须是 1 到 20 的整数", type: "error" });
      return;
    }
    if (
      Number.isNaN(appDialog.value.similarity_threshold) ||
      appDialog.value.similarity_threshold < 0 ||
      appDialog.value.similarity_threshold > 1
    ) {
      toast.add({ title: "相似度阈值必须在 0 到 1 之间", type: "error" });
      return;
    }
    setDraft((current) => {
      const qa_apps = [...current.qa_apps];
      if (appDialog.index === null) qa_apps.push(appDialog.value);
      else qa_apps[appDialog.index] = appDialog.value;
      return { ...current, qa_apps };
    });
    setAppDialog(null);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const { kind, id } = deleteTarget;
    setDraft((current) => {
      if (kind === "provider") {
        const removedModels = new Set(
          current.models.filter((item) => item.provider_id === id).map((item) => item.id)
        );
        const clearFeature = (feature: FeatureDraft): FeatureDraft =>
          feature.model_id && removedModels.has(feature.model_id)
            ? { ...feature, model_id: null }
            : feature;
        return {
          ...current,
          providers: current.providers.filter((item) => item.id !== id),
          models: current.models.filter((item) => item.provider_id !== id),
          features: {
            ...current.features,
            copilot: clearFeature(current.features.copilot),
            article_meta: clearFeature(current.features.article_meta),
            article_summary: clearFeature(current.features.article_summary),
            editor_agent: clearFeature(current.features.editor_agent),
            rag_qa: clearFeature(current.features.rag_qa),
          },
          knowledge_bases: current.knowledge_bases.map((item) =>
            item.embedding_model_id && removedModels.has(item.embedding_model_id)
              ? { ...item, embedding_model_id: null }
              : item
          ),
          qa_apps: current.qa_apps.map((item) =>
            item.chat_model_id && removedModels.has(item.chat_model_id)
              ? { ...item, chat_model_id: null }
              : item
          ),
        };
      }
      if (kind === "model") {
        const clearFeature = (feature: FeatureDraft): FeatureDraft =>
          feature.model_id === id ? { ...feature, model_id: null } : feature;
        return {
          ...current,
          models: current.models.filter((item) => item.id !== id),
          features: {
            ...current.features,
            copilot: clearFeature(current.features.copilot),
            article_meta: clearFeature(current.features.article_meta),
            article_summary: clearFeature(current.features.article_summary),
            editor_agent: clearFeature(current.features.editor_agent),
            rag_qa: clearFeature(current.features.rag_qa),
          },
          knowledge_bases: current.knowledge_bases.map((item) =>
            item.embedding_model_id === id ? { ...item, embedding_model_id: null } : item
          ),
          qa_apps: current.qa_apps.map((item) =>
            item.chat_model_id === id ? { ...item, chat_model_id: null } : item
          ),
        };
      }
      if (kind === "kb") {
        return {
          ...current,
          knowledge_bases: current.knowledge_bases.filter((item) => item.id !== id),
          qa_apps: current.qa_apps.map((item) =>
            item.knowledge_base_id === id ? { ...item, knowledge_base_id: null } : item
          ),
        };
      }
      return { ...current, qa_apps: current.qa_apps.filter((item) => item.id !== id) };
    });
    setDeleteTarget(null);
  }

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

  function toggleCapability(capability: Capability, checked: boolean) {
    setModelDialog((current) => {
      if (!current) return current;
      const existing = current.value.capabilities ?? [];
      let next: Capability[];
      if (checked) {
        next = Array.from(new Set([...existing, capability]));
      } else {
        if (existing.length <= 1) return current;
        next = existing.filter((item) => item !== capability);
      }
      return { ...current, value: { ...current.value, capabilities: next } };
    });
  }

  const chatModels = draft.models.filter((item) => item.capabilities?.includes("chat"));
  const embeddingModels = draft.models.filter((item) =>
    item.capabilities?.includes("embedding")
  );
  const normalizedSearch = modelSearch.trim().toLowerCase();
  const filteredDiscovered = discoveredModels.filter(
    (item) =>
      !normalizedSearch ||
      item.id.toLowerCase().includes(normalizedSearch) ||
      (item.name ?? "").toLowerCase().includes(normalizedSearch)
  );

  if (settingsQuery.isPending) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner /> 正在加载 AI 配置…
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>AI 配置加载失败</AlertTitle>
        <AlertDescription>{(settingsQuery.error as Error).message}</AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      <AdminPageActions>
        <Button onClick={() => void handleSave()} disabled={updateSetting.isPending}>
          {updateSetting.isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" />
          )}
          保存 AI 配置
        </Button>
      </AdminPageActions>

      <Alert>
        <SparklesIcon />
        <AlertTitle>AI 配置入口（独立配置，暂未接入系统）</AlertTitle>
        <AlertDescription>
          参考 Halo 官方 AI Foundation、AI 助手与智能问答插件的配置结构，将模型服务、助手功能与知识库配置集中在此页。
          当前仅保存配置，不会修改文章编辑器、文章生成、前台搜索或任何现有系统功能。
        </AlertDescription>
      </Alert>

      <section className="admin-glass-card flex flex-col gap-3 rounded-2xl p-4">
        <Tabs
          value={tab}
          onValueChange={(value) =>
            setTab(String(value ?? "models") as typeof tab)
          }
        >
          <TabsList>
            <TabsTrigger value="models">模型服务</TabsTrigger>
            <TabsTrigger value="features">助手功能</TabsTrigger>
            <TabsTrigger value="rag">智能问答</TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "models" ? (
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
                <Button variant="outline" size="sm" onClick={() => openProviderDialog(null)}>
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
                              onClick={() => openProviderDialog(index)}
                            >
                              <PencilIcon data-icon="inline-start" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:text-destructive"
                              aria-label={`删除供应商 ${provider.name}`}
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "provider",
                                  id: provider.id,
                                  name: provider.name,
                                })
                              }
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
                            onClick={() => openProviderDialog(index, true)}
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
                  onClick={() => openModelDialog(null)}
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
                          <td className="px-3 py-2 text-xs">{providerName(model.provider_id)}</td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {(model.capabilities ?? ["chat"]).map((capability) => (
                                <Badge key={capability} variant="outline">
                                  {CAPABILITY_LABELS[capability]}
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
                                onClick={() => openModelDialog(index)}
                              >
                                <PencilIcon data-icon="inline-start" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:text-destructive"
                                aria-label={`删除模型 ${model.model_id}`}
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: "model",
                                    id: model.id,
                                    name: model.display_name || model.model_id,
                                  })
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
        ) : null}

        {tab === "features" ? (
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
                        <SelectValue>{modelLabel(feature.model_id)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="none">未选择模型</SelectItem>
                          {draft.models.map((model) => (
                            <SelectItem key={model.id} value={model.id}>
                              {modelLabel(model.id)}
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
        ) : null}

        {tab === "rag" ? (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">知识库</h2>
                  <p className="text-xs text-muted-foreground">
                    对应 Halo「智能问答 → 知识库」：选择嵌入模型与内容范围，后续接入时再建立索引。
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => openKbDialog(null)}>
                  <PlusIcon data-icon="inline-start" />
                  新建知识库
                </Button>
              </div>
              {draft.knowledge_bases.length === 0 ? (
                <Empty className="py-6">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <BookOpenIcon />
                    </EmptyMedia>
                    <EmptyTitle>还没有知识库</EmptyTitle>
                    <EmptyDescription>
                      可以先保存知识库的嵌入模型、向量维度与内容范围配置。
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {draft.knowledge_bases.map((kb, index) => (
                    <Card key={kb.id} className="rounded-xl">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <CardTitle className="text-sm">{kb.name}</CardTitle>
                            <CardDescription>
                              {kb.content_scope === "pages" ? "独立页面" : "文章"}
                            </CardDescription>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`编辑知识库 ${kb.name}`}
                              onClick={() => openKbDialog(index)}
                            >
                              <PencilIcon data-icon="inline-start" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:text-destructive"
                              aria-label={`删除知识库 ${kb.name}`}
                              onClick={() =>
                                setDeleteTarget({ kind: "kb", id: kb.id, name: kb.name })
                              }
                            >
                              <Trash2Icon data-icon="inline-start" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-1 text-xs text-muted-foreground">
                        <span>嵌入模型：{modelLabel(kb.embedding_model_id)}</span>
                        <span>向量维度：{kb.vector_dimension ?? "自动"}</span>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">问答应用</h2>
                  <p className="text-xs text-muted-foreground">
                    对应 Halo「智能问答 → 应用」：配置知识库、聊天模型、提示词与检索参数。
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => openAppDialog(null)}>
                  <PlusIcon data-icon="inline-start" />
                  新建问答应用
                </Button>
              </div>
              {draft.qa_apps.length === 0 ? (
                <Empty className="py-6">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <BotIcon />
                    </EmptyMedia>
                    <EmptyTitle>还没有问答应用</EmptyTitle>
                    <EmptyDescription>
                      后续接入 RAG 后，可在这里为搜索弹窗或悬浮气泡选择问答应用。
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {draft.qa_apps.map((app, index) => (
                    <Card key={app.id} className="rounded-xl">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="text-sm">{app.name}</CardTitle>
                            {app.enabled ? (
                              <Badge variant="secondary">已启用</Badge>
                            ) : (
                              <Badge variant="outline">未启用</Badge>
                            )}
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`编辑问答应用 ${app.name}`}
                              onClick={() => openAppDialog(index)}
                            >
                              <PencilIcon data-icon="inline-start" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:text-destructive"
                              aria-label={`删除问答应用 ${app.name}`}
                              onClick={() =>
                                setDeleteTarget({ kind: "app", id: app.id, name: app.name })
                              }
                            >
                              <Trash2Icon data-icon="inline-start" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-1 text-xs text-muted-foreground">
                        <span>
                          知识库：
                          {draft.knowledge_bases.find((kb) => kb.id === app.knowledge_base_id)
                            ?.name ?? "未选择"}
                        </span>
                        <span>聊天模型：{modelLabel(app.chat_model_id)}</span>
                        <span>
                          检索：Top K {app.top_k} · 相似度阈值 {app.similarity_threshold}
                        </span>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <h2 className="text-sm font-semibold">前台场景（入口预留）</h2>
                <p className="text-xs text-muted-foreground">
                  Halo 中搜索弹窗、全局悬浮气泡与编辑器问答面板的场景配置，待后续接入系统时再启用。
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { title: "搜索弹窗", desc: "按路径范围挂载问答应用，替代或增强站内搜索。" },
                  { title: "全局悬浮气泡", desc: "配置位置、偏移、大小与圆角。" },
                  { title: "编辑器问答面板", desc: "在文章编辑器内基于知识库问答。" },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex flex-col gap-1.5 rounded-xl border border-dashed border-border p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{item.title}</span>
                      <Badge variant="outline">待接入</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <Dialog
        open={providerDialog !== null}
        onOpenChange={(open) => !open && closeProviderDialog()}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {providerDialog?.index === null ? "添加模型供应商" : "编辑模型供应商"}
            </DialogTitle>
            <DialogDescription>
              配置供应商类型、接口地址与 API Key；Base URL 留空时使用供应商默认地址。
            </DialogDescription>
          </DialogHeader>
          {providerDialog ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ai-provider-name">显示名称</FieldLabel>
                <Input
                  id="ai-provider-name"
                  value={providerDialog.value.name}
                  placeholder="例如：DeepSeek 生产"
                  onChange={(event) => patchProviderDialog({ name: event.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-provider-type">供应商类型</FieldLabel>
                <Select
                  value={providerDialog.value.provider_type}
                  onValueChange={(value) => {
                    const nextType = String(value ?? "openai");
                    const previousPreset = PROVIDER_PRESETS.find(
                      (item) => item.id === providerDialog.value.provider_type
                    )?.baseUrl;
                    const nextPreset = PROVIDER_PRESETS.find(
                      (item) => item.id === nextType
                    )?.baseUrl;
                    const baseUrl =
                      !providerDialog.value.base_url ||
                      providerDialog.value.base_url === previousPreset
                        ? (nextPreset ?? "")
                        : providerDialog.value.base_url;
                    patchProviderDialog({
                      provider_type: nextType,
                      base_url: baseUrl,
                    });
                  }}
                >
                  <SelectTrigger id="ai-provider-type" className="w-full">
                    <SelectValue>
                      {PROVIDER_PRESETS.find(
                        (item) => item.id === providerDialog.value.provider_type
                      )?.label ?? providerDialog.value.provider_type}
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
                  value={providerDialog.value.base_url}
                  placeholder="https://api.example.com/v1"
                  onChange={(event) =>
                    patchProviderDialog({ base_url: event.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-provider-api-key">API Key</FieldLabel>
                <Input
                  id="ai-provider-api-key"
                  type="password"
                  autoComplete="off"
                  value={providerDialog.value.api_key}
                  placeholder="sk-..."
                  onChange={(event) =>
                    patchProviderDialog({ api_key: event.target.value })
                  }
                />
                <FieldDescription>API Key 仅保存在后台设置中，不会暴露给公开接口。</FieldDescription>
              </Field>
              <Field orientation="horizontal">
                <Switch
                  id="ai-provider-enabled"
                  checked={providerDialog.value.enabled}
                  onCheckedChange={(checked) =>
                    patchProviderDialog({ enabled: Boolean(checked) })
                  }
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
                  onClick={() => void handleDiscoverModels()}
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
              {discoveredForProviderId === providerDialog.value.id &&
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
                            setSelectedModelIds(discoveredModels.map((item) => item.id))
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
          ) : null}
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => closeProviderDialog()}>
              取消
            </Button>
            <Button
              disabled={
                !providerDialog?.value.name.trim() || testing || discoveryLoading
              }
              onClick={saveProviderDialog}
            >
              确定
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={modelDialog !== null} onOpenChange={(open) => !open && setModelDialog(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{modelDialog?.index === null ? "添加模型" : "编辑模型"}</DialogTitle>
            <DialogDescription>
              模型 ID 为供应商侧的模型标识，例如 deepseek-chat、gpt-4o。
            </DialogDescription>
          </DialogHeader>
          {modelDialog ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ai-model-provider">所属供应商</FieldLabel>
                <Select
                  value={modelDialog.value.provider_id}
                  onValueChange={(value) =>
                    setModelDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: { ...current.value, provider_id: String(value ?? "") },
                          }
                        : current
                    )
                  }
                >
                  <SelectTrigger id="ai-model-provider" className="w-full">
                    <SelectValue>{providerName(modelDialog.value.provider_id)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {draft.providers.map((provider) => (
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
                  value={modelDialog.value.model_id}
                  placeholder="deepseek-chat"
                  onChange={(event) =>
                    setModelDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: { ...current.value, model_id: event.target.value },
                          }
                        : current
                    )
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-model-display-name">显示名称（可选）</FieldLabel>
                <Input
                  id="ai-model-display-name"
                  value={modelDialog.value.display_name}
                  placeholder="留空时使用模型 ID"
                  onChange={(event) =>
                    setModelDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: { ...current.value, display_name: event.target.value },
                          }
                        : current
                    )
                  }
                />
              </Field>
              <Field>
                <FieldLabel>模型能力</FieldLabel>
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(CAPABILITY_LABELS) as Capability[]).map((capability) => (
                    <label key={capability} className="flex items-center gap-1.5 text-xs">
                      <Checkbox
                        checked={(modelDialog.value.capabilities ?? ["chat"]).includes(capability)}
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
                  checked={modelDialog.value.enabled}
                  onCheckedChange={(checked) =>
                    setModelDialog((current) =>
                      current
                        ? { ...current, value: { ...current.value, enabled: Boolean(checked) } }
                        : current
                    )
                  }
                />
                <FieldLabel htmlFor="ai-model-enabled">启用该模型</FieldLabel>
              </Field>
            </FieldGroup>
          ) : null}
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setModelDialog(null)}>
              取消
            </Button>
            <Button
              disabled={!modelDialog?.value.model_id.trim()}
              onClick={saveModelDialog}
            >
              确定
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={kbDialog !== null} onOpenChange={(open) => !open && setKbDialog(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{kbDialog?.index === null ? "新建知识库" : "编辑知识库"}</DialogTitle>
            <DialogDescription>
              对应 Halo 智能问答的知识库配置；当前仅保存参数，不建立索引。
            </DialogDescription>
          </DialogHeader>
          {kbDialog ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ai-kb-name">知识库名称</FieldLabel>
                <Input
                  id="ai-kb-name"
                  value={kbDialog.value.name}
                  placeholder="例如：博客文章"
                  onChange={(event) =>
                    setKbDialog((current) =>
                      current
                        ? { ...current, value: { ...current.value, name: event.target.value } }
                        : current
                    )
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-kb-scope">内容范围</FieldLabel>
                <Select
                  value={kbDialog.value.content_scope}
                  onValueChange={(value) =>
                    setKbDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: {
                              ...current.value,
                              content_scope: (String(value) === "pages" ? "pages" : "posts"),
                            },
                          }
                        : current
                    )
                  }
                >
                  <SelectTrigger id="ai-kb-scope" className="w-full">
                    <SelectValue>
                      {kbDialog.value.content_scope === "pages" ? "独立页面" : "文章"}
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
                  value={kbDialog.value.embedding_model_id ?? "none"}
                  onValueChange={(value) =>
                    setKbDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: {
                              ...current.value,
                              embedding_model_id:
                                String(value) === "none" ? null : String(value),
                            },
                          }
                        : current
                    )
                  }
                >
                  <SelectTrigger id="ai-kb-embedding-model" className="w-full">
                    <SelectValue>{modelLabel(kbDialog.value.embedding_model_id)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">未选择嵌入模型</SelectItem>
                      {embeddingModels.map((model) => (
                        <SelectItem key={model.id} value={model.id}>
                          {modelLabel(model.id)}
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
                  value={kbDialog.value.vector_dimension ?? ""}
                  placeholder="留空则由模型决定"
                  onChange={(event) => {
                    const raw = event.target.value;
                    setKbDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: {
                              ...current.value,
                              vector_dimension: raw === "" ? null : Number(raw),
                            },
                          }
                        : current
                    );
                  }}
                />
              </Field>
            </FieldGroup>
          ) : null}
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setKbDialog(null)}>
              取消
            </Button>
            <Button disabled={!kbDialog?.value.name.trim()} onClick={saveKbDialog}>
              确定
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={appDialog !== null} onOpenChange={(open) => !open && setAppDialog(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{appDialog?.index === null ? "新建问答应用" : "编辑问答应用"}</DialogTitle>
            <DialogDescription>
              对应 Halo 智能问答的应用配置；当前仅保存配置，不执行问答。
            </DialogDescription>
          </DialogHeader>
          {appDialog ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ai-app-name">应用名称</FieldLabel>
                <Input
                  id="ai-app-name"
                  value={appDialog.value.name}
                  placeholder="例如：站内问答"
                  onChange={(event) =>
                    setAppDialog((current) =>
                      current
                        ? { ...current, value: { ...current.value, name: event.target.value } }
                        : current
                    )
                  }
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="ai-app-kb">知识库</FieldLabel>
                  <Select
                    value={appDialog.value.knowledge_base_id ?? "none"}
                    onValueChange={(value) =>
                      setAppDialog((current) =>
                        current
                          ? {
                              ...current,
                              value: {
                                ...current.value,
                                knowledge_base_id:
                                  String(value) === "none" ? null : String(value),
                              },
                            }
                          : current
                      )
                    }
                  >
                    <SelectTrigger id="ai-app-kb" className="w-full">
                      <SelectValue>
                        {draft.knowledge_bases.find(
                          (kb) => kb.id === appDialog.value.knowledge_base_id
                        )?.name ?? "未选择知识库"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="none">未选择知识库</SelectItem>
                        {draft.knowledge_bases.map((kb) => (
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
                    value={appDialog.value.chat_model_id ?? "none"}
                    onValueChange={(value) =>
                      setAppDialog((current) =>
                        current
                          ? {
                              ...current,
                              value: {
                                ...current.value,
                                chat_model_id:
                                  String(value) === "none" ? null : String(value),
                              },
                            }
                          : current
                      )
                    }
                  >
                    <SelectTrigger id="ai-app-chat-model" className="w-full">
                      <SelectValue>{modelLabel(appDialog.value.chat_model_id)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="none">未选择聊天模型</SelectItem>
                        {chatModels.map((model) => (
                          <SelectItem key={model.id} value={model.id}>
                            {modelLabel(model.id)}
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
                  value={appDialog.value.greeting}
                  placeholder="你好，有什么可以帮你？"
                  onChange={(event) =>
                    setAppDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: { ...current.value, greeting: event.target.value },
                          }
                        : current
                    )
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ai-app-system-prompt">系统提示词</FieldLabel>
                <Textarea
                  id="ai-app-system-prompt"
                  rows={3}
                  value={appDialog.value.system_prompt}
                  placeholder="只依据提供的博客内容回答问题。"
                  onChange={(event) =>
                    setAppDialog((current) =>
                      current
                        ? {
                            ...current,
                            value: { ...current.value, system_prompt: event.target.value },
                          }
                        : current
                    )
                  }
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
                    value={appDialog.value.top_k}
                    onChange={(event) =>
                      setAppDialog((current) =>
                        current
                          ? {
                              ...current,
                              value: { ...current.value, top_k: Number(event.target.value) },
                            }
                          : current
                      )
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
                    value={appDialog.value.similarity_threshold}
                    onChange={(event) =>
                      setAppDialog((current) =>
                        current
                          ? {
                              ...current,
                              value: {
                                ...current.value,
                                similarity_threshold: Number(event.target.value),
                              },
                            }
                          : current
                      )
                    }
                  />
                </Field>
              </div>
              <Field orientation="horizontal">
                <Switch
                  id="ai-app-enabled"
                  checked={appDialog.value.enabled}
                  onCheckedChange={(checked) =>
                    setAppDialog((current) =>
                      current
                        ? { ...current, value: { ...current.value, enabled: Boolean(checked) } }
                        : current
                    )
                  }
                />
                <FieldLabel htmlFor="ai-app-enabled">启用该问答应用</FieldLabel>
              </Field>
            </FieldGroup>
          ) : null}
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setAppDialog(null)}>
              取消
            </Button>
            <Button disabled={!appDialog?.value.name.trim()} onClick={saveAppDialog}>
              确定
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={
          deleteTarget?.kind === "provider"
            ? "删除模型供应商"
            : deleteTarget?.kind === "model"
              ? "删除模型"
              : deleteTarget?.kind === "kb"
                ? "删除知识库"
                : "删除问答应用"
        }
        description={`确定删除「${deleteTarget?.name ?? ""}」吗？${
          deleteTarget?.kind === "provider"
            ? "该供应商下的模型也会一并移除，并清理相关引用。"
            : deleteTarget?.kind === "model"
              ? "引用该模型的功能与知识库配置会被清空。"
              : deleteTarget?.kind === "kb"
                ? "引用该知识库的问答应用会被清空知识库绑定。"
                : ""
        } 保存后生效。`}
        confirmLabel="删除"
        onConfirm={confirmDelete}
      />
    </>
  );
}
