"use client";

import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Prec } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { ChevronDownIcon, ChevronUpIcon, SearchIcon, XIcon } from "lucide-react";
import {
  AdmonitionDirectiveDescriptor,
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  ButtonWithTooltip,
  ChangeAdmonitionType,
  ChangeCodeMirrorLanguage,
  CodeToggle,
  ConditionalContents,
  CreateLink,
  DiffSourceToggleWrapper,
  HighlightToggle,
  InsertAdmonition,
  InsertCodeBlock,
  InsertFrontmatter,
  InsertTable,
  InsertThematicBreak,
  ListsToggle,
  MDXEditor,
  Separator,
  StrikeThroughSupSubToggles,
  UndoRedo,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  directivesPlugin,
  frontmatterPlugin,
  headingsPlugin,
  iconComponentFor$,
  imagePlugin,
  insertImage$,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  quotePlugin,
  searchPlugin,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  useCellValue,
  useEditorSearch,
  usePublisher,
  type MDXEditorMethods,
  type RealmPlugin,
  type Translation,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import {
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const EDITOR_SYNC_DELAY = 300;

const CODE_BLOCK_LANGUAGES: Record<string, string> = {
  "": "纯文本",
  javascript: "JavaScript",
  typescript: "TypeScript",
  html: "HTML",
  css: "CSS",
  json: "JSON",
  bash: "Bash / Shell",
  python: "Python",
  java: "Java",
  go: "Go",
  rust: "Rust",
  c: "C",
  cpp: "C++",
  sql: "SQL",
  yaml: "YAML",
  markdown: "Markdown",
  diff: "Diff",
};

const CODE_BLOCK_EXTENSIONS = [
  Prec.highest(
    EditorView.theme(
      {
        "&": {
          backgroundColor: "transparent",
          color: "#e6edf7",
          fontSize: "12.5px",
        },
        ".cm-content": {
          caretColor: "#e6edf7",
          fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
        },
        ".cm-gutters": {
          backgroundColor: "transparent",
          color: "rgba(230, 237, 247, 0.35)",
          borderRight: "1px solid rgba(255, 255, 255, 0.08)",
        },
        ".cm-activeLine": { backgroundColor: "rgba(255, 255, 255, 0.04)" },
        ".cm-activeLineGutter": { backgroundColor: "transparent" },
        "&.cm-focused": { outline: "none" },
        ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection":
          {
            backgroundColor: "rgba(96, 165, 250, 0.32)",
          },
      },
      { dark: true }
    )
  ),
  Prec.highest(
    syntaxHighlighting(
      HighlightStyle.define([
        {
          tag: [
            tags.keyword,
            tags.controlKeyword,
            tags.operatorKeyword,
            tags.definitionKeyword,
            tags.modifier,
          ],
          color: "#93c5fd",
        },
        {
          tag: [
            tags.string,
            tags.special(tags.string),
            tags.regexp,
            tags.attributeValue,
          ],
          color: "#fcd34d",
        },
        {
          tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment],
          color: "#7c8aa5",
          fontStyle: "italic",
        },
        {
          tag: [tags.number, tags.bool, tags.null, tags.atom],
          color: "#6ee7b7",
        },
        {
          tag: [
            tags.function(tags.variableName),
            tags.function(tags.propertyName),
            tags.className,
            tags.typeName,
            tags.definition(tags.typeName),
          ],
          color: "#c4b5fd",
          fontWeight: "600",
        },
        {
          tag: [tags.operator, tags.punctuation, tags.separator],
          color: "#b6c2d9",
        },
        {
          tag: [tags.propertyName, tags.attributeName, tags.definition(tags.propertyName)],
          color: "#fcd34d",
        },
        { tag: [tags.tagName], color: "#93c5fd" },
        {
          tag: [tags.variableName, tags.definition(tags.variableName)],
          color: "#e6edf7",
        },
        { tag: [tags.meta, tags.processingInstruction], color: "#c4b5fd" },
      ])
    )
  ),
];

const MARKDOWN_OPTIONS = {
  listItemIndent: "one",
  bullet: "-",
  rule: "-",
} as const;

const TRANSLATIONS: Record<string, string> = {
  "toolbar.undo": "撤销 {{shortcut}}",
  "toolbar.redo": "重做 {{shortcut}}",
  "toolbar.bold": "加粗",
  "toolbar.removeBold": "取消加粗",
  "toolbar.italic": "斜体",
  "toolbar.removeItalic": "取消斜体",
  "toolbar.underline": "下划线",
  "toolbar.removeUnderline": "取消下划线",
  "toolbar.inlineCode": "行内代码",
  "toolbar.removeInlineCode": "取消行内代码",
  "toolbar.highlight": "高亮",
  "toolbar.removeHighlight": "取消高亮",
  "toolbar.strikethrough": "删除线",
  "toolbar.removeStrikethrough": "取消删除线",
  "toolbar.superscript": "上标",
  "toolbar.removeSuperscript": "取消上标",
  "toolbar.subscript": "下标",
  "toolbar.removeSubscript": "取消下标",
  "toolbar.bulletedList": "无序列表",
  "toolbar.numberedList": "有序列表",
  "toolbar.checkList": "任务列表",
  "toolbar.blockTypeSelect.placeholder": "段落样式",
  "toolbar.blockTypeSelect.selectBlockTypeTooltip": "选择段落样式",
  "toolbar.blockTypes.paragraph": "正文",
  "toolbar.blockTypes.quote": "引用",
  "toolbar.blockTypes.heading": "标题 {{level}}",
  "toolbar.link": "插入链接",
  "toolbar.image": "插入图片",
  "toolbar.table": "插入表格",
  "toolbar.thematicBreak": "插入分隔线",
  "toolbar.codeBlock": "插入代码块",
  "toolbar.admonition": "插入提示块",
  "toolbar.insertFrontmatter": "插入 Frontmatter",
  "toolbar.editFrontmatter": "编辑 Frontmatter",
  "toolbar.richText": "富文本",
  "toolbar.diffMode": "差异",
  "toolbar.source": "源码",
  "toolbar.toggleGroup": "切换组",
  "codeBlock.language": "代码语言",
  "codeBlock.selectLanguage": "选择代码语言",
  "codeBlock.inlineLanguage": "语言",
  "codeblock.delete": "删除代码块",
  "createLink.url": "链接地址",
  "createLink.urlPlaceholder": "https://example.com",
  "createLink.text": "显示文字",
  "createLink.title": "链接标题",
  "createLink.textTooltip": "链接的显示文字",
  "createLink.titleTooltip": "鼠标悬停时显示的链接标题",
  "createLink.saveTooltip": "保存链接",
  "createLink.cancelTooltip": "取消",
  "linkPreview.open": "打开链接",
  "linkPreview.edit": "编辑链接",
  "linkPreview.remove": "移除链接",
  "linkPreview.copyToClipboard": "复制链接地址",
  "linkPreview.copied": "已复制",
  "dialog.close": "关闭",
  "dialogControls.save": "保存",
  "dialogControls.cancel": "取消",
  "imageEditor.editImage": "编辑图片",
  "imageEditor.deleteImage": "删除图片",
  "uploadImage.dialogTitle": "插入图片",
  "uploadImage.dialogDescription": "输入图片地址，或上传一张图片。",
  "uploadImage.dialogDescriptionNoUpload": "输入图片地址。",
  "uploadImage.addViaUrlInstructions": "或直接输入图片地址：",
  "uploadImage.addViaUrlInstructionsNoUpload": "输入图片地址：",
  "uploadImage.alt": "替代文字",
  "uploadImage.title": "图片标题",
  "uploadImage.width": "宽度",
  "uploadImage.height": "高度",
  "uploadImage.uploadInstructions": "将图片拖放到此处，或",
  "uploadImage.uploading": "上传中…",
  "uploadImage.uploadError": "上传失败",
  "uploadImage.autoCompletePlaceholder": "输入图片地址",
  "table.deleteTable": "删除表格",
  "table.deleteRow": "删除此行",
  "table.deleteColumn": "删除此列",
  "table.insertRowAbove": "在上方插入行",
  "table.insertRowBelow": "在下方插入行",
  "table.insertColumnLeft": "在左侧插入列",
  "table.insertColumnRight": "在右侧插入列",
  "table.textAlignment": "文字对齐",
  "table.alignLeft": "左对齐",
  "table.alignCenter": "居中",
  "table.alignRight": "右对齐",
  "table.columnMenu": "列菜单",
  "table.rowMenu": "行菜单",
  "admonitions.note": "备注",
  "admonitions.tip": "提示",
  "admonitions.danger": "危险",
  "admonitions.info": "信息",
  "admonitions.caution": "注意",
  "admonitions.changeType": "切换提示块类型",
  "admonitions.placeholder": "提示块类型",
  "frontmatterEditor.title": "Frontmatter",
  "frontmatterEditor.dialogDescription": "编辑文档顶部的 YAML Frontmatter。",
  "frontmatterEditor.addEntry": "添加条目",
  "frontmatterEditor.key": "键",
  "frontmatterEditor.value": "值",
  "contentArea.editableMarkdown": "Markdown 编辑区",
};

function translate(
  key: string,
  defaultValue: string,
  interpolations?: Record<string, unknown>
): string {
  let value = TRANSLATIONS[key] ?? defaultValue;
  if (interpolations) {
    for (const [name, replacement] of Object.entries(interpolations)) {
      value = value.replaceAll(`{{${name}}}`, String(replacement));
    }
  }
  return value;
}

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

interface FocusedEditor {
  editorType?: string;
  rootNode?:
    | {
        getType?: () => string;
        getMdastNode?: () => { name?: string };
      }
    | null;
}

const ADMONITION_TYPES = ["note", "tip", "danger", "info", "caution"];

function whenInAdmonition(editor: FocusedEditor | null): boolean {
  const node = editor?.rootNode;
  if (!node || node.getType?.() !== "directive") return false;
  const name = node.getMdastNode?.().name;
  return Boolean(name && ADMONITION_TYPES.includes(name));
}

function InsertImageFromMediaButton() {
  const [open, setOpen] = useState(false);
  const insertImage = usePublisher(insertImage$);
  const iconComponentFor = useCellValue(iconComponentFor$);
  return (
    <>
      <ButtonWithTooltip title="插入图片" onClick={() => setOpen(true)}>
        {iconComponentFor("add_photo")}
      </ButtonWithTooltip>
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        title="插入图片"
        description="从媒体库选择一张图片，或上传新图片，插入到正文当前位置。"
        onSelect={(media) => {
          insertImage({
            src: media.url,
            altText: media.original_name,
          });
        }}
      />
    </>
  );
}

function EditorToolbar() {
  const search = useEditorSearch();
  const [findOpen, setFindOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [replacement, setReplacement] = useState("");
  const searchRef = useRef(search);

  useEffect(() => {
    searchRef.current = search;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.(".admin-mdx")) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setFindOpen(true);
        searchRef.current.openSearch();
      } else if (event.key === "Escape" && searchRef.current.isSearchOpen) {
        setFindOpen(false);
        searchRef.current.closeSearch();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function closeFind() {
    setFindOpen(false);
    setTerm("");
    search.setSearch("");
    search.closeSearch();
  }

  function changeTerm(value: string) {
    setTerm(value);
    search.setSearch(value);
  }

  const countLabel = term
    ? `${search.total === 0 ? 0 : search.cursor || 1}/${search.total}`
    : "";

  return (
    <>
      <DiffSourceToggleWrapper>
        <ConditionalContents
          options={[
            {
              when: (editor) => editor?.editorType === "codeblock",
              contents: () => <ChangeCodeMirrorLanguage />,
            },
            {
              fallback: () => (
                <>
                  <UndoRedo />
                  <Separator />
                  <BoldItalicUnderlineToggles />
                  <CodeToggle />
                  <HighlightToggle />
                  <Separator />
                  <StrikeThroughSupSubToggles />
                  <Separator />
                  <ListsToggle />
                  <Separator />
                  <ConditionalContents
                    options={[
                      {
                        when: (editor) => whenInAdmonition(editor),
                        contents: () => <ChangeAdmonitionType />,
                      },
                      { fallback: () => <BlockTypeSelect /> },
                    ]}
                  />
                  <Separator />
                  <CreateLink />
                  <InsertImageFromMediaButton />
                  <Separator />
                  <InsertTable />
                  <InsertThematicBreak />
                  <Separator />
                  <InsertCodeBlock />
                  <ConditionalContents
                    options={[
                      {
                        when: (editor) => !whenInAdmonition(editor),
                        contents: () => (
                          <>
                            <Separator />
                            <InsertAdmonition />
                          </>
                        ),
                      },
                    ]}
                  />
                  <Separator />
                  <InsertFrontmatter />
                  <Separator />
                  <button
                    type="button"
                    data-toolbar-item
                    aria-label="查找替换"
                    title="查找替换 (Ctrl+F)"
                    onClick={() => {
                      setFindOpen(true);
                      search.openSearch();
                    }}
                  >
                    <SearchIcon />
                  </button>
                </>
              ),
            },
          ]}
        />
      </DiffSourceToggleWrapper>
      {findOpen ? (
        <div className="admin-find-bar">
          <input
            className="admin-find-input"
            value={term}
            onChange={(event) => changeTerm(event.target.value)}
            placeholder="查找…"
            aria-label="查找"
            autoFocus
          />
          <span className="admin-find-count">{countLabel}</span>
          <button
            type="button"
            data-toolbar-item
            aria-label="上一个匹配"
            title="上一个"
            onClick={() => search.prev()}
          >
            <ChevronUpIcon />
          </button>
          <button
            type="button"
            data-toolbar-item
            aria-label="下一个匹配"
            title="下一个"
            onClick={() => search.next()}
          >
            <ChevronDownIcon />
          </button>
          <input
            className="admin-find-input"
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
            placeholder="替换为…"
            aria-label="替换为"
          />
          <button
            type="button"
            className="admin-find-action"
            onClick={() => search.replace(replacement)}
            disabled={!countLabel || search.total === 0}
          >
            替换
          </button>
          <button
            type="button"
            className="admin-find-action"
            onClick={() => search.replaceAll(replacement)}
            disabled={!term || search.total === 0}
          >
            全部替换
          </button>
          <button
            type="button"
            data-toolbar-item
            aria-label="关闭查找"
            title="关闭"
            onClick={closeFind}
          >
            <XIcon />
          </button>
        </div>
      ) : null}
    </>
  );
}

const EDITOR_PLUGINS: RealmPlugin[] = [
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
  diffSourcePlugin({ viewMode: "rich-text" }),
  directivesPlugin({ directiveDescriptors: [AdmonitionDirectiveDescriptor] }),
  frontmatterPlugin(),
  toolbarPlugin({ toolbarContents: () => <EditorToolbar /> }),
];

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
  const initialMarkdown = useMemo(
    () => normalizeAdmonitionFences(value),
    [value]
  );
  const initialValueRef = useRef(initialMarkdown);
  const latestMarkdownRef = useRef(initialMarkdown);
  const timerRef = useRef<number | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const errorId = useId();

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
    <div className="admin-mdx">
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
        translation={translate as Translation}
        toMarkdownOptions={MARKDOWN_OPTIONS}
        plugins={EDITOR_PLUGINS}
      />
    </div>
  );
}
