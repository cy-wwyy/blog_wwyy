"use client";

import { SaveIcon, SparklesIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AiAppDialog } from "@/components/admin/ai-app-dialog";
import { AiFeaturesTab } from "@/components/admin/ai-features-tab";
import { AiKbDialog } from "@/components/admin/ai-kb-dialog";
import { AiModelDialog } from "@/components/admin/ai-model-dialog";
import { AiModelsTab } from "@/components/admin/ai-models-tab";
import {
  AiProviderDialog,
  type ProviderDiscoverySync,
} from "@/components/admin/ai-provider-dialog";
import { AiRagTab } from "@/components/admin/ai-rag-tab";
import {
  mergeDiscoveredModels,
  newId,
  normalizeAi,
  PROVIDER_PRESETS,
  removeDraftItem,
  type AiDraft,
  type DeleteKind,
} from "@/components/admin/ai-settings-model";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import {
  useAdminSettings,
  useUpdateSetting,
  type AIKnowledgeBase,
  type AIModelConfig,
  type AIProviderConfig,
  type AIQaApp,
} from "@/hooks/use-settings";

export function AdminAiSettingsView() {
  const settingsQuery = useAdminSettings();
  const updateSetting = useUpdateSetting();
  const initialized = useRef(false);
  const [tab, setTab] = useState<"models" | "features" | "rag">("models");
  const [draft, setDraft] = useState<AiDraft>(() => normalizeAi());
  const [providerDialog, setProviderDialog] = useState<{
    index: number | null;
    value: AIProviderConfig;
    autoDiscover?: boolean;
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
    kind: DeleteKind;
    id: string;
    name: string;
  } | null>(null);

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

  function openProviderDialog(index: number | null, autoDiscover = false) {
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
    setProviderDialog({ index, value: { ...draft.providers[index] }, autoDiscover });
  }

  function saveProviderDialog(
    index: number | null,
    provider: AIProviderConfig,
    sync: ProviderDiscoverySync | null
  ) {
    setDraft((current) => {
      const providers = [...current.providers];
      if (index === null) providers.push(provider);
      else providers[index] = provider;
      const models = sync
        ? mergeDiscoveredModels(
            current.models,
            provider.id,
            sync.discoveredModels,
            sync.selectedModelIds
          )
        : current.models;
      return { ...current, providers, models };
    });
    setProviderDialog(null);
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

  function saveModelDialog(model: AIModelConfig) {
    const index = modelDialog?.index ?? null;
    setDraft((current) => {
      const models = [...current.models];
      if (index === null) models.push(model);
      else models[index] = model;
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

  function saveKbDialog(kb: AIKnowledgeBase) {
    const index = kbDialog?.index ?? null;
    setDraft((current) => {
      const knowledge_bases = [...current.knowledge_bases];
      if (index === null) knowledge_bases.push(kb);
      else knowledge_bases[index] = kb;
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
          chat_model_id:
            draft.models.find((item) => item.capabilities?.includes("chat"))?.id ?? null,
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

  function saveAppDialog(app: AIQaApp) {
    const index = appDialog?.index ?? null;
    setDraft((current) => {
      const qa_apps = [...current.qa_apps];
      if (index === null) qa_apps.push(app);
      else qa_apps[index] = app;
      return { ...current, qa_apps };
    });
    setAppDialog(null);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const { kind, id } = deleteTarget;
    setDraft((current) => removeDraftItem(current, kind, id));
    setDeleteTarget(null);
  }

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
          <AiModelsTab
            draft={draft}
            setDraft={setDraft}
            onAddProvider={() => openProviderDialog(null)}
            onEditProvider={(index) => openProviderDialog(index)}
            onDiscoverProvider={(index) => openProviderDialog(index, true)}
            onAddModel={() => openModelDialog(null)}
            onEditModel={(index) => openModelDialog(index)}
            onDelete={(kind, id, name) => setDeleteTarget({ kind, id, name })}
          />
        ) : null}

        {tab === "features" ? <AiFeaturesTab draft={draft} setDraft={setDraft} /> : null}

        {tab === "rag" ? (
          <AiRagTab
            draft={draft}
            onOpenKb={openKbDialog}
            onOpenApp={openAppDialog}
            onDelete={(kind, id, name) => setDeleteTarget({ kind, id, name })}
          />
        ) : null}
      </section>

      {providerDialog ? (
        <AiProviderDialog
          key={providerDialog.value.id}
          index={providerDialog.index}
          initialProvider={providerDialog.value}
          proxyUrl={draft.proxy_url}
          models={draft.models}
          autoDiscover={providerDialog.autoDiscover ?? false}
          onClose={() => setProviderDialog(null)}
          onSave={(provider, sync) =>
            saveProviderDialog(providerDialog.index, provider, sync)
          }
        />
      ) : null}

      {modelDialog ? (
        <AiModelDialog
          key={modelDialog.value.id}
          index={modelDialog.index}
          initialModel={modelDialog.value}
          providers={draft.providers}
          onClose={() => setModelDialog(null)}
          onSave={saveModelDialog}
        />
      ) : null}

      {kbDialog ? (
        <AiKbDialog
          key={kbDialog.value.id}
          index={kbDialog.index}
          initialKb={kbDialog.value}
          models={draft.models}
          providers={draft.providers}
          onClose={() => setKbDialog(null)}
          onSave={saveKbDialog}
        />
      ) : null}

      {appDialog ? (
        <AiAppDialog
          key={appDialog.value.id}
          index={appDialog.index}
          initialApp={appDialog.value}
          models={draft.models}
          providers={draft.providers}
          knowledgeBases={draft.knowledge_bases}
          onClose={() => setAppDialog(null)}
          onSave={saveAppDialog}
        />
      ) : null}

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
