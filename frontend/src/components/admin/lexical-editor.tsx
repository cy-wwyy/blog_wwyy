"use client";

import { $createCodeNode, $isCodeNode, CodeNode } from "@lexical/code";
import { ClipboardDOMImportExtension } from "@lexical/clipboard";
import {
  CodePrismExtension,
  PrismTokenizer,
  getLanguageFriendlyName,
} from "@lexical/code-prism";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-json";
import "prismjs/components/prism-yaml";
import {
  ClickAfterLastBlockExtension,
  NodeSelectionExtension,
} from "@lexical/extension";
import { HistoryExtension } from "@lexical/history";
import { LinkExtension, TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
  CheckListExtension,
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  ListExtension,
  ListNode,
} from "@lexical/list";
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  CHECK_LIST,
  CODE,
  HEADING,
  INLINE_CODE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  LINK,
  ORDERED_LIST,
  QUOTE,
  STRIKETHROUGH,
  UNORDERED_LIST,
  type Transformer,
} from "@lexical/markdown";
import {
  $createHeadingNode,
  $createQuoteNode,
  HeadingNode,
  QuoteNode,
  RichTextExtension,
} from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
  $getNearestNodeOfType,
  $insertNodeToNearestRoot,
} from "@lexical/utils";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { useExtensionSignalValue } from "@lexical/react/useExtensionSignalValue";
import {
  $createParagraphNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  configExtension,
  defineExtension,
  FORMAT_TEXT_COMMAND,
  HISTORY_MERGE_TAG,
  REDO_COMMAND,
  TextNode,
  UNDO_COMMAND,
  type LexicalEditor as LexicalEditorInstance,
} from "lexical";
import {
  BoldIcon,
  CodeIcon,
  Heading2Icon,
  Heading3Icon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  PilcrowIcon,
  QuoteIcon,
  Redo2Icon,
  SquareCodeIcon,
  StrikethroughIcon,
  Table2Icon,
  Undo2Icon,
} from "lucide-react";
import {
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";

import {
  $createImageNode,
  $createRawBlockNode,
  ImageNode,
  RawBlockNode,
  type RawBlockKind,
} from "./lexical-nodes";

const EDITOR_SYNC_DELAY = 300;
const TABLE_TEMPLATE = "| 列 1 | 列 2 |\n| --- | --- |\n|  |  |";
const PLAIN_CODE_LANGUAGE_VALUE = "__plain__";
// Prism grammars shipped by @lexical/code-prism plus bash/json/yaml imported
// above. Values are the fence info strings used in Markdown.
const CODE_LANGUAGE_OPTIONS: Array<[string, string]> = [
  [PLAIN_CODE_LANGUAGE_VALUE, "纯文本"],
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["html", "HTML"],
  ["css", "CSS"],
  ["json", "JSON"],
  ["bash", "Bash / Shell"],
  ["python", "Python"],
  ["java", "Java"],
  ["go", "Go"],
  ["rust", "Rust"],
  ["c", "C"],
  ["cpp", "C++"],
  ["sql", "SQL"],
  ["yaml", "YAML"],
  ["markdown", "Markdown"],
  ["diff", "Diff"],
];
const CODE_LANGUAGE_ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  py: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  md: "markdown",
  yml: "yaml",
  markup: "html",
  xml: "html",
  golang: "go",
  plain: PLAIN_CODE_LANGUAGE_VALUE,
  plaintext: PLAIN_CODE_LANGUAGE_VALUE,
  text: PLAIN_CODE_LANGUAGE_VALUE,
};
// Keep untagged code blocks untagged on Markdown round-trip instead of
// defaulting them to JavaScript.
const CODE_TOKENIZER = { ...PrismTokenizer, defaultLanguage: null };

