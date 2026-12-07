import crypto from 'crypto';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';

const MAX_EXTRACTED_CHARS = 45000;

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const TEXT_EXTENSIONS = new Set([
  '.txt', '.md', '.markdown', '.json', '.jsonl', '.xml', '.yaml', '.yml',
  '.log', '.ini', '.conf', '.env', '.toml', '.sql', '.html', '.htm', '.css',
  '.scss', '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.py', '.java',
  '.c', '.cpp', '.h', '.hpp', '.cs', '.go', '.rs', '.rb', '.php', '.sh',
  '.bash', '.ps1', '.r', '.swift', '.kt', '.vue', '.svelte', '.svg',
]);

export function normalizeImageMime(mimeType, fileName = '') {
  const m = (mimeType || '').toLowerCase();
  if (m === 'image/jpg') return 'image/jpeg';
  if (IMAGE_MIME_TYPES.has(m)) return m;
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  return m;
}

export function hasValidImageMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 6) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'image/gif') {
    const header = buffer.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  return false;
}

export function isSupportedFile(file) {
  const mime = normalizeImageMime(file.mimetype, file.originalname);
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (IMAGE_MIME_TYPES.has(mime)) return true;
  if (ext === '.pdf' || mime === 'application/pdf') return true;
  if (ext === '.docx' || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return true;
  if (['.csv', '.tsv', '.xlsx', '.xls'].includes(ext)) return true;
  if (TEXT_EXTENSIONS.has(ext)) return true;
  if (mime.startsWith('text/') || mime === 'application/json' || mime === 'application/xml') return true;
  return false;
}

function truncateText(text, maxChars = MAX_EXTRACTED_CHARS) {
  const cleaned = (text || '').replace(/\r\n/g, '\n').trim();
  if (cleaned.length <= maxChars) {
    return { text: cleaned, truncated: false };
  }
  return {
    text: `${cleaned.slice(0, maxChars)}\n\n[... Content truncated at ${maxChars.toLocaleString()} characters due to length ...]`,
    truncated: true,
  };
}

async function extractPdfText(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const totalPages = result?.total || result?.pages?.length || undefined;
    const { text, truncated } = truncateText(result?.text || '');
    return {
      text: text || '[PDF contains no extractable text — it may be a scanned image-only PDF.]',
      summary: totalPages ? `${totalPages} page${totalPages === 1 ? '' : 's'}` : 'PDF document',
      truncated,
    };
  } finally {
    await parser.destroy().catch(() => {});
  }
}

function extractSpreadsheetText(buffer, fileName) {
  const ext = path.extname(fileName).toLowerCase();
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetNames = workbook.SheetNames || [];
  const parts = [];
  let totalRows = 0;

  for (const sheetName of sheetNames.slice(0, 6)) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    totalRows += rows.length;
    const csv = XLSX.utils.sheet_to_csv(sheet);
    parts.push(`### Sheet: ${sheetName} (${rows.length} rows)\n${csv}`);
  }

  const { text, truncated } = truncateText(parts.join('\n\n'));
  const kindLabel = ext === '.csv' ? 'CSV' : ext === '.tsv' ? 'TSV' : 'Excel';
  return {
    text: text || '[Spreadsheet is empty.]',
    summary: `${kindLabel} · ${sheetNames.length} sheet${sheetNames.length === 1 ? '' : 's'} · ${totalRows} rows`,
    truncated,
  };
}

async function extractDocxText(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  const { text, truncated } = truncateText(result?.value || '');
  return {
    text: text || '[Word document contains no extractable text.]',
    summary: 'DOCX document',
    truncated,
  };
}

function extractPlainText(buffer, fileName) {
  // Reject obvious binary files containing null bytes
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  if (sample.includes(0)) {
    throw new Error(`File "${fileName}" appears to be binary and cannot be read as text.`);
  }
  const decoded = buffer.toString('utf8');
  const lineCount = decoded ? decoded.split(/\r\n|\r|\n/).length : 0;
  const { text, truncated } = truncateText(decoded);
  return {
    text: text || '[File is empty.]',
    summary: `${lineCount} line${lineCount === 1 ? '' : 's'}`,
    truncated,
  };
}

export async function processUploadedFile(file) {
  const name = file.originalname || 'attachment';
  const ext = path.extname(name).toLowerCase();
  const normalizedImageMime = normalizeImageMime(file.mimetype, name);

  if (IMAGE_MIME_TYPES.has(normalizedImageMime)) {
    if (!hasValidImageMagicBytes(file.buffer, normalizedImageMime)) {
      const err = new Error(`File "${name}" does not match a valid JPG, PNG, WEBP, or GIF image.`);
      err.code = 'INVALID_IMAGE_DATA';
      throw err;
    }
    const base64 = file.buffer.toString('base64');
    return {
      id: crypto.randomUUID(),
      kind: 'image',
      category: 'image',
      name,
      mimeType: normalizedImageMime,
      size: file.size,
      base64,
      dataUrl: `data:${normalizedImageMime};base64,${base64}`,
      summary: 'Image',
    };
  }

  let extracted;
  let category = 'text';

  if (ext === '.pdf' || file.mimetype === 'application/pdf') {
    category = 'pdf';
    extracted = await extractPdfText(file.buffer);
  } else if (['.csv', '.tsv', '.xlsx', '.xls'].includes(ext)) {
    category = 'spreadsheet';
    extracted = extractSpreadsheetText(file.buffer, name);
  } else if (
    ext === '.docx' ||
    file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    category = 'document';
    extracted = await extractDocxText(file.buffer);
  } else {
    category = 'text';
    extracted = extractPlainText(file.buffer, name);
  }

  return {
    id: crypto.randomUUID(),
    kind: 'document',
    category,
    name,
    mimeType: file.mimetype || 'text/plain',
    size: file.size,
    extractedText: extracted.text,
    summary: extracted.summary,
    truncated: extracted.truncated,
  };
}

export function formatAttachmentsForPrompt(documentAttachments) {
  if (!Array.isArray(documentAttachments) || documentAttachments.length === 0) {
    return '';
  }
  return documentAttachments
    .map((doc, index) => {
      const sizeKb = (doc.size / 1024).toFixed(1);
      const header = `[Attached File ${index + 1}: ${doc.name} (${doc.summary || doc.category}, ${sizeKb} KB)]`;
      return `${header}\n\`\`\`\n${doc.extractedText || ''}\n\`\`\``;
    })
    .join('\n\n');
}
