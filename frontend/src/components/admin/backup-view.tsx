"use client";

import { DatabaseBackupIcon, DownloadIcon } from "lucide-react";
import { useState } from "react";

import { BackupManager } from "@/components/admin/backup-manager";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";

export function AdminBackupView() {
  const [exporting, setExporting] = useState<string | null>(null);

  async function downloadBackup(path: string, fallbackName: string) {
    setExporting(path);
    try {
      const response = await fetch(path, { credentials: "include" });
      if (!response.ok) throw new Error("导出失败，请稍后重试");
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="?([^"]+)"?/);
      const filename = match?.[1] ?? fallbackName;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.add({ title: "导出完成", description: filename, type: "success" });
    } catch (error) {
      toast.add({ title: "导出失败", description: (error as Error).message, type: "error" });
    } finally {
      setExporting(null);
    }
  }

  return (
    <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
          <DatabaseBackupIcon />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">备份与恢复</h2>
          <p className="text-xs text-muted-foreground">
            备份当前博客的全部内容，或从 JSON 备份 / 快照恢复；图片文件请另行备份上传目录。
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={exporting !== null}
          onClick={() =>
            void downloadBackup(
              "/api/v1/backup/export.json",
              "blog-wwyy-backup.json"
            )
          }
        >
          {exporting === "/api/v1/backup/export.json" ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <DownloadIcon data-icon="inline-start" />
          )}
          导出 JSON 备份
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={exporting !== null}
          onClick={() =>
            void downloadBackup(
              "/api/v1/backup/markdown.zip",
              "blog-wwyy-markdown.zip"
            )
          }
        >
          {exporting === "/api/v1/backup/markdown.zip" ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <DownloadIcon data-icon="inline-start" />
          )}
          导出 Markdown 压缩包
        </Button>
      </div>
      <Separator className="my-4" />
      <BackupManager />
    </section>
  );
}