const EDITOR_THEME = {
  paragraph: "lex-p",
  heading: {
    h1: "lex-h1",
    h2: "lex-h2",
    h3: "lex-h3",
    h4: "lex-h4",
    h5: "lex-h4",
    h6: "lex-h4",
  },
  quote: "lex-quote",
  list: {
    ul: "lex-ul",
    ol: "lex-ol",
    listitem: "lex-li",
    checklist: "lex-checklist",
    listitemChecked: "lex-checklist-checked",
    listitemUnchecked: "lex-checklist-unchecked",
  },
  link: "lex-link",
  text: {
    bold: "lex-bold",
    italic: "lex-italic",
    strikethrough: "lex-strike",
    code: "lex-inline-code",
  },
  code: "lex-code",
  codeHighlight: {
    atrule: "lex-token-keyword",
    attr: "lex-token-attr",
    boolean: "lex-token-number",
    builtin: "lex-token-builtin",
    cdata: "lex-token-comment",
    char: "lex-token-string",
    class: "lex-token-function",
    "class-name": "lex-token-function",
    comment: "lex-token-comment",
    constant: "lex-token-number",
    deleted: "lex-token-deleted",
    doctype: "lex-token-comment",
    entity: "lex-token-operator",
    function: "lex-token-function",
    important: "lex-token-keyword",
    inserted: "lex-token-inserted",
    keyword: "lex-token-keyword",
    namespace: "lex-token-operator",
    number: "lex-token-number",
    operator: "lex-token-operator",
    prolog: "lex-token-comment",
    property: "lex-token-attr",
    punctuation: "lex-token-punctuation",
    regex: "lex-token-string",
    selector: "lex-token-selector",
    string: "lex-token-string",
    symbol: "lex-token-number",
    tag: "lex-token-keyword",
    url: "lex-token-string",
    variable: "lex-token-variable",
  },
  table: "lex-table",
};

const IMAGE_TRANSFORMER: Transformer = {
  type: "text-match",
  dependencies: [ImageNode],
  importRegExp: /!\[([^\]]*)\]\(([^)\s]+)\)/,
  regExp: /!\[([^\]]*)\]\(([^)\s]+)\)$/,
  replace: (textNode, match) => {
    const alt = match[1] ?? "";
    const url = match[2] ?? "";
    textNode.replace($createImageNode(url, alt));
  },
};

// Same as the default `TRANSFORMERS` bundle, with two adjustments:
// - `CHECK_LIST` is added ahead of the plain list transformers so `- [ ]` task
//   items import/export as checklist nodes.
// - `HIGHLIGHT` (`==text==`) is left out because the backend markdown-it
//   pipeline does not render it; keeping it would let the editor produce
//   Markdown that the preview and public site show as literal text.
const EDITOR_TRANSFORMERS: Transformer[] = [
  HEADING,
  QUOTE,
  CHECK_LIST,
  UNORDERED_LIST,
  ORDERED_LIST,
  CODE,
  INLINE_CODE,
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  STRIKETHROUGH,
  // Match image syntax before the link transformer so `![alt](url)` is not
  // consumed as a link with a leading `!`.
  IMAGE_TRANSFORMER,
  LINK,
];

interface RawBlock {
  markdown: string;
  kind: RawBlockKind;
}

const TABLE_LINE_RE = /^\s*\|.*\|\s*$/;
const TABLE_DELIMITER_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;
const FOOTNOTE_DEFINITION_RE = /^ {0,3}\[\^[^\]]+\]:/;
const INDENTED_LINE_RE = /^(?: {4}|\t)/;

