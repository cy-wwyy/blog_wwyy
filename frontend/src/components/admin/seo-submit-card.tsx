"use client";

import { useMutation } from "@tanstack/react-query";
import { SendIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";

export function SeoSubmitCard() {
  const submitMutation = useMutation({
    mutationFn: async () => {
      const result = await api.POST("/api/v1/seo/submit-sitemap");
      return ensureOk(result.response, result.data, result.error, "提交 sitemap 失败");
    },
    onSuccess: (data) => {
      const parts = [data.indexnow, data.baidu]
        .map((item) =>
          item.configured
            ? `${item.success ? "成功" : "失败"}：${item.message}`
            : item.message
        )
        .filter(Boolean);
      toast.add({
        title: "已提交 sitemap",
        description: parts.join("；") || undefined,
        type: data.indexnow.success || data.baidu.success ? "success" : "info",
      });
    },
    onError: (error: Error) => {
      toast.add({ title: "提交失败", description: error.message, type: "error" });
    },
  });
  const result = submitMutation.data;

  return (
    <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
          <SendIcon />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">搜索引擎推送</h2>
          <p className="text-xs text-muted-foreground">
            向 IndexNow（必应等）与百度主动推送最新站点链接；需要在后端环境变量配置
            INDEXNOW_KEY 或 BAIDU_PUSH_TOKEN。
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={submitMutation.isPending}
          onClick={() => submitMutation.mutate()}
        >
          {submitMutation.isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SendIcon data-icon="inline-start" />
          )}
          提交 sitemap
        </Button>
        {result ? (
          <span className="text-xs text-muted-foreground">
            已整理 {result.url_count} 个链接 · {result.sitemap_url}
          </span>
        ) : null}
      </div>
      {result ? (
        <div className="mt-3 flex flex-col gap-2 text-xs">
          {[
            { name: "IndexNow", item: result.indexnow },
            { name: "百度推送", item: result.baidu },
          ].map(({ name, item }) => (
            <div key={name} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{name}</span>
              <Badge variant={item.configured ? "outline" : "secondary"}>
                {item.configured ? (item.success ? "成功" : "失败") : "未配置"}
              </Badge>
              <span className="text-muted-foreground">{item.message}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
