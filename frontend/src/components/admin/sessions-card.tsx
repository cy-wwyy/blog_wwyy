"use client";

import { LogOutIcon, MonitorSmartphoneIcon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  useRevokeOtherSessions,
  useRevokeSession,
  useSessions,
  type SessionItem,
} from "@/hooks/use-security";
import { formatDateTime } from "@/lib/format";

export function SessionsCard() {
  const sessionsQuery = useSessions();
  const revokeSession = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();
  const [revoking, setRevoking] = useState<SessionItem | null>(null);
  const [revokeOthersOpen, setRevokeOthersOpen] = useState(false);

  const sessions = sessionsQuery.data?.items ?? [];
  const otherCount = sessions.filter((item) => !item.is_current).length;

  async function handleRevoke() {
    if (!revoking) return;
    try {
      await revokeSession.mutateAsync(revoking.id);
      toast.add({ title: "已退出该设备", type: "success" });
      setRevoking(null);
    } catch (error) {
      toast.add({ title: "操作失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleRevokeOthers() {
    try {
      const result = await revokeOthers.mutateAsync();
      toast.add({ title: `已退出 ${result.revoked} 台其他设备`, type: "success" });
      setRevokeOthersOpen(false);
    } catch (error) {
      toast.add({ title: "操作失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <section className="admin-glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="admin-quick-icon grid size-8 place-items-center rounded-lg [&_svg]:size-4">
            <MonitorSmartphoneIcon />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">登录设备</h2>
            <p className="text-xs text-muted-foreground">
              查看当前账号的有效会话，可单独退出或一键退出其他设备。
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={otherCount === 0 || revokeOthers.isPending}
          onClick={() => setRevokeOthersOpen(true)}
        >
          <LogOutIcon data-icon="inline-start" />
          退出其他设备
        </Button>
      </div>

      {sessionsQuery.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : sessionsQuery.isError ? (
        <Alert variant="destructive">
          <AlertTitle>登录设备加载失败</AlertTitle>
          <AlertDescription>{(sessionsQuery.error as Error).message}</AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border p-3"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium">
                    {item.user_agent || "未知设备"}
                  </span>
                  {item.is_current ? <Badge variant="default">当前设备</Badge> : null}
                </div>
                <span className="text-xs text-muted-foreground">
                  IP {item.ip || "未知"} · 登录于 {formatDateTime(item.created_at)} · 有效期至{" "}
                  {formatDateTime(item.expires_at)}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                aria-label={`退出设备 ${item.id}`}
                onClick={() => setRevoking(item)}
              >
                <LogOutIcon data-icon="inline-start" />
                退出
              </Button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(revoking)}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={revoking?.is_current ? "退出当前设备" : "退出该设备"}
        description={
          revoking?.is_current
            ? "确定退出当前设备吗？退出后需要重新登录。"
            : `确定退出「${revoking?.user_agent || "未知设备"}」吗？该设备上的登录状态会立即失效。`
        }
        confirmLabel="退出设备"
        pending={revokeSession.isPending}
        onConfirm={() => void handleRevoke()}
      />

      <ConfirmDialog
        open={revokeOthersOpen}
        onOpenChange={setRevokeOthersOpen}
        title="退出其他设备"
        description={`确定退出除当前设备外的 ${otherCount} 台设备吗？`}
        confirmLabel="全部退出"
        pending={revokeOthers.isPending}
        onConfirm={() => void handleRevokeOthers()}
      />
    </section>
  );
}