function extractRawBlocks(markdown: string): { text: string; blocks: RawBlock[] } {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const output: string[] = [];
  const blocks: RawBlock[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const next = lines[index + 1];
    if (TABLE_LINE_RE.test(line) && next !== undefined && TABLE_DELIMITER_RE.test(next)) {
      const tableLines = [line, next];
      index += 2;
      while (index < lines.length && TABLE_LINE_RE.test(lines[index])) {
        tableLines.push(lines[index]);
        index += 1;
      }
      blocks.push({ markdown: tableLines.join("\n"), kind: "table" });
      output.push(`RAWBLOCKTOKEN${blocks.length - 1}END`);
      continue;
    }
    if (FOOTNOTE_DEFINITION_RE.test(line)) {
      let end = index + 1;
      while (end < lines.length) {
        if (INDENTED_LINE_RE.test(lines[end])) {
          end += 1;
          continue;
        }
        if (lines[end].trim() === "") {
          let lookahead = end + 1;
          while (lookahead < lines.length && lines[lookahead].trim() === "") {
            lookahead += 1;
          }
          if (
            lookahead < lines.length &&
            INDENTED_LINE_RE.test(lines[lookahead])
          ) {
            end = lookahead;
            continue;
          }
        }
        break;
      }
      blocks.push({
        markdown: lines.slice(index, end).join("\n").trimEnd(),
        kind: "footnote",
      });
      output.push(`RAWBLOCKTOKEN${blocks.length - 1}END`);
      index = end;
      continue;
    }
    output.push(line);
    index += 1;
  }
  return { text: output.join("\n"), blocks };
}

/**
 * Load markdown into the Lexical root. Constructs the rich-text editor cannot
 * represent natively (GFM tables, footnote definitions) are kept as editable
 * raw-markdown decorator blocks so they survive a round-trip untouched.
 */
function $loadMarkdown(markdown: string) {
  const root = $getRoot();
  root.clear();
  const { text, blocks } = extractRawBlocks(markdown ?? "");
  if (text.trim()) {
    $convertFromMarkdownString(text, EDITOR_TRANSFORMERS);
  }
  if (blocks.length > 0) {
    for (const child of root.getChildren()) {
      if (!$isParagraphNode(child)) continue;
      const match = /^RAWBLOCKTOKEN(\d+)END$/.exec(child.getTextContent().trim());
      if (!match) continue;
      const block = blocks[Number(match[1])];
      if (block === undefined) continue;
      child.replace($createRawBlockNode(block.markdown, block.kind));
    }
  }
}

function $saveMarkdown(): string {
  return $convertToMarkdownString(EDITOR_TRANSFORMERS).trim();
}

