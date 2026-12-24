"use client";

import {
  BookOpenIcon,
  BotIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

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
  resolveModelLabel,
  type AiDraft,
  type DeleteKind,
} from "./ai-settings-model";

export function AiRagTab({
  draft,
  onOpenKb,
  onOpenApp,
  onDelete,
}: {
  draft: AiDraft;
  onOpenKb: (index: number | null) => void;
  onOpenApp: (index: number | null) => void;
  onDelete: (kind: DeleteKind, id: string, name: string) => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">知识库</h2>
            <p className="text-xs text-muted-foreground">
              对应 Halo「智能问答 → 知识库」：选择嵌入模型与内容范围，后续接入时再建立索引。
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => onOpenKb(null)}>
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
                        onClick={() => onOpenKb(index)}
                      >
                        <PencilIcon data-icon="inline-start" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        aria-label={`删除知识库 ${kb.name}`}
                        onClick={() => onDelete("kb", kb.id, kb.name)}
                      >
                        <Trash2Icon data-icon="inline-start" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-1 text-xs text-muted-foreground">
                  <span>
                    嵌入模型：
                    {resolveModelLabel(
                      draft.models,
                      draft.providers,
                      kb.embedding_model_id
                    )}
                  </span>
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
          <Button variant="outline" size="sm" onClick={() => onOpenApp(null)}>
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
                        onClick={() => onOpenApp(index)}
                      >
                        <PencilIcon data-icon="inline-start" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        aria-label={`删除问答应用 ${app.name}`}
                        onClick={() => onDelete("app", app.id, app.name)}
                      >
                        <Trash2Icon data-icon="inline-start" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-1 text-xs text-muted-foreground">
                  <span>
                    知识库：
                    {draft.knowledge_bases.find(
                      (kb) => kb.id === app.knowledge_base_id
                    )?.name ?? "未选择"}
                  </span>
                  <span>
                    聊天模型：
                    {resolveModelLabel(draft.models, draft.providers, app.chat_model_id)}
                  </span>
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
  );
}
