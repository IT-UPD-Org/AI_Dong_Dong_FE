import { authHeaders, buildApiUrl, handleUnauthorized, isTrustedApiUrl } from '../api/client';

export interface PreviewFile {
  id?: string;
  name: string;
  url: string;
  extension: string;
  size?: number;
  source?: 'attachment' | 'source' | 'link' | 'generated';
}

export type FileCategory = 'pdf' | 'word' | 'excel' | 'csv' | 'image' | 'archive' | 'code' | 'media' | 'other';

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'avif', 'ico']);
const TEXT_CODE_EXTS = new Set([
  'txt', 'md', 'markdown', 'log', 'json', 'xml', 'yaml', 'yml',
  'html', 'htm', 'css', 'scss', 'js', 'jsx', 'ts', 'tsx',
  'py', 'java', 'c', 'cpp', 'h', 'cs', 'go', 'rs', 'php', 'rb',
  'sh', 'bash', 'sql', 'ini', 'toml', 'cfg',
]);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov']);

export function normalizeExtension(ext?: string | null): string {
  if (!ext) return '';
  const cleaned = ext.trim().toLowerCase().replace(/^\.+/, '');
  return /^[a-z0-9]{1,10}$/.test(cleaned) ? cleaned : '';
}

export function getFileExtension(filenameOrUrl: string): string {
  if (!filenameOrUrl) return '';
  try {
    const withoutFragmentOrQuery = filenameOrUrl.split('#')[0].split('?')[0].trim();
    if (!withoutFragmentOrQuery) return '';
    // Only inspect the last path segment so domain dots (e.g. https://api.example.com/files/123)
    // are never mistaken for a file extension.
    const lastSegment = withoutFragmentOrQuery.split(/[/\\]/).pop() || '';
    let decoded = lastSegment;
    try {
      decoded = decodeURIComponent(lastSegment);
    } catch {
      // keep raw segment if percent-encoding is malformed
    }
    const trimmed = decoded.trim();
    const dotIndex = trimmed.lastIndexOf('.');
    if (dotIndex > 0 && dotIndex < trimmed.length - 1) {
      return normalizeExtension(trimmed.slice(dotIndex + 1));
    }
  } catch {
    // fallback
  }
  return '';
}

export function resolvePreviewExtension(file: Pick<PreviewFile, 'extension' | 'name' | 'url'>): string {
  return (
    normalizeExtension(file.extension) ||
    getFileExtension(file.name) ||
    getFileExtension(file.url)
  );
}

export function extensionFromMimeType(contentType?: string | null): string {
  if (!contentType) return '';
  const mime = contentType.split(';')[0].trim().toLowerCase();
  switch (mime) {
    case 'application/pdf':
      return 'pdf';
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return 'docx';
    case 'application/msword':
      return 'doc';
    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      return 'xlsx';
    case 'application/vnd.ms-excel':
      return 'xls';
    case 'text/csv':
    case 'application/csv':
      return 'csv';
    case 'text/tab-separated-values':
      return 'tsv';
    case 'text/markdown':
    case 'text/x-markdown':
      return 'md';
    case 'text/plain':
      return 'txt';
    case 'application/json':
    case 'text/json':
      return 'json';
    case 'text/html':
      return 'html';
    case 'text/css':
      return 'css';
    case 'text/javascript':
    case 'application/javascript':
      return 'js';
    case 'application/xml':
    case 'text/xml':
      return 'xml';
    case 'image/png':
      return 'png';
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'image/svg+xml':
      return 'svg';
    case 'image/bmp':
      return 'bmp';
    case 'image/avif':
      return 'avif';
    case 'image/x-icon':
    case 'image/vnd.microsoft.icon':
      return 'ico';
    case 'audio/mpeg':
      return 'mp3';
    case 'audio/wav':
    case 'audio/x-wav':
      return 'wav';
    case 'audio/ogg':
      return 'ogg';
    case 'audio/mp4':
      return 'm4a';
    case 'video/mp4':
      return 'mp4';
    case 'video/webm':
      return 'webm';
    case 'video/quicktime':
      return 'mov';
    default:
      if (mime.startsWith('text/')) return 'txt';
      if (mime.startsWith('image/')) return normalizeExtension(mime.slice(6)) || 'png';
      return '';
  }
}

export function extensionFromContentDisposition(header?: string | null): { ext: string; filename?: string } {
  if (!header) return { ext: '' };
  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      const filename = decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
      return { ext: getFileExtension(filename), filename };
    } catch {
      // fall through
    }
  }
  const plainMatch = header.match(/filename\s*=\s*"?([^";\r\n]+)"?/i);
  if (plainMatch?.[1]) {
    const filename = plainMatch[1].trim();
    return { ext: getFileExtension(filename), filename };
  }
  return { ext: '' };
}