function Toolbar({
  onInsertImage,
}: {
  onInsertImage: () => void;
}) {
  const [editor] = useLexicalComposerContext();
  const canUndo = useExtensionSignalValue(HistoryExtension, "canUndo");
  const canRedo = useExtensionSignalValue(HistoryExtension, "canRedo");
  const [formats, setFormats] = useState<Record<string, boolean>>({});
  const [blockType, setBlockType] = useState<string>("paragraph");
  const [listType, setListType] = useState<string | null>(null);
  const [codeNodeKey, setCodeNodeKey] = useState<string | null>(null);
  const [codeLanguage, setCodeLanguage] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) return;
        setFormats({
          bold: selection.hasFormat("bold"),
          italic: selection.hasFormat("italic"),
          strikethrough: selection.hasFormat("strikethrough"),
          code: selection.hasFormat("code"),
        });
        const anchor = selection.anchor.getNode();
        let block = "paragraph";
        let nextListType: string | null = null;
        let nextCodeKey: string | null = null;
        let nextCodeLanguage = "";
        const heading = $getNearestNodeOfType(anchor, HeadingNode);
        const quote = $getNearestNodeOfType(anchor, QuoteNode);
        const code = $getNearestNodeOfType(anchor, CodeNode);
        const list = $getNearestNodeOfType(anchor, ListNode);
        if (heading) block = `h${heading.getTag().slice(1)}`;
        else if (quote) block = "quote";
        else if (code) {
          block = "code";
          nextCodeKey = code.getKey();
          nextCodeLanguage = code.getLanguage() ?? "";
        } else if (list) {
          block = "list";
          nextListType = list.getListType();
        }
        setBlockType(block);
        setListType(nextListType);
        setCodeNodeKey(nextCodeKey);
        setCodeLanguage(nextCodeLanguage);
      });
    });
  }, [editor]);

  const normalizedCodeLanguage = codeLanguage
    ? (CODE_LANGUAGE_ALIASES[codeLanguage] ?? codeLanguage)
    : PLAIN_CODE_LANGUAGE_VALUE;
  const codeLanguageOptions = useMemo(() => {
    if (
      normalizedCodeLanguage === PLAIN_CODE_LANGUAGE_VALUE ||
      CODE_LANGUAGE_OPTIONS.some(
        ([value]) => value === normalizedCodeLanguage
      )
    ) {
      return CODE_LANGUAGE_OPTIONS;
    }
    return [
      ...CODE_LANGUAGE_OPTIONS,
      [
        normalizedCodeLanguage,
        getLanguageFriendlyName(codeLanguage),
      ] as [string, string],
    ];
  }, [codeLanguage, normalizedCodeLanguage]);
  const codeLanguageLabel =
    codeLanguageOptions.find(([value]) => value === normalizedCodeLanguage)?.[1] ??
    "纯文本";

  function setBlock(kind: "p" | "h2" | "h3" | "quote" | "code") {
    editor.update(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) return;
      if (kind === "p") {
        $setBlocksType(selection, () => $createParagraphNode());
      } else if (kind === "quote") {
        $setBlocksType(selection, () => $createQuoteNode());
      } else if (kind === "code") {
        $setBlocksType(selection, () => $createCodeNode());
      } else {
        const tag = kind === "h2" ? "h2" : "h3";
        $setBlocksType(selection, () => $createHeadingNode(tag));
      }
    });
  }

  function applyLink() {
    const trimmed = linkUrl.trim();
    let url = trimmed;
    if (trimmed && !/^https?:\/\//i.test(trimmed)) url = `https://${trimmed}`;
    const selection = $getSelection();
    if ($isRangeSelection(selection) && selection.isCollapsed() && url) {
      toast.add({
        title: "请先选中文字",
        description: "选中要添加链接的文字后再设置链接地址。",
        type: "info",
      });
      return;
    }
    editor.dispatchCommand(TOGGLE_LINK_COMMAND, url || null);
    setLinkOpen(false);
    setLinkUrl("");
  }

  function insertTable() {
    editor.update(() => {
      $insertNodeToNearestRoot($createRawBlockNode(TABLE_TEMPLATE, "table"));
    });
  }

  function updateCodeLanguage(value: string) {
    if (!codeNodeKey) return;
    const next = value === PLAIN_CODE_LANGUAGE_VALUE ? "" : value;
    setCodeLanguage(next);
    editor.update(() => {
      const node = $getNodeByKey(codeNodeKey);
      if ($isCodeNode(node)) {
        node.setLanguage(next || undefined);
      }
    });
  }

  const btnClass = (active: boolean) =>
    `lexical-toolbar-btn${active ? " is-active" : ""}`;

  return (
    <>
      <div className="lexical-toolbar" role="toolbar" aria-label="编辑工具栏">
        <button
          type="button"
          className={btnClass(false)}
          title="撤销"
          aria-label="撤销"
          disabled={!canUndo}
          onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
        >
          <Undo2Icon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(false)}
          title="重做"
          aria-label="重做"
          disabled={!canRedo}
          onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
        >
          <Redo2Icon className="size-3.5" />
        </button>

        <span className="lexical-toolbar-sep" />

        <button
          type="button"
          className={btnClass(blockType === "paragraph")}
          title="正文"
          aria-label="正文"
          onClick={() => setBlock("p")}
        >
          <PilcrowIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(blockType === "h2")}
          title="二级标题"
          aria-label="二级标题"
          onClick={() => setBlock("h2")}
        >
          <Heading2Icon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(blockType === "h3")}
          title="三级标题"
          aria-label="三级标题"
          onClick={() => setBlock("h3")}
        >
          <Heading3Icon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(blockType === "quote")}
          title="引用"
          aria-label="引用"
          onClick={() => setBlock("quote")}
        >
          <QuoteIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(blockType === "code")}
          title="代码块"
          aria-label="代码块"
          onClick={() => setBlock("code")}
        >
          <SquareCodeIcon className="size-3.5" />
        </button>
        {blockType === "code" ? (
          <Select
            value={normalizedCodeLanguage}
            onValueChange={(value) => {
              if (typeof value === "string") updateCodeLanguage(value);
            }}
          >
            <SelectTrigger
              size="sm"
              className="h-7 min-w-[104px] px-2 text-xs"
              aria-label="代码语言"
              title="代码语言"
            >
              <SelectValue>{codeLanguageLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {codeLanguageOptions.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        ) : null}

        <span className="lexical-toolbar-sep" />

        <button
          type="button"
          className={btnClass(Boolean(formats.bold))}
          title="加粗"
          aria-label="加粗"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold")}
        >
          <BoldIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(Boolean(formats.italic))}
          title="斜体"
          aria-label="斜体"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic")}
        >
          <ItalicIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(Boolean(formats.strikethrough))}
          title="删除线"
          aria-label="删除线"
          onClick={() =>
            editor.dispatchCommand(FORMAT_TEXT_COMMAND, "strikethrough")
          }
        >
          <StrikethroughIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(Boolean(formats.code))}
          title="行内代码"
          aria-label="行内代码"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "code")}
        >
          <CodeIcon className="size-3.5" />
        </button>

        <span className="lexical-toolbar-sep" />

        <button
          type="button"
          className={btnClass(listType === "bullet")}
          title="无序列表"
          aria-label="无序列表"
          onClick={() => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)}
        >
          <ListIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(listType === "number")}
          title="有序列表"
          aria-label="有序列表"
          onClick={() => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)}
        >
          <ListOrderedIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(listType === "check")}
          title="任务列表"
          aria-label="任务列表"
          onClick={() => editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined)}
        >
          <ListChecksIcon className="size-3.5" />
        </button>

        <span className="lexical-toolbar-sep" />

        <button
          type="button"
          className={btnClass(false)}
          title="插入链接"
          aria-label="插入链接"
          onClick={() => setLinkOpen(true)}
        >
          <LinkIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(false)}
          title="插入图片"
          aria-label="插入图片"
          onClick={onInsertImage}
        >
          <ImageIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(false)}
          title="插入表格"
          aria-label="插入表格"
          onClick={insertTable}
        >
          <Table2Icon className="size-3.5" />
        </button>
      </div>

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>插入链接</DialogTitle>
            <DialogDescription>选中文字后输入链接地址；留空可移除已有链接。</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="lexical-link-url">链接地址</FieldLabel>
              <Input
                id="lexical-link-url"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder="https://example.com"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyLink();
                  }
                }}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLinkOpen(false)}>
              取消
            </Button>
            <Button type="button" onClick={applyLink}>
              确定
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export interface LexicalEditorHandle {
  getMarkdown: () => string;
}

