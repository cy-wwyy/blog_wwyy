"use client";

import { ChevronDownIcon, ChevronUpIcon, SearchIcon, XIcon } from "lucide-react";
import {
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
  Separator,
  StrikeThroughSupSubToggles,
  UndoRedo,
  iconComponentFor$,
  insertImage$,
  useCellValue,
  useEditorSearch,
  usePublisher,
} from "@mdxeditor/editor";
import { useEffect, useRef, useState } from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";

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
            altText: media.alt_text || media.original_name,
            title: media.caption || undefined,
          });
        }}
      />
    </>
  );
}

export function EditorToolbar() {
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