export function detectExtensionFromBytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4) return '';

  // %PDF-
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'pdf';
  }
  // PNG
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'png';
  }
  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  // GIF8
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'gif';
  }
  // RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'webp';
  }
  // BMP
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'bmp';
  }
  // ZIP-based Office Open XML (PK\x03\x04)
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    const sampleLen = Math.min(bytes.length, 65536);
    const ascii = new TextDecoder('latin1').decode(bytes.subarray(0, sampleLen));
    if (ascii.includes('word/')) return 'docx';
    if (ascii.includes('xl/')) return 'xlsx';
    if (ascii.includes('ppt/')) return 'pptx';
    return 'zip';
  }
  // Legacy OLE2 Compound Document (.doc / .xls)
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    return 'doc';
  }

  // Heuristic: check if the first 2KB is valid printable UTF-8 text (no NUL bytes)
  const checkLen = Math.min(bytes.length, 2048);
  let controlChars = 0;
  for (let i = 0; i < checkLen; i++) {
    const b = bytes[i];
    if (b === 0) return '';
    if (b < 0x09 || (b > 0x0d && b < 0x20)) controlChars++;
  }
  if (controlChars / checkLen < 0.05) {
    return 'txt';
  }

  return '';
}

export function isImageExtension(ext: string): boolean {
  return IMAGE_EXTS.has(normalizeExtension(ext));
}

export function isTextOrCodeExtension(ext: string): boolean {
  return TEXT_CODE_EXTS.has(normalizeExtension(ext));
}

export function isAudioExtension(ext: string): boolean {
  return AUDIO_EXTS.has(normalizeExtension(ext));
}

export function isVideoExtension(ext: string): boolean {
  return VIDEO_EXTS.has(normalizeExtension(ext));
}

export function isSupportedPreviewExtension(ext: string): boolean {
  const cleanExt = normalizeExtension(ext);
  return (
    ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'csv', 'tsv'].includes(cleanExt) ||
    IMAGE_EXTS.has(cleanExt) ||
    TEXT_CODE_EXTS.has(cleanExt) ||
    AUDIO_EXTS.has(cleanExt) ||
    VIDEO_EXTS.has(cleanExt)
  );
}

export function canPreviewDirectly(ext: string): boolean {
  const cleanExt = normalizeExtension(ext);
  // .doc is an older binary Word format that cannot be parsed by mammoth in-browser
  if (cleanExt === 'doc') return false;
  return isSupportedPreviewExtension(cleanExt);
}

export function getFileCategory(ext: string): FileCategory {
  const clean = normalizeExtension(ext);
  if (clean === 'pdf') return 'pdf';
  if (clean === 'doc' || clean === 'docx') return 'word';
  if (clean === 'xls' || clean === 'xlsx') return 'excel';
  if (clean === 'csv' || clean === 'tsv') return 'csv';
  if (IMAGE_EXTS.has(clean)) return 'image';
  if (AUDIO_EXTS.has(clean) || VIDEO_EXTS.has(clean)) return 'media';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(clean)) return 'archive';
  if (TEXT_CODE_EXTS.has(clean)) return 'code';
  return 'other';
}

