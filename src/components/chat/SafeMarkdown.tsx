/**
 * SafeMarkdown.tsx
 *
 * Renders AI response Markdown safely in the presentation layer.
 *
 * Security guarantees:
 * - Images (![alt](url) and <img>) → stripped from output, never fetched
 * - Raw HTML (<iframe>, <script>, <object>, <embed>, <form>, <img>) → skipped via skipHtml=true + components override
 * - Links: only http:// and https:// are allowed; javascript:, data:, vbscript:, file: and
 *   unknown schemes are stripped (href set to "" so link is inert)
 * - URL validation uses the browser's built-in URL constructor (not regex alone)
 * - Streaming-safe: renders partial Markdown without crashing or causing side-effects
 */

import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import { CodeBlock } from "./CodeBlock";
import { FileCard } from "./FileCard";
import { LinkedDocCard } from "./LinkedDocCard";
import { splitLinkTags, type SplitLinkTagsOptions } from "../../lib/linkTags";
import { ChatMapTagCard } from "../../features/campus-map/components/chat/ChatMapTagCard";
import { safeHttpUrl } from "../../lib/safeUrl";
import {
  type PreviewFile,
  getFileExtension,
  isSupportedPreviewExtension,
} from "../../lib/filePreviewUtils";

const REMARK_PLUGINS = [remarkGfm];
const DISALLOWED_ELEMENTS = ["img", "iframe", "object", "embed", "script", "form"];

function safeHref(href: string | null | undefined): string {
  return safeHttpUrl(href) ?? "";
}

/** Static markdown component overrides hoisted so streaming tokens never remount subtrees. */
const BASE_MARKDOWN_COMPONENTS: Components = {
  img() {
    return null;
  },
  h1({ children }) {
    return (
      <h1 className="mb-2 mt-4 font-display text-[1.9em] font-normal text-foreground first:mt-0 leading-[1.1]">
        {children}
      </h1>
    );
  },
  h2({ children }) {
    return (
      <h2 className="mb-1.5 mt-3.5 font-display text-[1.6em] font-normal text-foreground first:mt-0 leading-[1.1]">
        {children}
      </h2>
    );
  },
  h3({ children }) {
    return (
      <h3 className="mb-1 mt-3 text-[1.12em] font-semibold text-foreground first:mt-0 leading-snug">
        {children}
      </h3>
    );
  },
  p({ children }) {
    return <p className="mb-[0.7em] last:mb-0 leading-[1.65] text-foreground [overflow-wrap:anywhere]">{children}</p>;
  },
  code({ className, children, ...rest }) {
    const isBlock = /language-/.test(className ?? "");
    if (isBlock) {
      return (
        <code
          className={`${className ?? ""} font-mono text-xs sm:text-[13px] leading-relaxed`}
          {...rest}
        >
          {children}
        </code>
      );
    }
    return (
      <code
        {...rest}
        className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground [overflow-wrap:anywhere]"
      >
        {children}
      </code>
    );
  },
  pre({ children }) {
    return <CodeBlock>{children}</CodeBlock>;
  },
  blockquote({ children }) {
    return (
      <blockquote className="my-2.5 border-l-3 border-brand-bright pl-3.5 italic text-fg-secondary bg-surface py-1 rounded-r leading-[1.6] [overflow-wrap:anywhere]">
        {children}
      </blockquote>
    );
  },
  ul({ children }) {
    return <ul className="mb-2.5 ml-4 sm:ml-5 list-disc space-y-1 pl-0.5 leading-[1.6] text-foreground">{children}</ul>;
  },
  ol({ children }) {
    return <ol className="mb-2.5 ml-4 sm:ml-5 list-decimal space-y-1 pl-0.5 leading-[1.6] text-foreground">{children}</ol>;
  },
  li({ children }) {
    return <li className="leading-[1.6] [overflow-wrap:anywhere]">{children}</li>;
  },
  strong({ children }) {
    return <strong className="font-semibold text-foreground">{children}</strong>;
  },
  em({ children }) {
    return <em className="italic">{children}</em>;
  },
  del({ children }) {
    return <del className="line-through opacity-60">{children}</del>;
  },
  hr() {
    return <hr className="my-4 border-border" />;
  },
  table({ children }) {
    return (
      <div className="my-3 w-full max-w-full overflow-x-auto rounded-xl border border-border bg-card shadow-2xs [-webkit-overflow-scrolling:touch]">
        <table className="w-full border-collapse text-xs sm:text-sm">{children}</table>
      </div>
    );
  },
  thead({ children }) {
    return <thead className="bg-muted border-b border-border">{children}</thead>;
  },
  tbody({ children }) {
    return <tbody>{children}</tbody>;
  },
  tr({ children }) {
    return <tr className="border-b border-border last:border-b-0 hover:bg-hover transition-colors">{children}</tr>;
  },
  th({ children }) {
    return (
      <th className="px-3 sm:px-3.5 py-2 sm:py-2.5 text-left font-semibold text-foreground select-none whitespace-nowrap">
        {children}
      </th>
    );
  },
  td({ children }) {
    return <td className="px-3 sm:px-3.5 py-2 text-foreground">{children}</td>;
  },
};

