"use client";

/* eslint-disable @next/next/no-img-element */

import { ImagePlusIcon } from "lucide-react";
import { useState } from "react";

import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import type { MediaItem } from "@/hooks/use-media";

export function CoverImagePicker({
  label = "封面图",
  value,
  onChange,
  previewClassName = "h-20 w-28 rounded-lg object-cover",
  description,
  pickerTitle = "选择封面",
  emptyLabel = "选择封面",
  resolveUrl = (media) => media.url,
}: {
  label?: string;
  value: { id: string | null; url: string | null };
  onChange: (next: { id: string | null; url: string | null }) => void;
  previewClassName?: string;
  description?: string;
  pickerTitle?: string;
  emptyLabel?: string;
  resolveUrl?: (media: MediaItem) => string;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <>
      <Field>
        <FieldLabel>{label}</FieldLabel>
        {value.url ? (
          <div className="flex items-center gap-3">
            <img src={value.url} alt="封面" className={previewClassName} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPickerOpen(true)}
            >
              <ImagePlusIcon data-icon="inline-start" />
              更换
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange({ id: null, url: null })}
            >
              移除
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => setPickerOpen(true)}
          >
            <ImagePlusIcon data-icon="inline-start" />
            {emptyLabel}
          </Button>
        )}
        {description ? <FieldDescription>{description}</FieldDescription> : null}
      </Field>

      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title={pickerTitle}
        selectedId={value.id}
        onSelect={(media) =>
          onChange({ id: media.id, url: resolveUrl(media) })
        }
      />
    </>
  );
}
