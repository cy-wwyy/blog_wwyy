"use client";

import { PencilIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import {
  useAdminRedirects,
  useCreateRedirect,
  useDeleteRedirect,
  useUpdateRedirect,
  type RedirectAdmin,
} from "@/hooks/use-redirects";
import { formatDateTime } from "@/lib/format";

export function AdminRedirectsView() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RedirectAdmin | null>(null);
  const [sourcePath, setSourcePath] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [statusCode, setStatusCode] = useState<"301" | "302" | "307" | "308">("301");
  const [deleting, setDeleting] = useState<RedirectAdmin | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const redirectsQuery = useAdminRedirects({ page, q: search });
  const createRedirect = useCreateRedirect();
  const updateRedirect = useUpdateRedirect();
  const deleteRedirect = useDeleteRedirect();
  const data = redirectsQuery.data;

  function openCreate() {
    setEditing(null);
    setSourcePath("");
    setTargetUrl("");
    setStatusCode("301");
    setDialogOpen(true);
  }

  function openEdit(rule: RedirectAdmin) {
    setEditing(rule);
    setSourcePath(rule.source_path);
    setTargetUrl(rule.target_url);
    setStatusCode(String(rule.status_code) as typeof statusCode);
    setDialogOpen(true);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!sourcePath.trim() || !targetUrl.trim()) {
      toast.add({ title: "请填写源路径和目标地址", type: "error" });
      return;
    }
    const payload = {
      source_path: sourcePath.trim(),
      target_url: targetUrl.trim(),
      status_code: Number(statusCode) as 301 | 302 | 307 | 308,
    };
    try {
      if (editing) {
        await updateRedirect.mutateAsync({ id: editing.id, payload });
        toast.add({ title: "重定向规则已更新", type: "success" });
      } else {
        await createRedirect.mutateAsync(payload);
        toast.add({ title: "重定向规则已添加", type: "success" });
      }
      setDialogOpen(false);
    } catch (error) {
      toast.add({ title: "保存失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteRedirect.mutateAsync(deleting.id);
      toast.add({ title: "重定向规则已删除", type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button onClick={openCreate}>
          <PlusIcon data-icon="inline-start" />
          新建重定向
        </Button>
      </AdminPageActions>

      <section className="admin-glass-card flex items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="搜索源路径或目标地址"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
      </section>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {redirectsQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : redirectsQuery.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>重定向规则加载失败</AlertTitle>
              <AlertDescription>{(redirectsQuery.error as Error).message}</AlertDescription>
            </Alert>
          </div>
        ) : !data || data.items.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PlusIcon />
              </EmptyMedia>
              <EmptyTitle>还没有重定向规则</EmptyTitle>
              <EmptyDescription>
                把旧文章地址或其他旧链接指向新地址，方便迁移后保留原有访问量。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>源路径</TableHead>
                  <TableHead>目标地址</TableHead>
                  <TableHead>状态码</TableHead>
                  <TableHead className="text-right">命中</TableHead>
                  <TableHead>更新时间</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="max-w-[240px] truncate font-mono text-xs">
                      {rule.source_path}
                    </TableCell>
                    <TableCell className="max-w-[320px] truncate font-mono text-xs text-muted-foreground">
                      {rule.target_url}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{rule.status_code}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{rule.hits}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(rule.updated_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${rule.source_path}`}
                          onClick={() => openEdit(rule)}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${rule.source_path}`}
                          onClick={() => setDeleting(rule)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                        </Button>
                      </div>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑重定向" : "新建重定向"}</DialogTitle>
            <DialogDescription>
              访问源路径时会跳转到目标地址，支持站内路径或 http(s) 链接。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="redirect-source">源路径</FieldLabel>
                <Input
                  id="redirect-source"
                  value={sourcePath}
                  onChange={(event) => setSourcePath(event.target.value)}
                  placeholder="/old-post-slug"
                  maxLength={500}
                  required
                />
                <FieldDescription>以 / 开头，例如 /post/old-slug 或 /old-page。</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="redirect-target">目标地址</FieldLabel>
                <Input
                  id="redirect-target"
                  value={targetUrl}
                  onChange={(event) => setTargetUrl(event.target.value)}
                  placeholder="/post/new-slug 或 https://example.com/..."
                  maxLength={500}
                  required
                />
              </Field>
              <Field>
                <FieldLabel>状态码</FieldLabel>
                <Select
                  value={statusCode}
                  onValueChange={(value) => {
                    if (value === "301" || value === "302" || value === "307" || value === "308") {
                      setStatusCode(value);
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{statusCode}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="301">301 永久重定向</SelectItem>
                      <SelectItem value="302">302 临时重定向</SelectItem>
                      <SelectItem value="307">307 临时重定向（保留方法）</SelectItem>
                      <SelectItem value="308">308 永久重定向（保留方法）</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createRedirect.isPending || updateRedirect.isPending}>
                {editing ? "保存修改" : "创建规则"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="删除重定向规则"
        description={`确定删除「${deleting?.source_path ?? ""}」的重定向吗？删除后旧链接将无法跳转。`}
        confirmLabel="删除"
        pending={deleteRedirect.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
