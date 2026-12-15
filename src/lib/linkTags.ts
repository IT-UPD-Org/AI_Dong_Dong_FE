/**
 * Parsing of the `<LinkFile id="..."/>` and `<LinkKnowledge id="..."/>` tags the
 * assistant may put in a reply. The tags are never rendered as HTML: they are cut
 * out of the markdown and replaced by cards, and only plain digit IDs are accepted.
 */

export type LinkKind = "file" | "knowledge";

/** `<Map cs="1|2|3" from="..." to="..." />` — both `from` and `to` are required. */
export interface MapTag {
  cs: "1" | "2" | "3";
  from: string;
  to: string;
  /** Stable key used to drop identical tags in one reply. */
  key: string;
}

export type LinkSegment =
  | { type: "markdown"; text: string }
  | { type: "link"; kind: LinkKind; id: string }
  | { type: "map"; tag: MapTag };

export interface SplitLinkTagsOptions {
  /**
   * Turn `<Map ... />` tags into `map` segments. Leave undefined to ignore Map tags
   * (they stay in the text and are dropped by the markdown renderer as raw HTML).
   * `max` is how many map cards are allowed here, `skip` holds keys already shown earlier in the reply.
   */
  maps?: { max: number; skip?: ReadonlySet<string> };
}

export const MAX_MAP_TAGS_PER_REPLY = 3;

