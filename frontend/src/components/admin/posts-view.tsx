"use client";

import {
  ChartColumnIcon,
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
import { PostStatsDialog } from "@/components/admin/stats-panels";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import {
  useAdminPosts,
  useBatchPosts,
  useCancelPostSchedule,
  useDeletePost,
  usePublishPostNow,
  useSetPostStatus,
  type PostAdminListItem,
} from "@/hooks/use-posts";
import { useAdminCategories, useAdminTags } from "@/hooks/use-taxonomy";
import { formatDateTime } from "@/lib/format";
import { POST_STATUS_LABEL, POST_VISIBILITY_LABEL } from "@/lib/labels";

const PAGE_SIZE = 10;

const SORT_LABELS = {
  updated: "按更新时间",
  published: "按发布时间",
  created: "按创建时间",
  views: "按阅读量",
} as const;

type PostSort = keyof typeof SORT_LABELS;

export function AdminPostsView({
  initialStatus = "all",
}: {
  initialStatus?: "all" | "draft" | "published" | "scheduled";
} = {}) {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    "all" | "draft" | "published" | "scheduled"
  >(initialStatus);
  const [visibility, setVisibility] = useState<"all" | "public" | "unlisted" | "private">(
    "all"
  );
  const [categoryId, setCategoryId] = useState("all");
  const [tagId, setTagId] = useState("all");
  const [sort, setSort] = useState<PostSort>("updated");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<PostAdminListItem | null>(null);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [statsTarget, setStatsTarget] = useState<PostAdminListItem | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
      setSelected(new Set());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const postsQuery = useAdminPosts({
    page,
    pageSize: PAGE_SIZE,
    status:
      status === "scheduled" ? "published" : status === "all" ? "" : status,
    visibility: visibility === "all" ? "" : visibility,
    categoryId: categoryId === "all" ? undefined : categoryId,
    tagId: tagId === "all" ? undefined : tagId,
    sort,
    q: search,
    scheduled: status === "scheduled" ? true : undefined,
  });
  const categoriesQuery = useAdminCategories();
  const tagsQuery = useAdminTags();
  const deletePost = useDeletePost();
  const setPostStatus = useSetPostStatus();
  const batchPosts = useBatchPosts();
  const publishNow = usePublishPostNow();
  const cancelSchedule = useCancelPostSchedule();

  const data = postsQuery.data;
  const items = data?.items ?? [];
  const allSelected = items.length > 0 && items.every((item) => selected.has(item.id));
  const hasFilters =
    Boolean(search) ||
    status !== "all" ||
    visibility !== "all" ||
    categoryId !== "all" ||
    tagId !== "all";

  function changePage(next: number) {
    setPage(next);
    setSelected(new Set());
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(items.map((item) => item.id)) : new Set());
  }

  async function handleBatch(action: "publish" | "draft" | "delete") {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    try {
      const result = await batchPosts.mutateAsync({ ids, action });
      toast.add({
        title:
          action === "publish"
            ? `已发布 ${result.updated} 篇文章`
            : action === "draft"
              ? `已撤回 ${result.updated} 篇文章`
              : `已移入回收站 ${result.updated} 篇文章`,
        type: "success",
      });
      setSelected(new Set());
      if (action === "delete") setBatchDeleting(false);
    } catch (error) {
      toast.add({ title: "批量操作失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deletePost.mutateAsync(deleting.id);
      toast.add({
        title: "已移入回收站",
        description: deleting.title,
        type: "success",
      });
      setDeleting(null);
    } catch (error) {
      toast.add({ title: "删除失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handlePublishNow(post: PostAdminListItem) {
    try {
      await publishNow.mutateAsync(post.id);
      toast.add({ title: "已立即发布", description: post.title, type: "success" });
    } catch (error) {
      toast.add({ title: "操作失败", description: (error as Error).message, type: "error" });
    }
  }

  async function handleCancelSchedule(post: PostAdminListItem) {
    try {
      await cancelSchedule.mutateAsync(post.id);
      toast.add({
        title: "已取消定时发布",
        description: "文章已撤回为草稿",
        type: "success",
      });
    } catch (error) {
      toast.add({ title: "操作失败", description: (error as Error).message, type: "error" });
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
        <Tabs
          value={status}
          onValueChange={(value) => {
            const next = String(value ?? "all") as typeof status;
            setStatus(next);
            setPage(1);
            setSelected(new Set());
          }}
        >
          <TabsList>
            <TabsTrigger value="all">全部</TabsTrigger>
            <TabsTrigger value="published">已发布</TabsTrigger>
            <TabsTrigger value="draft">草稿</TabsTrigger>
            <TabsTrigger value="scheduled">定时发布</TabsTrigger>
          </TabsList>
        </Tabs>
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
            value={visibility}
            onValueChange={(value) => {
              setVisibility((value as typeof visibility) ?? "all");
              setPage(1);
              setSelected(new Set());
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
              setSelected(new Set());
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
          <Select
            value={tagId}
            onValueChange={(value) => {
              setTagId(String(value ?? "all"));
              setPage(1);
              setSelected(new Set());
            }}
          >
            <SelectTrigger className="w-28">
              <SelectValue>
                {tagId === "all"
                  ? "全部标签"
                  : (tagsQuery.data ?? []).find((item) => item.id === tagId)?.name ??
                    "全部标签"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">全部标签</SelectItem>
                {(tagsQuery.data ?? []).map((tag) => (
                  <SelectItem key={tag.id} value={tag.id}>
                    {tag.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select
            value={sort}
            onValueChange={(value) => {
              const next = value as PostSort | null;
              if (next && next in SORT_LABELS) {
                setSort(next);
                setPage(1);
                setSelected(new Set());
              }
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue>{SORT_LABELS[sort]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {(Object.keys(SORT_LABELS) as PostSort[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {SORT_LABELS[key]}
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
                setTagId("all");
                setPage(1);
                setSelected(new Set());
              }}
            >
              重置筛选
            </Button>
          ) : null}
        </div>
      </section>

      {selected.size > 0 ? (
        <section className="admin-glass-card flex flex-wrap items-center gap-2 rounded-2xl p-3">
          <Checkbox
            checked={allSelected}
            onCheckedChange={(checked) => toggleAll(Boolean(checked))}
            aria-label="全选当前页"
          />
          <span className="text-sm text-muted-foreground">已选 {selected.size} 篇文章</span>
          <Button
            size="sm"
            variant="outline"
            disabled={batchPosts.isPending}
            onClick={() => void handleBatch("publish")}
          >
            <SendIcon data-icon="inline-start" />
            批量发布
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={batchPosts.isPending}
            onClick={() => void handleBatch("draft")}
          >
            <Undo2Icon data-icon="inline-start" />
            批量撤回
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-destructive hover:text-destructive"
            disabled={batchPosts.isPending}
            onClick={() => setBatchDeleting(true)}
          >
            <Trash2Icon data-icon="inline-start" />
            批量删除
          </Button>
        </section>
      ) : null}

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
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(checked) => toggleAll(Boolean(checked))}
                      aria-label="全选当前页"
                    />
                  </TableHead>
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
                  <TableRow key={post.id} data-state={selected.has(post.id) ? "selected" : undefined}>
                    <TableCell>
                      <Checkbox
                        checked={selected.has(post.id)}
                        onCheckedChange={(checked) =>
                          toggleSelected(post.id, Boolean(checked))
                        }
                        aria-label={`选择 ${post.title}`}
                      />
                    </TableCell>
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
                      {post.is_scheduled ? (
                        <Badge variant="outline" title={`计划发布时间：${formatDateTime(post.published_at)}`}>
                          定时发布
                        </Badge>
                      ) : (
                        <Badge variant={post.status === "published" ? "default" : "secondary"}>
                          {POST_STATUS_LABEL[post.status]}
                        </Badge>
                      )}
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
                        {post.is_scheduled ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`立即发布 ${post.title}`}
                              title="立即发布"
                              disabled={publishNow.isPending}
                              onClick={() => void handlePublishNow(post)}
                            >
                              <SendIcon data-icon="inline-start" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`取消定时 ${post.title}`}
                              title="取消定时并撤回为草稿"
                              disabled={cancelSchedule.isPending}
                              onClick={() => void handleCancelSchedule(post)}
                            >
                              <Undo2Icon data-icon="inline-start" />
                            </Button>
                          </>
                        ) : post.status === "published" ? (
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
                          aria-label={`统计 ${post.title}`}
                          title="阅读统计"
                          onClick={() => setStatsTarget(post)}
                        >
                          <ChartColumnIcon data-icon="inline-start" />
                        </Button>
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
              onPage={changePage}
            />
          </div>
        ) : null}
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="移入回收站"
        description={`确定将「${deleting?.title ?? ""}」移入回收站吗？可在回收站中恢复或彻底删除。`}
        confirmLabel="移入回收站"
        pending={deletePost.isPending}
        onConfirm={() => void handleDelete()}
      />

      <PostStatsDialog
        open={Boolean(statsTarget)}
        onOpenChange={(open) => !open && setStatsTarget(null)}
        postId={statsTarget?.id ?? null}
        postTitle={statsTarget?.title ?? ""}
      />

      <ConfirmDialog
        open={batchDeleting}
        onOpenChange={setBatchDeleting}
        title="批量移入回收站"
        description={`确定将选中的 ${selected.size} 篇文章移入回收站吗？可在回收站中恢复或彻底删除。`}
        confirmLabel="移入回收站"
        pending={batchPosts.isPending}
        onConfirm={() => void handleBatch("delete")}
      />
    </>
  );
}