function EditorBridge({
  editorRef,
  onChange,
  onDirty,
}: {
  editorRef: { current: LexicalEditorInstance | null };
  onChange?: (markdown: string) => void;
  onDirty?: () => void;
}) {
  const [editor] = useLexicalComposerContext();
  const [mediaOpen, setMediaOpen] = useState(false);

  useEffect(() => {
    editorRef.current = editor;
    return () => {
      editorRef.current = null;
    };
  }, [editor, editorRef]);

  useEffect(() => {
    let timer: number | null = null;
    const unregister = editor.registerUpdateListener(
      ({ dirtyElements, dirtyLeaves, prevEditorState, tags }) => {
        // Mirror OnChangePlugin defaults: ignore selection-only updates,
        // history merges (including initial state), and the empty editor.
        if (
          (dirtyElements.size === 0 && dirtyLeaves.size === 0) ||
          tags.has(HISTORY_MERGE_TAG) ||
          prevEditorState.isEmpty()
        ) {
          return;
        }
        onDirty?.();
        if (!onChange) return;
        if (timer !== null) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          timer = null;
          onChange(editor.read("latest", () => $saveMarkdown()));
        }, EDITOR_SYNC_DELAY);
      }
    );
    return () => {
      unregister();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [editor, onChange, onDirty]);

  function insertImage(url: string, alt: string) {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        selection.insertNodes([$createImageNode(url, alt)]);
      } else {
        const paragraph = $createParagraphNode();
        paragraph.append($createImageNode(url, alt));
        $getRoot().append(paragraph);
      }
    });
  }

  return (
    <>
      <Toolbar onInsertImage={() => setMediaOpen(true)} />
      <MediaPickerDialog
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        title="插入图片"
        description="选择一张图片插入到正文当前位置。"
        onSelect={(media) => insertImage(media.url, media.original_name)}
      />
    </>
  );
}

