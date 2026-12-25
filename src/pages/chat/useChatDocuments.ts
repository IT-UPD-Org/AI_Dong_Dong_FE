import { useEffect, useMemo, useRef, useState } from "react";
import { buildApiUrl } from "../../api/client";
import { documentApi } from "../../api/document.api";
import type { ChatMessage, Document } from "../../api/types";
import { type PreviewFile, getFileExtension } from "../../lib/filePreviewUtils";

/**
 * Loads the user's documents (and any document referenced by a message but not yet known)
 * and derives the attached/source files to show under each message.
 */
export function useChatDocuments(msgs: ChatMessage[]) {
  const [docsMap, setDocsMap] = useState<Record<string, Document>>({});
  const fetchedDocIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let mounted = true;
    documentApi
      .listDocuments(1, 100)
      .then(({ items: docs }) => {
        if (!mounted) return;
        setDocsMap((prev) => {
          const next = { ...prev };
          for (const d of docs) next[d.document_id] = d;
          return next;
        });
      })
      .catch(() => {});

    const unsub = documentApi.subscribe(({ doc }) => {
      setDocsMap((prev) => ({ ...prev, [doc.document_id]: doc }));
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    const unknownIds = new Set<string>();
    for (const msg of msgs) {
      for (const fid of msg.files || []) {
        if (!docsMap[fid] && !fetchedDocIdsRef.current.has(fid)) {
          unknownIds.add(fid);
        }
      }
    }
    if (unknownIds.size === 0) return;

    let cancelled = false;
    for (const fid of unknownIds) {
      fetchedDocIdsRef.current.add(fid);
      documentApi
        .getDocument(fid)
        .then((doc) => {
          if (!cancelled) {
            setDocsMap((prev) => ({ ...prev, [doc.document_id]: doc }));
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [msgs, docsMap]);

  const attachedFilesByMessageId = useMemo(() => {
    const result = new Map<string, PreviewFile[]>();
    for (const message of msgs) {
      const hasFiles = Boolean(message.files && message.files.length > 0);
      const hasSources = Boolean(message.sources && message.sources.length > 0);
      if (!hasFiles && !hasSources) continue;

      const files: PreviewFile[] = [];
      const seen = new Set<string>();

      for (const fid of message.files ?? []) {
        if (seen.has(fid)) continue;
        seen.add(fid);
        const doc = docsMap[fid];
        if (doc) {
          const url = doc.file_url || buildApiUrl(`/api/files/${doc.document_id}`);
          const ext =
            getFileExtension(doc.filename) ||
            getFileExtension(doc.file_url || "") ||
            getFileExtension(doc.title) ||
            (doc.file_type === "image" ? "png" : "");
          files.push({
            id: doc.document_id,
            name: doc.filename || doc.title,
            url,
            extension: ext,
            size: doc.size_bytes,
            source: "attachment",
          });
        } else {
          files.push({
            id: fid,
            name: `Tài liệu đính kèm`,
            url: buildApiUrl(`/api/files/${fid}`),
            extension: "",
            source: "attachment",
          });
        }
      }

      for (const src of message.sources ?? []) {
        const id = src.document_id || src.url || src.title;
        if (seen.has(id)) continue;
        seen.add(id);

        const url = src.url || (src.document_id ? buildApiUrl(`/api/files/${src.document_id}`) : "");
        if (url) {
          files.push({
            id: src.document_id,
            name: src.title || "Tài liệu nguồn",
            url,
            extension: getFileExtension(src.title || "") || getFileExtension(url),
            source: "source",
          });
        }
      }

      if (files.length > 0) result.set(message.id, files);
    }
    return result;
  }, [msgs, docsMap]);

  return attachedFilesByMessageId;
}
