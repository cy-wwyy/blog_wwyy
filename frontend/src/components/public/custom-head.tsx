"use client";

import { useEffect } from "react";

/**
 * Injects admin-configured HTML into document.head on the public site.
 * React strips <script> tags from dangerouslySetInnerHTML, so each element is
 * recreated imperatively; scripts are rebuilt so they actually execute.
 */
export function CustomHead({ html }: { html?: string | null }) {
  useEffect(() => {
    const content = html?.trim();
    if (!content) return;
    const template = document.createElement("template");
    template.innerHTML = content;
    const added: Node[] = [];
    template.content.childNodes.forEach((node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const element = node as Element;
      if (element.tagName === "SCRIPT") {
        const script = document.createElement("script");
        Array.from(element.attributes).forEach((attr) => {
          script.setAttribute(attr.name, attr.value);
        });
        script.textContent = element.textContent ?? "";
        document.head.appendChild(script);
        added.push(script);
      } else {
        const clone = element.cloneNode(true);
        document.head.appendChild(clone);
        added.push(clone);
      }
    });
    return () => {
      added.forEach((node) => node.parentNode?.removeChild(node));
    };
  }, [html]);

  return null;
}