export function LexicalEditor({
  ref,
  value,
  onChange,
  onDirty,
  placeholder = "开始写作… 支持 Markdown 快捷输入（## 标题、- 列表、> 引用等）",
}: {
  ref?: Ref<LexicalEditorHandle>;
  value: string;
  onChange?: (markdown: string) => void;
  onDirty?: () => void;
  placeholder?: string;
}) {
  // Only the mount-time Markdown seeds the editor; later edits are owned by
  // the Lexical editor state and flow out through the update listener below.
  const [initialMarkdown] = useState(value);
  const editorInstanceRef = useRef<LexicalEditorInstance | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () => {
        const editor = editorInstanceRef.current;
        if (!editor) return initialMarkdown;
        return editor.read("force-commit", () => $saveMarkdown());
      },
    }),
    [initialMarkdown]
  );

  const editorExtension = useMemo(
    () =>
      defineExtension({
        name: "@blog-wwyy/admin-editor",
        namespace: "blog-wwyy-editor",
        theme: EDITOR_THEME,
        nodes: [ImageNode, RawBlockNode],
        dependencies: [
          RichTextExtension,
          HistoryExtension,
          ListExtension,
          CheckListExtension,
          configExtension(CodePrismExtension, {
            tokenizer: CODE_TOKENIZER,
          }),
          NodeSelectionExtension,
          ClickAfterLastBlockExtension,
          configExtension(LinkExtension, {
            validateUrl: (url: string) => /^(https?:|mailto:|\/)/i.test(url),
          }),
          ClipboardDOMImportExtension,
        ],
        $initialEditorState() {
          $loadMarkdown(initialMarkdown);
        },
        register(editor) {
          // Markdown has no underline syntax, so drop the format everywhere
          // (e.g. pasted rich text) instead of letting it vanish on export.
          return editor.registerNodeTransform(TextNode, (node) => {
            if (node.hasFormat("underline")) {
              node.toggleFormat("underline");
            }
          });
        },
      }),
    [initialMarkdown]
  );

  return (
    <div className="admin-lexical">
      <div className="lexical-shell">
        <LexicalExtensionComposer
          extension={editorExtension}
          contentEditable={null}
        >
          <EditorBridge
            editorRef={editorInstanceRef}
            onChange={onChange}
            onDirty={onDirty}
          />
          <div className="lexical-editor-wrap">
            <ContentEditable
              className="lexical-editor"
              aria-label="文章正文编辑器"
              aria-placeholder={placeholder}
              placeholder={<div className="lex-placeholder">{placeholder}</div>}
            />
          </div>
          <MarkdownShortcutPlugin transformers={EDITOR_TRANSFORMERS} />
        </LexicalExtensionComposer>
      </div>
    </div>
  );
}