interface SafeMarkdownProps {
  content: string;
  className?: string;
  onPreviewFile?: (file: PreviewFile) => void;
  /** Assistant replies only: draw `<Map cs from to />` tags as map cards (limit and already-shown tags). */
  mapTags?: SplitLinkTagsOptions["maps"];
}

export function SafeMarkdown({ content, className, onPreviewFile, mapTags }: SafeMarkdownProps) {
  const markdownComponents = useMemo<Components>(
    () => ({
      ...BASE_MARKDOWN_COMPONENTS,
      a({ href, children }) {
        const safe = safeHref(href);
        if (!safe) {
          return <span className="text-brand-text">{children}</span>;
        }

        const ext = getFileExtension(safe);
        if (isSupportedPreviewExtension(ext) && onPreviewFile) {
          const fileName =
            typeof children === "string" ? children : safe.split("/").pop() || "Tài liệu";
          return (
            <span className="my-1.5 block w-full min-w-0 max-w-full sm:max-w-md not-prose">
              <FileCard
                file={{
                  name: fileName,
                  url: safe,
                  extension: ext,
                  source: "link",
                }}
                onPreview={onPreviewFile}
              />
            </span>
          );
        }

        return (
          <a
            href={safe}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-text underline underline-offset-2 hover:opacity-80 break-all"
          >
            {children}
          </a>
        );
      },
    }),
    [onPreviewFile],
  );

  // `<LinkFile id=".."/>` / `<LinkKnowledge id=".."/>` become cards; the rest stays safe markdown.
  const mapMax = mapTags?.max;
  const mapSkip = mapTags?.skip;
  const segments = useMemo(
    () =>
      splitLinkTags(
        content,
        mapMax === undefined ? undefined : { maps: { max: mapMax, skip: mapSkip } },
      ),
    [content, mapMax, mapSkip],
  );

  return (
    <div className={`min-w-0 max-w-full [overflow-wrap:anywhere] ${className ?? ""}`}>
      {segments.map((segment, i) =>
        segment.type === "link" ? (
          <LinkedDocCard key={`${i}-${segment.kind}-${segment.id}`} kind={segment.kind} id={segment.id} onPreview={onPreviewFile} />
        ) : segment.type === "map" ? (
          <ChatMapTagCard key={`${i}-map-${segment.tag.key}`} cs={segment.tag.cs} from={segment.tag.from} to={segment.tag.to} />
        ) : (
          <ReactMarkdown
            key={i}
            remarkPlugins={REMARK_PLUGINS}
            skipHtml
            disallowedElements={DISALLOWED_ELEMENTS}
            components={markdownComponents}
            urlTransform={safeHref}
          >
            {segment.text}
          </ReactMarkdown>
        ),
      )}
    </div>
  );
}
