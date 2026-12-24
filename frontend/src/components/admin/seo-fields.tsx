"use client";

import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export interface SeoFieldValues {
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  noindex: boolean;
}

export function SeoFields({
  idPrefix,
  values,
  onChange,
  layout = "stacked",
  titlePlaceholder = "留空使用文章标题",
  descriptionPlaceholder = "用于搜索引擎与社交分享的描述，留空使用摘要",
  canonicalPlaceholder = "如 https://example.com/post/... 或 /post/...",
}: {
  idPrefix: string;
  values: SeoFieldValues;
  onChange: (patch: Partial<SeoFieldValues>) => void;
  layout?: "stacked" | "two-column";
  titlePlaceholder?: string;
  descriptionPlaceholder?: string;
  canonicalPlaceholder?: string;
}) {
  const titleField = (
    <Field>
      <FieldLabel htmlFor={`${idPrefix}-seo-title`}>SEO 标题</FieldLabel>
      <Input
        id={`${idPrefix}-seo-title`}
        value={values.seoTitle}
        onChange={(event) => onChange({ seoTitle: event.target.value })}
        maxLength={200}
        placeholder={titlePlaceholder}
      />
    </Field>
  );
  const canonicalField = (
    <Field>
      <FieldLabel htmlFor={`${idPrefix}-canonical`}>规范链接（canonical）</FieldLabel>
      <Input
        id={`${idPrefix}-canonical`}
        value={values.canonicalUrl}
        onChange={(event) => onChange({ canonicalUrl: event.target.value })}
        maxLength={500}
        placeholder={canonicalPlaceholder}
      />
    </Field>
  );
  const descriptionField = (
    <Field>
      <FieldLabel htmlFor={`${idPrefix}-seo-description`}>SEO 描述</FieldLabel>
      <Textarea
        id={`${idPrefix}-seo-description`}
        value={values.seoDescription}
        onChange={(event) => onChange({ seoDescription: event.target.value })}
        rows={layout === "two-column" ? 2 : 3}
        placeholder={descriptionPlaceholder}
      />
    </Field>
  );

  return (
    <FieldGroup>
      {layout === "two-column" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {titleField}
          {canonicalField}
        </div>
      ) : (
        <>
          {titleField}
          {descriptionField}
          {canonicalField}
        </>
      )}
      {layout === "two-column" ? descriptionField : null}
      <Field orientation="horizontal" className="items-center">
        <Switch
          id={`${idPrefix}-noindex`}
          checked={values.noindex}
          onCheckedChange={(checked) => onChange({ noindex: Boolean(checked) })}
        />
        <FieldLabel htmlFor={`${idPrefix}-noindex`}>
          禁止搜索引擎索引（noindex）
        </FieldLabel>
      </Field>
    </FieldGroup>
  );
}
