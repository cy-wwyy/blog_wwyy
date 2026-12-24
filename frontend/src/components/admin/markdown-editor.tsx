"use client";

import {
  AdmonitionDirectiveDescriptor,
  MDXEditor,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  directivesPlugin,
  frontmatterPlugin,
  headingsPlugin,
  imagePlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  quotePlugin,
  searchPlugin,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  type MDXEditorMethods,
  type RealmPlugin,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

import { createCopilotCodeMirrorExtension } from "@/components/admin/copilot-codemirror";
import {
  CopilotGhostOverlay,
  CopilotLoadingOverlay,
} from "@/components/admin/copilot-ghost";
import { EditorToolbar } from "@/components/admin/editor-toolbar";
import {
  CODE_BLOCK_EXTENSIONS,
  CODE_BLOCK_LANGUAGES,
  MARKDOWN_OPTIONS,
  translate,
  type EditorTranslation,
} from "@/components/admin/markdown-editor-config";
import { useRichCopilot } from "@/components/admin/use-rich-copilot";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAdminSettings } from "@/hooks/use-settings";
import { requestCopilotCompletion, type CopilotBridge } from "@/lib/copilot";

const EDITOR_SYNC_DELAY = 300;

async function uploadImageFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/v1/media", {
    method: "POST",
    body: formData,
  });
  const data = (await response.json()) as { url?: string; detail?: unknown };
  if (!response.ok || !data.url) {
    const detail =
      typeof data.detail === "string" ? data.detail : "图片上传失败";
    throw new Error(detail);
  }
  return data.url;
}

function createEditorPlugins(copilotBridge: CopilotBridge): RealmPlugin[] {
  return [
    headingsPlugin(),
    listsPlugin(),
    quotePlugin(),
    thematicBreakPlugin(),
    tablePlugin(),
    imagePlugin({
      imageUploadHandler: uploadImageFile,
      disableImageResize: true,
    }),
    linkPlugin(),
    linkDialogPlugin(),
    codeBlockPlugin({ defaultCodeBlockLanguage: "" }),
    codeMirrorPlugin({
      codeBlockLanguages: CODE_BLOCK_LANGUAGES,
      codeMirrorExtensions: CODE_BLOCK_EXTENSIONS,
    }),
    markdownShortcutPlugin(),
    searchPlugin(),
    diffSourcePlugin({
      viewMode: "rich-text",
      codeMirrorExtensions: [createCopilotCodeMirrorExtension(copilotBridge)],
    }),
    directivesPlugin({ directiveDescriptors: [AdmonitionDirectiveDescriptor] }),
    frontmatterPlugin(),
    toolbarPlugin({ toolbarContents: () => <EditorToolbar /> }),
  ];
}

export interface MarkdownEditorHandle {
  getMarkdown: () => string;
}

/**
 * The backend's markdown-it container plugin accepts admonition fences such as
 * `::: tip` (with whitespace) and `:::tip 标题` (with an ignored title), while
 * micromark-extension-directive used by MDXEditor only recognises `:::tip`.
 * Normalise those opening fences so the editor shows them as admonition
 * blocks instead of literal paragraph text.
 */
function normalizeAdmonitionFences(markdown: string): string {
  let fenceChar: string | null = null;
  let fenceLength = 0;
  let changed = false;
  const lines = markdown.split("\n").map((line) => {
    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fence) {
      const char = fence[1][0];
      const length = fence[1].length;
      if (fenceChar === null) {
        fenceChar = char;
        fenceLength = length;
      } else if (
        char === fenceChar &&
        length >= fenceLength &&
        line.trim().replace(new RegExp(`^${char}+`), "").trim() === ""
      ) {
        fenceChar = null;
      }
      return line;
    }
    if (fenceChar !== null) return line;
    const match = line.match(
      /^(\s*):::(?!:)\s*(note|tip|info|danger|caution)(?:[ \t]+.*)?$/
    );
    if (!match) return line;
    const normalized = `${match[1]}:::${match[2]}`;
    if (normalized !== line) changed = true;
    return normalized;
  });
  return changed ? lines.join("\n") : markdown;
}

export function MarkdownEditor({
  editorRef,
  value,
  onChange,
  onDirty,
}: {
  editorRef: RefObject<MarkdownEditorHandle | null>;
  value: string;
  onChange?: (markdown: string) => void;
  onDirty?: () => void;
}) {
  const mdxRef = useRef<MDXEditorMethods>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const initialMarkdown = useMemo(
    () => normalizeAdmonitionFences(value),
    [value]
  );
  const initialValueRef = useRef(initialMarkdown);
  const latestMarkdownRef = useRef(initialMarkdown);
  const timerRef = useRef<number | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const errorId = useId();
  const settingsQuery = useAdminSettings();
  const copilot = settingsQuery.data?.ai?.features?.copilot;
  const copilotReady = Boolean(copilot?.enabled && copilot?.model_id);
  const { richGhost, copilotLoading, setCopilotLoading, copilotReadyRef } =
    useRichCopilot({ containerRef, mdxRef, copilotReady });
  const [copilotBridge] = useState<CopilotBridge>(() => ({
    isEnabled: () => copilotReadyRef.current,
    request: (prefix, suffix, signal) =>
      requestCopilotCompletion(prefix, suffix, signal),
    setLoading: (loading) => setCopilotLoading(loading),
  }));
  const editorPlugins = useMemo(
    () => createEditorPlugins(copilotBridge),
    [copilotBridge]
  );

  useEffect(() => {
    editorRef.current = {
      getMarkdown: () =>
        mdxRef.current?.getMarkdown() ?? initialValueRef.current,
    };
    return () => {
      editorRef.current = null;
    };
  }, [editorRef]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleChange = useCallback(
    (markdown: string, initialMarkdownNormalize: boolean) => {
      latestMarkdownRef.current = markdown;
      if (initialMarkdownNormalize) {
        // The editor normalized the initial Markdown on mount; surface it to
        // the preview without flagging the post as modified.
        onChange?.(markdown);
        return;
      }
      setParseError(null);
      onDirty?.();
      if (!onChange) return;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        onChange(latestMarkdownRef.current);
      }, EDITOR_SYNC_DELAY);
    },
    [onChange, onDirty]
  );

  const handleError = useCallback((payload: { error: string }) => {
    setParseError(payload.error);
  }, []);

  return (
    <div ref={containerRef} className="admin-mdx">
      <CopilotGhostOverlay ghost={richGhost} />
      <CopilotLoadingOverlay loading={copilotLoading} />
      {parseError ? (
        <Alert className="mb-3" variant="destructive" id={errorId}>
          <AlertTitle>Markdown 解析失败</AlertTitle>
          <AlertDescription>
            当前内容包含富文本模式暂不支持的语法（例如脚注或未闭合的 HTML
            标签）。可切换到「源码」模式修改后再切回富文本模式，原始内容不会丢失。
          </AlertDescription>
        </Alert>
      ) : null}
      <MDXEditor
        ref={mdxRef}
        markdown={initialMarkdown}
        onChange={handleChange}
        onError={handleError}
        className="admin-mdx-editor"
        contentEditableClassName="admin-mdx-content"
        translation={translate as EditorTranslation}
        toMarkdownOptions={MARKDOWN_OPTIONS}
        plugins={editorPlugins}
      />
    </div>
  );
}
