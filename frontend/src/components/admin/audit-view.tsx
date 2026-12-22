"use client";

import { ScrollTextIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { AdminPager } from "@/components/admin/media-picker-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuditLogs } from "@/hooks/use-security";
import { formatDateTime } from "@/lib/format";

const METHOD_LABELS: Record<string, string> = {
  POST: "新增/操作",
  PUT: "更新",
  PATCH: "修改",
  DELETE: "删除",
};

export function AdminAuditView() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("all");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const auditQuery = useAuditLogs({
    page,
    q: search,
    method: method === "all" ? "" : method,
  });
  const data = auditQuery.data;

  return (
    <>
      <section className="admin-glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="搜索用户、路径、IP 或设备"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <Select
          value={method}
          onValueChange={(value) => {
            setMethod(String(value ?? "all"));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-32">
            <SelectValue>
              {method === "all" ? "全部方法" : method}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">全部方法</SelectItem>
              <SelectItem value="POST">POST</SelectItem>
              <SelectItem value="PUT">PUT</SelectItem>
              <SelectItem value="PATCH">PATCH</SelectItem>
              <SelectItem value="DELETE">DELETE</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </section>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {auditQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-11 rounded-lg" />
            ))}
          </div>
        ) : auditQuery.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>审计日志加载失败</AlertTitle>
              <AlertDescription>{(auditQuery.error as Error).message}</AlertDescription>
            </Alert>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <ScrollTextIcon className="size-6 opacity-60" />
            暂无审计日志
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>时间</TableHead>
                  <TableHead>用户</TableHead>
                  <TableHead>操作</TableHead>
                  <TableHead>路径</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead>设备</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(item.created_at)}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {item.username ?? "未登录"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" title={METHOD_LABELS[item.method] ?? item.method}>
                        {item.method}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate font-mono text-xs">
                      {item.path}
                      {item.query ? `?${item.query}` : ""}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.status_code >= 400
                            ? "destructive"
                            : item.status_code >= 300
                              ? "secondary"
                              : "default"
                        }
                      >
                        {item.status_code}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.ip ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">
                      {item.user_agent ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {data ? (
          <div className="border-t border-border px-4 py-3">
            <AdminPager
              page={data.page}
              pages={data.pages}
              total={data.total}
              onPage={setPage}
            />
          </div>
        ) : null}
      </section>
    </>
  );
}