// Exactly `<LinkFile id="123"/>`, tolerating spaces, single/double quotes and `></LinkFile>`.
const TAG = /<Link(File|Knowledge)\s+id\s*=\s*(["'])(\d{1,20})\2\s*(?:\/>|>\s*<\/Link\1\s*>)/g;
// `<Map a="x" b='y' />` or `<Map a="x"></Map>`: only quoted attributes without `<`, `>` or line breaks.
const MAP_TAG =
  /<Map((?:\s+[A-Za-z_]+\s*=\s*(?:"[^"<>\r\n]*"|'[^'<>\r\n]*'))+)\s*(?:\/>|>\s*<\/Map\s*>)/g;
const MAP_ATTR = /([A-Za-z_]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const MAP_VALUE = /^[\p{L}\p{N}][\p{L}\p{N} _.\-]{0,39}$/u;
const NAMES = ["<LinkFile", "<LinkKnowledge", "<Map"];
const OPEN_IN_PROGRESS = /^<(?:Link(?:File|Knowledge)|Map)(?:\s[^<>]*)?$/;
const OPEN_DONE = /^<Link(File|Knowledge)\s+id\s*=\s*(["'])\d{1,20}\2\s*>\s*([\s\S]*)$/;
// `<Map ...>` (not self-closing) waiting for `</Map>`.
const MAP_OPEN_DONE = /^<Map(?:\s[^<>]*[^<>/\s])?\s*>\s*([\s\S]*)$/;

/** Read a Map tag's attributes. Returns null for anything that is not exactly cs/from/to with valid values. */
function parseMapAttributes(attrs: string): MapTag | null {
  const found = new Map<string, string>();
  for (const m of attrs.matchAll(MAP_ATTR)) {
    const name = m[1].toLowerCase();
    if (found.has(name)) return null; // duplicated attribute
    found.set(name, (m[2] ?? m[3] ?? "").trim());
  }
  if (found.size !== 3) return null; // exactly cs, from, to
  const cs = found.get("cs");
  const from = found.get("from");
  const to = found.get("to");
  if (cs !== "1" && cs !== "2" && cs !== "3") return null;
  if (!from || !to || !MAP_VALUE.test(from) || !MAP_VALUE.test(to)) return null;
  return { cs, from, to, key: `${cs}|${from.toUpperCase()}|${to.toUpperCase()}` };
}

type Range = [number, number];

/** Code fences and inline code: tags written there are examples, not links. */
function codeRanges(text: string): Range[] {
  const ranges: Range[] = [];
  let pos = 0;
  let open: { ch: string; len: number; start: number } | null = null;
  for (const line of text.split("\n")) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (!open) {
      if (m) open = { ch: m[1][0], len: m[1].length, start: pos };
    } else if (m && m[1][0] === open.ch && m[1].length >= open.len && line.trim() === m[1]) {
      ranges.push([open.start, pos + line.length]);
      open = null;
    }
    pos += line.length + 1;
  }
  if (open) ranges.push([open.start, text.length]);

  for (const m of text.matchAll(/`[^`\n]*`/g)) {
    const start = m.index ?? 0;
    ranges.push([start, start + m[0].length]);
  }
  return ranges;
}

const inside = (ranges: Range[], index: number) => ranges.some(([a, b]) => index >= a && index < b);

function isPartialTag(tail: string): boolean {
  if (NAMES.some((name) => name.startsWith(tail))) return true; // "<", "<Li", "<LinkFi"...
  if (OPEN_IN_PROGRESS.test(tail)) return true; // `<LinkFile id="12`, `<LinkFile id="12"/`
  const done = tail.match(OPEN_DONE); // `<LinkFile id="12"></LinkFi`
  if (done) return `</Link${done[1]}>`.startsWith(done[3]);
  const mapDone = tail.match(MAP_OPEN_DONE); // `<Map cs="2" from="a" to="b"></Ma`
  // Only a strict prefix of `</Map>` is unfinished; the full closing tag means the tag is complete.
  if (mapDone) return mapDone[1].length < "</Map>".length && "</Map>".startsWith(mapDone[1]);
  return false;
}

/** While a reply streams, drop a trailing tag that is not finished yet. */
function hidePartialTagWithRanges(content: string, ranges: Range[]): string {
  for (const needle of ["<Link", "<Map", "<"]) {
    const index = content.lastIndexOf(needle);
    if (index === -1 || inside(ranges, index)) continue;
    if (isPartialTag(content.slice(index))) return content.slice(0, index);
  }
  return content;
}

export function hidePartialTag(content: string): string {
  if (!content.includes("<")) return content;
  return hidePartialTagWithRanges(content, codeRanges(content));
}

/** Split reply markdown into markdown pieces and link tags, in order. */
export function splitLinkTags(content: string, options?: SplitLinkTagsOptions): LinkSegment[] {
  if (!content.includes("<")) return content ? [{ type: "markdown", text: content }] : [];

  const ranges = codeRanges(content);
  const text = hidePartialTagWithRanges(content, ranges);
  const mapsOn = Boolean(options?.maps);
  if (!text.includes("<Link") && !(mapsOn && text.includes("<Map"))) {
    return text ? [{ type: "markdown", text }] : [];
  }

  // Collect link tags and (when enabled) Map tags by position.
  type Hit = { start: number; end: number; segment: LinkSegment };
  const hits: Hit[] = [];
  for (const m of text.matchAll(TAG)) {
    const start = m.index ?? 0;
    if (inside(ranges, start)) continue;
    hits.push({
      start,
      end: start + m[0].length,
      segment: { type: "link", kind: m[1] === "File" ? "file" : "knowledge", id: m[3] },
    });
  }
  if (options?.maps) {
    const seen = new Set(options.maps.skip ?? []);
    let remaining = Math.max(0, options.maps.max);
    for (const m of text.matchAll(MAP_TAG)) {
      const start = m.index ?? 0;
      if (inside(ranges, start)) continue;
      const tag = parseMapAttributes(m[1]);
      // A malformed, repeated or over-limit tag is still cut out of the text, just without a card.
      if (tag && remaining > 0 && !seen.has(tag.key)) {
        seen.add(tag.key);
        remaining -= 1;
        hits.push({ start, end: start + m[0].length, segment: { type: "map", tag } });
      } else {
        hits.push({ start, end: start + m[0].length, segment: { type: "markdown", text: "" } });
      }
    }
  }
  hits.sort((a, b) => a.start - b.start);

  const segments: LinkSegment[] = [];
  let last = 0;
  for (const hit of hits) {
    if (hit.start < last) continue;
    if (hit.start > last) segments.push({ type: "markdown", text: text.slice(last, hit.start) });
    if (hit.segment.type !== "markdown") segments.push(hit.segment);
    last = hit.end;
  }
  if (last < text.length) segments.push({ type: "markdown", text: text.slice(last) });
  // Drop pieces left empty by the cut, including a bare list marker ("- ", "2. ") whose item was the tag.
  return segments.filter((s) => s.type !== "markdown" || !/^\s*(?:[-*+]|\d+[.)])?\s*$/.test(s.text));
}