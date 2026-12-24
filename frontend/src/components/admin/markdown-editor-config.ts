import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Prec } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { Translation } from "@mdxeditor/editor";

export const CODE_BLOCK_LANGUAGES: Record<string, string> = {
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
  mermaid: "Mermaid",
  diff: "Diff",
};

export const CODE_BLOCK_EXTENSIONS = [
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

export const MARKDOWN_OPTIONS = {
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

export function translate(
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

export type EditorTranslation = Translation;