export function formatBytes(bytes?: number, decimals = 1): string {
  if (!bytes || bytes <= 0) return '';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

interface ResolvedFetchResult {
  response: Response;
  resolvedUrl: string;
  metadataFilename?: string;
  metadataContentType?: string;
}

async function fetchWithAuth(url: string): Promise<Response> {
  const { response } = await fetchWithAuthResolved(url);
  return response;
}

async function fetchWithAuthResolved(url: string, depth = 0): Promise<ResolvedFetchResult> {
  const targetUrl = buildApiUrl(url);
  const trusted = isTrustedApiUrl(targetUrl);
  const headers = trusted ? authHeaders() : new Headers();

  const response = await fetch(targetUrl, {
    method: 'GET',
    headers,
  });

  if (trusted) handleUnauthorized(response.status);

  if (!response.ok) {
    throw new Error(`Tải dữ liệu thất bại (${response.status})`);
  }

  // If the URL pointed at a backend metadata endpoint (e.g. `/api/files/{id}`),
  // unwrap `{ file_url, filename }` and fetch the actual binary file.
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (depth === 0 && trusted && contentType.includes('application/json') && /\/api\/(files|library\/documents)\/[^/]+$/i.test(targetUrl.split('?')[0])) {
    try {
      const cloned = response.clone();
      const meta = (await cloned.json()) as { file_url?: string | null; filename?: string; content_type?: string };
      if (meta && typeof meta.file_url === 'string' && meta.file_url.trim()) {
        const inner = await fetchWithAuthResolved(meta.file_url, depth + 1);
        return {
          ...inner,
          metadataFilename: inner.metadataFilename || meta.filename,
          metadataContentType: inner.metadataContentType || meta.content_type,
        };
      }
    } catch {
      // Not a file metadata wrapper; return original response
    }
  }

  return { response, resolvedUrl: targetUrl };
}

export interface FetchedPreviewFile {
  buffer: ArrayBuffer;
  contentType: string;
  detectedExt: string;
  detectedFilename?: string;
  resolvedUrl: string;
}

export async function fetchFileForPreview(url: string): Promise<FetchedPreviewFile> {
  const { response, resolvedUrl, metadataFilename, metadataContentType } = await fetchWithAuthResolved(url);
  const contentType = (response.headers.get('content-type') || metadataContentType || '').trim();
  const disposition = extensionFromContentDisposition(response.headers.get('content-disposition'));
  const buffer = await response.arrayBuffer();

  const detectedExt =
    getFileExtension(metadataFilename || '') ||
    disposition.ext ||
    getFileExtension(resolvedUrl) ||
    extensionFromMimeType(contentType) ||
    detectExtensionFromBytes(buffer);

  return {
    buffer,
    contentType,
    detectedExt,
    detectedFilename: metadataFilename || disposition.filename,
    resolvedUrl,
  };
}

export async function fetchFileBlob(url: string): Promise<Blob> {
  const response = await fetchWithAuth(url);
  return await response.blob();
}

export async function fetchFileArrayBuffer(url: string): Promise<ArrayBuffer> {
  const response = await fetchWithAuth(url);
  return await response.arrayBuffer();
}

export async function fetchFileText(url: string): Promise<string> {
  const response = await fetchWithAuth(url);
  return await response.text();
}

export async function downloadFileWithAuth(url: string, filename: string): Promise<void> {
  try {
    const blob = await fetchFileBlob(url);
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 1500);
  } catch {
    // Fallback: If direct fetch is blocked by CORS, try open in new window
    const targetUrl = buildApiUrl(url);
    const link = document.createElement('a');
    link.href = targetUrl;
    link.download = filename || 'download';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

/**
 * Robust CSV parser that handles quotes, escaped quotes, newlines in fields,
 * and comma or semicolon delimiters.
 */
export function parseCsv(
  csvText: string,
  maxRows = 2000,
): { headers: string[]; rows: string[][]; totalRows: number; isTruncated: boolean } {
  if (!csvText || !csvText.trim()) {
    return { headers: [], rows: [], totalRows: 0, isTruncated: false };
  }

  // Detect delimiter: look at the first non-empty line
  const firstLine = csvText.split(/\r\n|\n|\r/)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  let delimiter = ',';
  if (semicolonCount > commaCount && semicolonCount > tabCount) delimiter = ';';
  else if (tabCount > commaCount && tabCount > semicolonCount) delimiter = '\t';

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuote = false;
  let totalRowsCount = 0;

  const commitRow = () => {
    currentRow.push(currentField.trim());
    currentField = '';
    if (currentRow.some((f) => f.length > 0)) {
      totalRowsCount++;
      if (rows.length < maxRows) rows.push(currentRow);
    }
    currentRow = [];
  };

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (insideQuote) {
      if (char === '"') {
        if (nextChar === '"') {
          currentField += '"';
          i++;
        } else {
          insideQuote = false;
        }
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      insideQuote = true;
    } else if (char === delimiter) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\r') {
      if (nextChar === '\n') i++;
      commitRow();
    } else if (char === '\n') {
      commitRow();
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    commitRow();
  }

  if (rows.length === 0) {
    return { headers: [], rows: [], totalRows: 0, isTruncated: false };
  }

  const headers = rows[0];
  const dataRows = rows.slice(1);
  const isTruncated = totalRowsCount > maxRows;

  return {
    headers,
    rows: dataRows,
    totalRows: Math.max(0, totalRowsCount - 1),
    isTruncated,
  };
}

export interface SheetData {
  headers: string[];
  rows: (string | number | boolean | null)[][];
  totalRows: number;
}

export async function parseExcelWorkbook(
  arrayBuffer: ArrayBuffer,
  maxRows = 2000,
): Promise<{ sheetNames: string[]; sheets: Record<string, SheetData> }> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const sheetNames = workbook.SheetNames || [];
  const sheets: Record<string, SheetData> = {};

  for (const name of sheetNames) {
    const worksheet = workbook.Sheets[name];
    if (!worksheet) continue;

    // Convert sheet to 2D array of rows
    const rawData = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(worksheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });

    if (!rawData || rawData.length === 0) {
      sheets[name] = { headers: [], rows: [], totalRows: 0 };
      continue;
    }

    const firstRow = rawData[0] as (string | number | boolean | null)[];
    const headers = firstRow.map((cell, idx) => (cell !== null && cell !== undefined && String(cell).trim() !== '' ? String(cell) : `Cột ${idx + 1}`));
    const dataRows = rawData.slice(1, maxRows + 1) as (string | number | boolean | null)[][];

    sheets[name] = {
      headers,
      rows: dataRows,
      totalRows: Math.max(0, rawData.length - 1),
    };
  }

  return { sheetNames, sheets };
}

export async function parseDocxToHtml(arrayBuffer: ArrayBuffer): Promise<{ html: string; warnings: string[] }> {
  const { default: mammoth } = await import('mammoth');
  const result = await mammoth.convertToHtml({ arrayBuffer });
  const warnings = result.messages.map((m) => m.message);
  return {
    html: result.value,
    warnings,
  };
}
