import { Fragment } from "react";

/** Highlights case-insensitive occurrences of `query` inside `text`. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;
  const lowerText = text.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  if (!lowerText.includes(lowerNeedle)) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let index = lowerText.indexOf(lowerNeedle);
  while (index !== -1) {
    if (index > cursor) {
      parts.push(
        <Fragment key={`text-${cursor}`}>{text.slice(cursor, index)}</Fragment>
      );
    }
    parts.push(
      <mark key={`mark-${index}`} className="search-highlight">
        {text.slice(index, index + needle.length)}
      </mark>
    );
    cursor = index + needle.length;
    index = lowerText.indexOf(lowerNeedle, cursor);
  }
  if (cursor < text.length) {
    parts.push(<Fragment key={`text-${cursor}`}>{text.slice(cursor)}</Fragment>);
  }
  return <>{parts}</>;
}
