"use client";

import {
  EyeIcon,
  FileTextIcon,
  FolderTreeIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  TagsIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPager } from "@/components/admin/media-picker-dialog";
import { AdminPageActions } from "@/components/admin/page-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
  useAdminPosts,
  useDeletePost,
  useSetPostStatus,
  type PostAdminListItem,
} from "@/hooks/use-posts";
import { useAdminCategories } from "@/hooks/use-taxonomy";
import { formatDateTime } from "@/lib/format";
import { POST_STATUS_LABEL, POST_VISIBILITY_LABEL } from "@/lib/labels";

const PAGE_SIZE = 10;

export function AdminPostsView() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "draft" | "published">("all");
  const [visibility, setVisibility] = useState<"all" | "public" | "unlisted" | "private">(
    "all"
  );
  const [categoryId, setCategoryId] = useState("all");
  const [deleting, setDeleting] = useState<PostAdminListItem | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const postsQuery = useAdminPosts({
    page,
    pageSize: PAGE_SIZE,
    status: status === "all" ? "" : status,
    visibility: visibility === "all" ? "" : visibility,
    categoryId: categoryId === "all" ? undefined : categoryId,
    q: search,
  });
  const categoriesQuery = useAdminCategories();
  const deletePost = useDeletePost();
  const setPostStatus = useSetPostStatus();

  const data = postsQuery.data;
  const hasFilters =
    Boolean(search) || status !== "all" || visibility !== "all" || categoryId !== "all";

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deletePost.mutateAsync(deleting.id);
      toast.add({ title: "文章已删除", description: deleting.title, type: "success" });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  async function togglePublish(post: PostAdminListItem) {
    const nextStatus = post.status === "published" ? "draft" : "published";
    try {
      await setPostStatus.mutateAsync({ id: post.id, status: nextStatus });
      toast.add({
        title: nextStatus === "published" ? "文章已发布" : "已撤回为草稿",
        description: post.title,
        type: "success",
      });
    } catch (error) {
      toast.add({ title: "操作失败", description: (error as Error).message, type: "error" });
    }
  }

  return (
    <>
      <AdminPageActions>
        <Button
          variant="outline"
          render={<Link href="/admin/categories" />}
          nativeButton={false}
          aria-label="分类"
        >
          <FolderTreeIcon data-icon="inline-start" />
          <span className="hidden sm:inline">分类</span>
        </Button>
        <Button
          variant="outline"
          render={<Link href="/admin/tags" />}
          nativeButton={false}
          aria-label="标签"
        >
          <TagsIcon data-icon="inline-start" />
          <span className="hidden sm:inline">标签</span>
        </Button>
        <Button render={<Link href="/admin/posts/new" />} nativeButton={false}>
          <PlusIcon data-icon="inline-start" />
          新建文章
        </Button>
      </AdminPageActions>

      <section className="admin-glass-card flex flex-col gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="搜索文章标题或摘要"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus((value as typeof status) ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-28">
              <SelectValue>
                {status === "all" ? "全部状态" : POST_STATUS_LABEL[status]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="published">已发布</SelectItem>
                <SelectItem value="draft">草稿</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select
            value={visibility}
            onValueChange={(value) => {
              setVisibility((value as typeof visibility) ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-28">
              <SelectValue>
                {visibility === "all" ? "全部可见性" : POST_VISIBILITY_LABEL[visibility]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">全部可见性</SelectItem>
                <SelectItem value="public">公开</SelectItem>
                <SelectItem value="unlisted">不列出</SelectItem>
                <SelectItem value="private">私密</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select
            value={categoryId}
            onValueChange={(value) => {
              setCategoryId(String(value ?? "all"));
              setPage(1);
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue>
                {categoryId === "all"
                  ? "全部分类"
                  : (categoriesQuery.data ?? []).find((item) => item.id === categoryId)?.name ??
                    "全部分类"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">全部分类</SelectItem>
                {(categoriesQuery.data ?? []).map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                setStatus("all");
                setVisibility("all");
                setCategoryId("all");
                setPage(1);
              }}
            >
              重置筛选
            </Button>
          ) : null}
        </div>
      </section>

      <section className="admin-glass-card overflow-hidden rounded-2xl">
        {postsQuery.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 rounded-lg" />
            ))}
          </div>
        ) : postsQuery.isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>文章加载失败</AlertTitle>
              <AlertDescription>{(postsQuery.error as Error).message}</AlertDescription>
            </Alert>
          </div>
        ) : !data || data.items.length === 0 ? (
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileTextIcon />
              </EmptyMedia>
              <EmptyTitle>{hasFilters ? "没有匹配的文章" : "还没有文章"}</EmptyTitle>
              <EmptyDescription>
                {hasFilters ? "调整筛选条件试试。" : "点击「新建文章」开始写作。"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>标题</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>可见性</TableHead>
                  <TableHead>分类</TableHead>
                  <TableHead className="text-right">阅读</TableHead>
                  <TableHead>更新时间</TableHead>
                  <TableHead className="w-28 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((post) => (
                  <TableRow key={post.id}>
                    <TableCell className="max-w-[320px]">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          {post.is_pinned ? (
                            <PinIcon className="size-3.5 shrink-0 text-primary" />
                          ) : null}
                          <Link
                            href={`/admin/posts/${post.id}`}
                            className="truncate font-medium hover:text-primary"
                          >
                            {post.title}
                          </Link>
                          {post.has_password ? (
                            <Badge variant="outline" className="h-5 shrink-0 px-1.5 text-[10px]">
                              密码
                            </Badge>
                          ) : null}
                        </div>
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                          /{post.slug}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={post.status === "published" ? "default" : "secondary"}>
                        {POST_STATUS_LABEL[post.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{POST_VISIBILITY_LABEL[post.visibility]}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {post.category?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{post.views}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(post.updated_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-0.5">
                        {post.status === "published" ? (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`撤回 ${post.title}`}
                            title="撤回为草稿"
                            disabled={setPostStatus.isPending}
                            onClick={() => void togglePublish(post)}
                          >
                            <Undo2Icon data-icon="inline-start" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`发布 ${post.title}`}
                            title="发布"
                            disabled={setPostStatus.isPending}
                            onClick={() => void togglePublish(post)}
                          >
                            <SendIcon data-icon="inline-start" />
                          </Button>
                        )}
                        {post.status === "published" ? (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`查看 ${post.title}`}
                            title="查看前台"
                            render={
                              <Link
                                href={`/post/${post.slug}`}
                                target="_blank"
                                rel="noreferrer"
                              />
                            }
                            nativeButton={false}
                          >
                            <EyeIcon data-icon="inline-start" />
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`编辑 ${post.title}`}
                          title="编辑"
                          render={<Link href={`/admin/posts/${post.id}`} />}
                          nativeButton={false}
                        >
                          <PencilIcon data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`删除 ${post.title}`}
                          title="删除"
                          onClick={() => setDeleting(post)}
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

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="删除文章"
        description={`确定删除「${deleting?.title ?? ""}」吗？文章下的评论与点赞会一并删除，且无法恢复。`}
        confirmLabel="删除文章"
        pending={deletePost.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );
}
