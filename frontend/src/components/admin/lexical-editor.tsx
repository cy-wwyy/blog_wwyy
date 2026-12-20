"use client";

import { $createCodeNode, CodeNode } from "@lexical/code";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  TRANSFORMERS,
  type Transformer,
} from "@lexical/markdown";
import {
  $createHeadingNode,
  $createQuoteNode,
  HeadingNode,
  QuoteNode,
} from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import { $getNearestNodeOfType } from "@lexical/utils";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import {
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";
import { TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type EditorState,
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
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";
import { useEffect, useState } from "react";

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
import { toast } from "@/components/ui/toast";

import {
  $createImageNode,
  $createRawBlockNode,
  ImageNode,
  RawBlockNode,
} from "./lexical-nodes";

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
  },
  link: "lex-link",
  text: {
    bold: "lex-bold",
    italic: "lex-italic",
    underline: "lex-underline",
    strikethrough: "lex-strike",
    code: "lex-inline-code",
  },
  code: "lex-code",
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

const EDITOR_TRANSFORMERS: Transformer[] = [...TRANSFORMERS, IMAGE_TRANSFORMER];

function extractRawBlocks(markdown: string): { text: string; blocks: string[] } {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const output: string[] = [];
  const blocks: string[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const next = lines[index + 1];
    if (
      /^\s*\|.*\|\s*$/.test(line) &&
      next !== undefined &&
      /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(next)
    ) {
      const tableLines = [line, next];
      index += 2;
      while (index < lines.length && /^\s*\|.*\|\s*$/.test(lines[index])) {
        tableLines.push(lines[index]);
        index += 1;
      }
      blocks.push(tableLines.join("\n"));
      output.push(`RAWBLOCKTOKEN${blocks.length - 1}END`);
    } else {
      output.push(line);
      index += 1;
    }
  }
  return { text: output.join("\n"), blocks };
}

/**
 * Load markdown into the Lexical root. Tables are kept as raw markdown decorator
 * blocks so they survive a round-trip without being mangled.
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
      child.replace($createRawBlockNode(block));
    }
  }
}

function $saveMarkdown(): string {
  return $convertToMarkdownString(EDITOR_TRANSFORMERS).trim();
}

function InitialContentPlugin({ markdown }: { markdown: string }) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    editor.update(
      () => {
        $loadMarkdown(markdown);
      },
      { discrete: true }
    );
    // Intentionally only run on mount; later changes flow through onChange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);
  return null;
}

function Toolbar({
  onInsertImage,
}: {
  onInsertImage: () => void;
}) {
  const [editor] = useLexicalComposerContext();
  const [formats, setFormats] = useState<Record<string, boolean>>({});
  const [blockType, setBlockType] = useState<string>("paragraph");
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
          underline: selection.hasFormat("underline"),
          strikethrough: selection.hasFormat("strikethrough"),
          code: selection.hasFormat("code"),
        });
        const anchor = selection.anchor.getNode();
        let block = "paragraph";
        const heading = $getNearestNodeOfType(anchor, HeadingNode);
        const quote = $getNearestNodeOfType(anchor, QuoteNode);
        const code = $getNearestNodeOfType(anchor, CodeNode);
        const list = $getNearestNodeOfType(anchor, ListNode);
        if (heading) block = `h${heading.getTag().slice(1)}`;
        else if (quote) block = "quote";
        else if (code) block = "code";
        else if (list) block = "list";
        setBlockType(block);
      });
    });
  }, [editor]);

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
          onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
        >
          <Undo2Icon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(false)}
          title="重做"
          aria-label="重做"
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
          className={btnClass(Boolean(formats.underline))}
          title="下划线"
          aria-label="下划线"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline")}
        >
          <UnderlineIcon className="size-3.5" />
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
          className={btnClass(false)}
          title="无序列表"
          aria-label="无序列表"
          onClick={() => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)}
        >
          <ListIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(false)}
          title="有序列表"
          aria-label="有序列表"
          onClick={() => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)}
        >
          <ListOrderedIcon className="size-3.5" />
        </button>
        <button
          type="button"
          className={btnClass(false)}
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

function EditorBridge({
  markdown,
  onChange,
}: {
  markdown: string;
  onChange: (markdown: string) => void;
}) {
  const [editor] = useLexicalComposerContext();
  const [mediaOpen, setMediaOpen] = useState(false);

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

  function handleChange(state: EditorState) {
    state.read(() => {
      onChange($saveMarkdown());
    });
  }

  return (
    <>
      <InitialContentPlugin markdown={markdown} />
      <Toolbar onInsertImage={() => setMediaOpen(true)} />
      <MediaPickerDialog
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        title="插入图片"
        description="选择一张图片插入到正文当前位置。"
        onSelect={(media) => insertImage(media.url, media.original_name)}
      />
      <OnChangePlugin onChange={handleChange} />
    </>
  );
}

export function LexicalEditor({
  value,
  onChange,
  placeholder = "开始写作… 支持 Markdown 快捷输入（## 标题、- 列表、> 引用等）",
}: {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
}) {
  const initialConfig = {
    namespace: "blog-wwyy-editor",
    theme: EDITOR_THEME,
    onError(error: Error) {
      console.error(error);
    },
    nodes: [
      HeadingNode,
      QuoteNode,
      ListNode,
      ListItemNode,
      CodeNode,
      LinkNode,
      AutoLinkNode,
      TableNode,
      TableRowNode,
      TableCellNode,
      ImageNode,
      RawBlockNode,
    ],
  };

  return (
    <div className="admin-lexical">
      <div className="lexical-shell">
        <LexicalComposer initialConfig={initialConfig}>
          <EditorBridge markdown={value} onChange={onChange} />
          <div className="lexical-editor-wrap">
            <RichTextPlugin
              contentEditable={
                <ContentEditable
                  className="lexical-editor"
                  aria-label="文章正文编辑器"
                />
              }
              placeholder={<div className="lex-placeholder">{placeholder}</div>}
              ErrorBoundary={LexicalErrorBoundary}
            />
          </div>
          <HistoryPlugin />
          <ListPlugin />
          <LinkPlugin validateUrl={(url) => /^(https?:|mailto:|\/)/i.test(url)} />
          <TablePlugin />
          <MarkdownShortcutPlugin transformers={EDITOR_TRANSFORMERS} />
        </LexicalComposer>
      </div>
    </div>
  );
}

