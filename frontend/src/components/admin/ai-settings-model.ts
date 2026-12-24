import type { AIDiscoveredModel } from "@/hooks/use-ai";
import type {
  AIKnowledgeBase,
  AIModelConfig,
  AIProviderConfig,
  AIQaApp,
  AISettings,
} from "@/hooks/use-settings";

export type FeatureKey =
  | "copilot"
  | "article_meta"
  | "article_summary"
  | "editor_agent"
  | "rag_qa";
export type Capability = "chat" | "embedding" | "rerank" | "image";
export type MetaField = "title" | "slug" | "summary" | "category" | "tags";
export type DeleteKind = "provider" | "model" | "kb" | "app";

export type FeatureDraft = { enabled: boolean; model_id: string | null };
export type FeaturesDraft = Record<FeatureKey, FeatureDraft> & {
  meta_fields: MetaField[];
};

export interface AiDraft {
  proxy_url: string;
  providers: AIProviderConfig[];
  models: AIModelConfig[];
  features: FeaturesDraft;
  knowledge_bases: AIKnowledgeBase[];
  qa_apps: AIQaApp[];
}

export const FEATURE_KEYS: FeatureKey[] = [
  "copilot",
  "article_meta",
  "article_summary",
  "editor_agent",
  "rag_qa",
];

export const PROVIDER_PRESETS: Array<{
  id: string;
  label: string;
  baseUrl: string;
}> = [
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

export const FEATURE_DEFS: Array<{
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

export const CAPABILITY_LABELS: Record<Capability, string> = {
  chat: "文本对话",
  embedding: "Embedding",
  rerank: "Rerank",
  image: "图像生成",
};

export const META_FIELD_LABELS: Record<MetaField, string> = {
  title: "标题",
  slug: "别名",
  summary: "摘要",
  category: "分类",
  tags: "标签",
};

export function newId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

export function inferCapabilities(modelId: string): Capability[] {
  const id = modelId.toLowerCase();
  if (/(embed|bge-|text-embedding|gte-|e5-|m3e)/.test(id)) return ["embedding"];
  if (/rerank/.test(id)) return ["rerank"];
  if (/(dall-e|gpt-image|image|flux|stable-diffusion|midjourney|imagen|wanx|seedream|cogview)/.test(id)) {
    return ["image"];
  }
  return ["chat"];
}

function normalizeFeature(
  value?: { enabled?: boolean; model_id?: string | null } | null
): FeatureDraft {
  return { enabled: Boolean(value?.enabled), model_id: value?.model_id ?? null };
}

export function normalizeAi(ai?: AISettings | null): AiDraft {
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

export function providerName(
  providers: AIProviderConfig[],
  providerId: string
): string {
  return providers.find((item) => item.id === providerId)?.name ?? "未知供应商";
}

export function resolveModelLabel(
  models: AIModelConfig[],
  providers: AIProviderConfig[],
  modelId: string | null | undefined
): string {
  if (!modelId) return "未选择模型";
  const model = models.find((item) => item.id === modelId);
  if (!model) return "未知模型";
  const name = model.display_name || model.model_id;
  return `${name}（${providerName(providers, model.provider_id)}）`;
}

export function filterDiscoveredModels(
  discovered: AIDiscoveredModel[],
  search: string
): AIDiscoveredModel[] {
  const normalized = search.trim().toLowerCase();
  if (!normalized) return discovered;
  return discovered.filter(
    (item) =>
      item.id.toLowerCase().includes(normalized) ||
      (item.name ?? "").toLowerCase().includes(normalized)
  );
}

/** Apply the result of a provider "discover models" run to the draft model list. */
export function mergeDiscoveredModels(
  models: AIModelConfig[],
  providerId: string,
  discoveredModels: AIDiscoveredModel[],
  selectedModelIds: string[]
): AIModelConfig[] {
  const discoveredIds = new Set(discoveredModels.map((item) => item.id));
  const selectedIds = new Set(selectedModelIds);
  const next = models.filter(
    (item) =>
      !(
        item.provider_id === providerId &&
        discoveredIds.has(item.model_id) &&
        !selectedIds.has(item.model_id)
      )
  );
  const existingIds = new Set(
    next
      .filter((item) => item.provider_id === providerId)
      .map((item) => item.model_id)
  );
  for (const item of discoveredModels) {
    if (!selectedIds.has(item.id) || existingIds.has(item.id)) continue;
    next.push({
      id: newId("model"),
      provider_id: providerId,
      model_id: item.id,
      display_name: item.name && item.name !== item.id ? item.name : "",
      capabilities: inferCapabilities(item.id),
      enabled: true,
    });
  }
  return next;
}

/** Remove an item and clear every dangling reference to it. */
export function removeDraftItem(
  draft: AiDraft,
  kind: DeleteKind,
  id: string
): AiDraft {
  const clearFeatures = (matches: (modelId: string) => boolean) => {
    const features = { ...draft.features };
    for (const key of FEATURE_KEYS) {
      const feature = features[key];
      if (feature.model_id && matches(feature.model_id)) {
        features[key] = { ...feature, model_id: null };
      }
    }
    return features;
  };

  if (kind === "provider") {
    const removedModels = new Set(
      draft.models
        .filter((item) => item.provider_id === id)
        .map((item) => item.id)
    );
    return {
      ...draft,
      providers: draft.providers.filter((item) => item.id !== id),
      models: draft.models.filter((item) => item.provider_id !== id),
      features: clearFeatures((modelId) => removedModels.has(modelId)),
      knowledge_bases: draft.knowledge_bases.map((item) =>
        item.embedding_model_id && removedModels.has(item.embedding_model_id)
          ? { ...item, embedding_model_id: null }
          : item
      ),
      qa_apps: draft.qa_apps.map((item) =>
        item.chat_model_id && removedModels.has(item.chat_model_id)
          ? { ...item, chat_model_id: null }
          : item
      ),
    };
  }
  if (kind === "model") {
    return {
      ...draft,
      models: draft.models.filter((item) => item.id !== id),
      features: clearFeatures((modelId) => modelId === id),
      knowledge_bases: draft.knowledge_bases.map((item) =>
        item.embedding_model_id === id ? { ...item, embedding_model_id: null } : item
      ),
      qa_apps: draft.qa_apps.map((item) =>
        item.chat_model_id === id ? { ...item, chat_model_id: null } : item
      ),
    };
  }
  if (kind === "kb") {
    return {
      ...draft,
      knowledge_bases: draft.knowledge_bases.filter((item) => item.id !== id),
      qa_apps: draft.qa_apps.map((item) =>
        item.knowledge_base_id === id ? { ...item, knowledge_base_id: null } : item
      ),
    };
  }
  return {
    ...draft,
    qa_apps: draft.qa_apps.filter((item) => item.id !== id),
  };
}
