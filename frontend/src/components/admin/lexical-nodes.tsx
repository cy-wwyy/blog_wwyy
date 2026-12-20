"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalNodeSelection } from "@lexical/react/useLexicalNodeSelection";
import { HashIcon, Table2Icon, Trash2Icon, XIcon } from "lucide-react";
import {
  $applyNodeReplacement,
  $getDocument,
  $getNodeByKey,
  DecoratorNode,
  enumValue,
  nodeSchema,
  stringValue,
  withField,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";
import { type JSX, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type SerializedImageNode = Spread<
  { url: string; alt: string },
  SerializedLexicalNode
>;

const imageNodeSchema = nodeSchema<ImageNode>()({
  url: withField(stringValue(), { field: "__url" }),
  alt: withField(stringValue(), { field: "__alt" }),
});

export class ImageNode extends DecoratorNode<JSX.Element> {
  __url = "";
  __alt = "";

  constructor(url = "", alt = "", key?: NodeKey) {
    super(key);
    this.__url = url;
    this.__alt = alt;
  }

  $config() {
    return this.config("admin-image", {
      extends: DecoratorNode,
      json: imageNodeSchema,
    });
  }

  createDOM(): HTMLElement {
    const span = $getDocument().createElement("span");
    span.className = "lex-image-wrap";
    return span;
  }

  updateDOM(): false {
    return false;
  }

  decorate(): JSX.Element {
    return (
      <ImageDecorator
        nodeKey={this.__key}
        url={this.getUrl()}
        alt={this.getAlt()}
      />
    );
  }

  isInline(): boolean {
    return true;
  }

  getTextContent(): string {
    return `![${this.getAlt()}](${this.getUrl()})`;
  }

  getUrl(): string {
    return this.getLatest().__url;
  }

  getAlt(): string {
    return this.getLatest().__alt;
  }

  setUrl(url: string): this {
    const self = this.getWritable();
    self.__url = url;
    return self;
  }

  setAlt(alt: string): this {
    const self = this.getWritable();
    self.__alt = alt;
    return self;
  }
}

export function $createImageNode(url: string, alt: string): ImageNode {
  return $applyNodeReplacement(new ImageNode(url, alt));
}

export function $isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
  return node instanceof ImageNode;
}

function ImageDecorator({
  nodeKey,
  url,
  alt,
}: {
  nodeKey: NodeKey;
  url: string;
  alt: string;
}) {
  const [editor] = useLexicalComposerContext();
  const [isSelected, setSelected, clearSelected] =
    useLexicalNodeSelection(nodeKey);

  function remove() {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if ($isImageNode(node)) {
        node.remove();
      }
    });
  }

  return (
    <span className="lex-image-decorator">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={cn("lex-image", isSelected && "lex-image--selected")}
        src={url}
        alt={alt}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          clearSelected();
          setSelected(!isSelected);
        }}
      />
      <button
        type="button"
        className="lex-image-remove"
        aria-label="移除图片"
        title="移除图片"
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.stopPropagation();
          remove();
        }}
      >
        <XIcon className="size-3" />
      </button>
    </span>
  );
}

export type RawBlockKind = "table" | "footnote";

export type SerializedRawBlockNode = Spread<
  { markdown: string; kind: RawBlockKind },
  SerializedLexicalNode
>;

const rawBlockNodeSchema = nodeSchema<RawBlockNode>()({
  markdown: withField(stringValue(), { field: "__markdown" }),
  kind: withField(enumValue<RawBlockKind>(["table", "footnote"]), {
    field: "__kind",
  }),
});

/**
 * Block decorator that owns a piece of Markdown the rich-text editor cannot
 * represent natively (GFM tables, footnote definitions). The Markdown source
 * stays untouched on round-trip and can be edited in place.
 */
export class RawBlockNode extends DecoratorNode<JSX.Element> {
  __markdown = "";
  __kind: RawBlockKind = "table";

  constructor(markdown = "", kind: RawBlockKind = "table", key?: NodeKey) {
    super(key);
    this.__markdown = markdown;
    this.__kind = kind;
  }

  $config() {
    return this.config("admin-raw-block", {
      extends: DecoratorNode,
      json: rawBlockNodeSchema,
    });
  }

  createDOM(): HTMLElement {
    return $getDocument().createElement("div");
  }

  updateDOM(): false {
    return false;
  }

  decorate(): JSX.Element {
    return (
      <RawBlockDecorator
        nodeKey={this.__key}
        markdown={this.getMarkdown()}
        kind={this.getKind()}
      />
    );
  }

  isInline(): false {
    return false;
  }

  getTextContent(): string {
    return this.getMarkdown();
  }

  getMarkdown(): string {
    return this.getLatest().__markdown;
  }

  getKind(): RawBlockKind {
    return this.getLatest().__kind;
  }

  setMarkdown(markdown: string): this {
    const self = this.getWritable();
    self.__markdown = markdown;
    return self;
  }

  setKind(kind: RawBlockKind): this {
    const self = this.getWritable();
    self.__kind = kind;
    return self;
  }
}

function RawBlockDecorator({
  nodeKey,
  markdown,
  kind,
}: {
  nodeKey: NodeKey;
  markdown: string;
  kind: RawBlockKind;
}) {
  const [editor] = useLexicalComposerContext();
  const [isSelected, setSelected, clearSelected] =
    useLexicalNodeSelection(nodeKey);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Keep keyboard and clipboard events inside the textarea from reaching the
  // editor root, where Lexical would treat Enter/Backspace/paste as document
  // edits (e.g. Enter would insert a paragraph instead of a newline).
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const stopPropagation = (event: Event) => event.stopPropagation();
    const events = ["keydown", "paste", "copy", "cut"];
    for (const name of events) {
      input.addEventListener(name, stopPropagation);
    }
    return () => {
      for (const name of events) {
        input.removeEventListener(name, stopPropagation);
      }
    };
  }, []);

  function updateMarkdown(next: string) {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if ($isRawBlockNode(node)) {
        node.setMarkdown(next);
      }
    });
  }

  function removeNode() {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if ($isRawBlockNode(node)) {
        node.remove();
      }
    });
  }

  const isTable = kind === "table";
  const label = isTable ? "Markdown 表格" : "脚注定义";

  return (
    <div
      className={cn("lex-raw-block-card", isSelected && "is-selected")}
      onMouseDown={(event) => {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          target.closest("textarea, button")
        ) {
          return;
        }
        clearSelected();
        setSelected(true);
      }}
    >
      <div className="lex-raw-block__head">
        <span className="lex-raw-block__title">
          {isTable ? (
            <Table2Icon className="size-3.5" />
          ) : (
            <HashIcon className="size-3.5" />
          )}
          {label}
        </span>
        <span className="lex-raw-block__hint">
          直接编辑原始 Markdown，预览实时更新
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="lex-raw-block__remove"
          aria-label={`删除${label}`}
          title={`删除${label}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation();
            removeNode();
          }}
        >
          <Trash2Icon data-icon="inline-start" />
          删除
        </Button>
      </div>
      <Textarea
        ref={inputRef}
        className="lex-raw-block__input"
        value={markdown}
        spellCheck={false}
        aria-label={`${label} Markdown 源码`}
        onChange={(event) => updateMarkdown(event.target.value)}
      />
    </div>
  );
}

export function $createRawBlockNode(
  markdown: string,
  kind: RawBlockKind = "table"
): RawBlockNode {
  return $applyNodeReplacement(new RawBlockNode(markdown, kind));
}

export function $isRawBlockNode(
  node: LexicalNode | null | undefined
): node is RawBlockNode {
  return node instanceof RawBlockNode;
}
