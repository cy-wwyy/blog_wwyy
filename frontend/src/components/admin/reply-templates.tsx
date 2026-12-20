"use client";

import { PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

const STORAGE_KEY = "blog-wwyy:reply-templates";
const DEFAULT_TEMPLATES = [
  "感谢来访，常来看看～",
  "谢谢你的留言！",
  "欢迎交流，保持联系。",
];

function loadCustomTemplates(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

function storeCustomTemplates(items: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function ReplyTemplates({
  currentText,
  onPick,
}: {
  currentText: string;
  onPick: (text: string) => void;
}) {
  const [custom, setCustom] = useState<string[]>([]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setCustom(loadCustomTemplates()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const templates = [
    ...DEFAULT_TEMPLATES,
    ...custom.filter((item) => !DEFAULT_TEMPLATES.includes(item)),
  ];
  const trimmed = currentText.trim();
  const canSave = trimmed.length > 0 && !templates.includes(trimmed);

  function saveCurrent() {
    if (!canSave) return;
    const next = [...custom, trimmed].slice(-10);
    setCustom(next);
    storeCustomTemplates(next);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground">常用回复：</span>
        {templates.map((template) => (
          <Button
            key={template}
            type="button"
            variant="outline"
            size="sm"
            className="h-6 max-w-56 truncate px-2 text-[11px] font-normal"
            title={template}
            onClick={() => onPick(template)}
          >
            {template}
          </Button>
        ))}
        {canSave ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px] font-normal"
            onClick={saveCurrent}
          >
            <PlusIcon data-icon="inline-start" />
            存为模板
          </Button>
        ) : null}
      </div>
    </div>
  );
}
