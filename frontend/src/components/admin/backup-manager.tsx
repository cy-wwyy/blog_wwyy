"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CameraIcon,
  DownloadIcon,
  FileUpIcon,
  Trash2Icon,
} from "lucide-react";
import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api/client";
import { ensureOk } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";

type ImportMode = "merge" | "replace";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function BackupManager() {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [pendingImport, setPendingImport] = useState<{
    name: string;
    data: Record<string, unknown>;
  } | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; filename: string } | null>(
    null
  );

  const snapshotsQuery = useQuery({
    queryKey: ["admin-backup-snapshots"],
    queryFn: async () => {
      const result = await api.GET("/api/v1/backup/snapshots");
      return ensureOk(result.response, result.data, result.error, "备份快照加载失败");
    },
  });

  const createSnapshot = useMutation({
    mutationFn: async () => {
      const result = await api.POST("/api/v1/backup/snapshots");
      return ensureOk(result.response, result.data, result.error, "创建快照失败");
    },
    onSuccess: (data) => {
      toast.add({ title: "已创建备份快照", description: data?.filename ?? "", type: "success" });
      queryClient.invalidateQueries({ queryKey: ["admin-backup-snapshots"] });
    },
    onError: (error: Error) => {
      toast.add({ title: "创建快照失败", description: error.message, type: "error" });
    },
  });

  const deleteSnapshot = useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/api/v1/backup/snapshots/{snapshot_id}", {
        params: { path: { snapshot_id: id } },
      });
      if (!result.response.ok) throw new Error("删除快照失败");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-backup-snapshots"] });
    },
  });

  const importBackup = useMutation({
    mutationFn: async (payload: { mode: ImportMode; data: Record<string, unknown> }) => {
      const result = await api.POST("/api/v1/backup/import", { body: payload });
      return ensureOk(result.response, result.data, result.error, "导入失败");
    },
    onSuccess: (data) => {
      const summary = Object.entries(data?.imported ?? {})
        .map(([key, count]) => `${key}: ${count}`)
        .join("，");
      toast.add({
        title: data?.mode === "replace" ? "备份已覆盖恢复" : "备份已合并导入",
        description: summary || undefined,
        type: "success",
      });
      setPendingImport(null);
      queryClient.invalidateQueries();
    },
    onError: (error: Error) => {
      toast.add({ title: "恢复失败", description: error.message, type: "error" });
    },
  });

  async function handleFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("备份文件内容不是 JSON 对象");
      }
      setPendingImport({ name: file.name, data: parsed as Record<string, unknown> });
    } catch (error) {
      toast.add({
        title: "无法读取备份文件",
        description: (error as Error).message,
        type: "error",
      });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteSnapshot.mutateAsync(deleting.id);
      toast.add({ title: "快照已删除", description: deleting.filename, type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  const snapshots = snapshotsQuery.data?.items ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">恢复备份</h3>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <Select
            value={mode}
            onValueChange={(value) => {
              if (value === "merge" || value === "replace") setMode(value);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue>
                {mode === "merge" ? "合并导入" : "覆盖恢复"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="merge">合并恢复</SelectItem>
                <SelectItem value="replace">覆盖恢复</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            disabled={importBackup.isPending}
            onClick={() => inputRef.current?.click()}
          >
            {importBackup.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <FileUpIcon data-icon="inline-start" />
            )}
            选择 JSON 备份并恢复
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          合并恢复会保留现有内容并覆盖备份中同 ID 的记录；覆盖恢复会先清空内容表再恢复（不会删除或导入图片文件）。恢复的已发布文章密码会被清空。
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">定时备份快照</h3>
            <p className="text-xs text-muted-foreground">
              系统默认每日自动生成快照并保留最近 7 份，也可以手动创建。
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={createSnapshot.isPending}
            onClick={() => createSnapshot.mutate()}
          >
            {createSnapshot.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <CameraIcon data-icon="inline-start" />
            )}
            立即创建快照
          </Button>
        </div>
        <div className="overflow-hidden rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>文件名</TableHead>
                <TableHead>来源</TableHead>
                <TableHead>大小</TableHead>
                <TableHead>创建时间</TableHead>
                <TableHead className="w-24 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {snapshots.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-xs text-muted-foreground">
                    还没有备份快照
                  </TableCell>
                </TableRow>
              ) : (
                snapshots.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="max-w-[240px] truncate font-mono text-xs">
                      {item.filename}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs">
                        {item.trigger === "auto" ? "自动" : "手动"}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      {formatBytes(item.size_bytes)}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(item.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`下载 ${item.filename}`}
                          title="下载快照"
                          render={
                            <a
                              href={`/api/v1/backup/snapshots/${item.id}/download`}
                              download={item.filename}
                            />
                          }
                          nativeButton={false}
                        >
                          <DownloadIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除快照 ${item.filename}`}
                          onClick={() => setDeleting({ id: item.id, filename: item.filename })}
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        onOpenChange={(open) => !open && setPendingImport(null)}
        title={mode === "replace" ? "覆盖恢复备份" : "合并恢复备份"}
        description={
          mode === "replace"
            ? `确定用「${pendingImport?.name ?? ""}」覆盖当前全部内容吗？当前已有内容将被清空后按备份恢复，此操作不可撤销。`
            : `确定把「${pendingImport?.name ?? ""}」合并恢复到当前站点吗？同 ID 条目会被备份中的内容覆盖。`
        }
        confirmLabel={mode === "replace" ? "覆盖恢复" : "合并恢复"}
        pending={importBackup.isPending}
        onConfirm={() => {
          if (pendingImport) {
            importBackup.mutate({ mode, data: pendingImport.data });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除备份快照"
        description={`确定删除快照「${deleting?.filename ?? ""}」吗？`}
        confirmLabel="删除"
        pending={deleteSnapshot.isPending}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
