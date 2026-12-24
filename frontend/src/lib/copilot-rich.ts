export const COPILOT_CURSOR_MARKER = "\u0000__COPILOT_CURSOR__\u0000";

const RICH_BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "LI",
  "BLOCKQUOTE",
  "PRE",
]);

export interface RichGhostState {
  suggestion: string;
  left: number;
  top: number;
  fontSize: string;
  fontFamily: string;
  lineHeight: string;
  maxWidth: number;
}

function serializeRichNode(
  node: Node,
  range: Range,
  state: { text: string; markerDone: boolean }
): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? "";
    if (node === range.startContainer && !state.markerDone) {
      state.text +=
        text.slice(0, range.startOffset) +
        COPILOT_CURSOR_MARKER +
        text.slice(range.startOffset);
      state.markerDone = true;
    } else {
      state.text += text;
    }
    return;
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as HTMLElement;
    const tag = el.tagName;
    if (tag === "BR") {
      state.text += "\n";
      return;
    }
    if (tag === "IMG") {
      const alt = el.getAttribute("alt") ?? "";
      const src = el.getAttribute("src") ?? "";
      if (src || alt) state.text += `![${alt}](${src})`;
      return;
    }
    const heading = /^H([1-6])$/.exec(tag);
    if (heading) {
      state.text += `${"#".repeat(Number(heading[1]))} `;
    } else if (tag === "LI") {
      state.text += "- ";
    } else if (tag === "BLOCKQUOTE") {
      state.text += "> ";
    }
    const children = Array.from(el.childNodes);
    if (node === range.startContainer && !state.markerDone) {
      children.forEach((child, index) => {
        if (index === range.startOffset && !state.markerDone) {
          state.text += COPILOT_CURSOR_MARKER;
          state.markerDone = true;
        }
        serializeRichNode(child, range, state);
      });
      if (!state.markerDone) {
        state.text += COPILOT_CURSOR_MARKER;
        state.markerDone = true;
      }
    } else {
      for (const child of children) serializeRichNode(child, range, state);
    }
    if (RICH_BLOCK_TAGS.has(tag)) {
      if (state.text.endsWith(" ")) state.text = state.text.replace(/ +$/, "");
      if (!state.text.endsWith("\n")) state.text += "\n";
    }
    return;
  }
  if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
    for (const child of Array.from(node.childNodes)) {
      serializeRichNode(child, range, state);
    }
  }
}

export function extractRichTextContext(
  root: HTMLElement,
  range: Range
): { prefix: string; suffix: string } {
  const state = { text: "", markerDone: false };
  serializeRichNode(root, range, state);
  const index = state.text.indexOf(COPILOT_CURSOR_MARKER);
  if (index === -1) return { prefix: state.text, suffix: "" };
  return {
    prefix: state.text.slice(0, index),
    suffix: state.text.slice(index + COPILOT_CURSOR_MARKER.length),
  };
}

export function getCaretOverlay(
  root: HTMLElement,
  range: Range
): Omit<RichGhostState, "suggestion"> {
  let rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    const rects = range.getClientRects();
    if (rects.length > 0) rect = rects[0];
  }
  const host = (
    range.startContainer.nodeType === Node.ELEMENT_NODE
      ? range.startContainer
      : range.startContainer.parentElement
  ) as HTMLElement | null;
  if (rect.width === 0 && rect.height === 0) {
    const block = host?.closest("p,h1,h2,h3,h4,h5,h6,li,blockquote");
    rect = (block ?? root).getBoundingClientRect();
  }
  const style = window.getComputedStyle(host ?? root);
  const fontSize = style.fontSize || "15px";
  const computedLineHeight = style.lineHeight;
  const lineHeight =
    computedLineHeight === "normal"
      ? `${Math.round((parseFloat(fontSize) || 15) * 1.6)}px`
      : computedLineHeight;
  const left = Math.max(0, Math.min(rect.left, window.innerWidth - 40));
  const top = Math.max(0, Math.min(rect.top, window.innerHeight - 30));
  return {
    left,
    top,
    fontSize,
    fontFamily: style.fontFamily,
    lineHeight,
    maxWidth: Math.max(180, Math.min(640, window.innerWidth - left - 24)),
  };
}
