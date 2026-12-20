"use client";

import {
  $applyNodeReplacement,
  DecoratorNode,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";
import type { JSX } from "react";

export type SerializedImageNode = Spread<
  { url: string; alt: string },
  SerializedLexicalNode
>;

export class ImageNode extends DecoratorNode<JSX.Element> {
  __url: string;
  __alt: string;

  static getType(): string {
    return "admin-image";
  }

  static clone(node: ImageNode): ImageNode {
    return new ImageNode(node.__url, node.__alt, node.__key);
  }

  static importJSON(serialized: SerializedImageNode): ImageNode {
    return new ImageNode(serialized.url, serialized.alt);
  }

  constructor(url: string, alt: string, key?: NodeKey) {
    super(key);
    this.__url = url;
    this.__alt = alt;
  }

  exportJSON(): SerializedImageNode {
    return {
      ...super.exportJSON(),
      type: "admin-image",
      version: 1,
      url: this.__url,
      alt: this.__alt,
    };
  }

  createDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = "lex-image-wrap";
    return span;
  }

  updateDOM(): false {
    return false;
  }

  decorate(): JSX.Element {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="lex-image" src={this.__url} alt={this.__alt} />
    );
  }

  isInline(): boolean {
    return true;
  }

  getTextContent(): string {
    return `![${this.__alt}](${this.__url})`;
  }
}

export function $createImageNode(url: string, alt: string): ImageNode {
  return new ImageNode(url, alt);
}

export function $isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
  return node instanceof ImageNode;
}

export type SerializedRawBlockNode = Spread<
  { markdown: string },
  SerializedLexicalNode
>;

export class RawBlockNode extends DecoratorNode<JSX.Element> {
  __markdown: string;

  static getType(): string {
    return "admin-raw-block";
  }

  static clone(node: RawBlockNode): RawBlockNode {
    return new RawBlockNode(node.__markdown, node.__key);
  }

  static importJSON(serialized: SerializedRawBlockNode): RawBlockNode {
    return new RawBlockNode(serialized.markdown);
  }

  constructor(markdown: string, key?: NodeKey) {
    super(key);
    this.__markdown = markdown;
  }

  exportJSON(): SerializedRawBlockNode {
    return {
      ...super.exportJSON(),
      type: "admin-raw-block",
      version: 1,
      markdown: this.__markdown,
    };
  }

  createDOM(): HTMLElement {
    return document.createElement("div");
  }

  updateDOM(): false {
    return false;
  }

  decorate(): JSX.Element {
    return (
      <pre className="lex-raw-block" title="表格以原始 Markdown 保存">
        <span className="lex-raw-block__label">MARDOWN 表格 · 保持原样</span>
        {this.__markdown}
      </pre>
    );
  }

  isInline(): boolean {
    return false;
  }

  getTextContent(): string {
    return this.__markdown;
  }
}

export function $createRawBlockNode(markdown: string): RawBlockNode {
  return $applyNodeReplacement(new RawBlockNode(markdown));
}

export function $isRawBlockNode(
  node: LexicalNode | null | undefined
): node is RawBlockNode {
  return node instanceof RawBlockNode;
}
