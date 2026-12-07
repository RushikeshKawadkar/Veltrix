import multer from 'multer';
import {
  hasValidImageMagicBytes,
  isSupportedFile,
  normalizeImageMime,
  processUploadedFile,
} from '../services/fileProcessor.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB per file
const MAX_FILES_PER_MESSAGE = 10;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: MAX_FILES_PER_MESSAGE,
  },
  fileFilter: (_req, file, cb) => {
    if (!isSupportedFile(file)) {
      const error = new Error(
        `Unsupported file "${file.originalname}". Supported formats: Images (JPG, PNG, WEBP, GIF), PDF, Word (DOCX), Spreadsheets (CSV, TSV, XLSX, XLS), Markdown, JSON, and text/code files.`
      );
      error.code = 'INVALID_FILE_TYPE';
      return cb(error);
    }
    cb(null, true);
  },
});

const uploadFields = upload.fields([
  { name: 'files', maxCount: MAX_FILES_PER_MESSAGE },
  { name: 'image', maxCount: 4 },
]);

export function parseChatUpload(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    return uploadFields(req, res, async (err) => {
      if (err) return next(err);

      try {
        const rawFiles = [
          ...(req.files?.files || []),
          ...(req.files?.image || []),
        ];

        const processed = [];
        for (const f of rawFiles) {
          processed.push(await processUploadedFile(f));
        }

        req.processedAttachments = processed;
        req.validatedImages = processed.filter((a) => a.kind === 'image');
        req.validatedDocuments = processed.filter((a) => a.kind === 'document');
        req.validatedImage = req.validatedImages[0] || null;
        return next();
      } catch (procErr) {
        return next(procErr);
      }
    });
  }
  return next();
}

export function validateBase64ImagePayload(imagePayload) {
  if (!imagePayload) return null;

  let mimeType = normalizeImageMime(imagePayload.mimeType, imagePayload.name);
  let base64 = imagePayload.base64 || '';

  if (imagePayload.dataUrl && typeof imagePayload.dataUrl === 'string') {
    const match = imagePayload.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      const err = new Error('Invalid image data URL format.');
      err.code = 'INVALID_IMAGE_DATA';
      throw err;
    }
    mimeType = normalizeImageMime(match[1], imagePayload.name);
    base64 = match[2];
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    const err = new Error('Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP, GIF.');
    err.code = 'INVALID_IMAGE_TYPE';
    throw err;
  }

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_FILE_BYTES) {
    const err = new Error('Image exceeds the maximum allowed size of 15 MB.');
    err.code = 'LIMIT_FILE_SIZE';
    throw err;
  }

  if (!hasValidImageMagicBytes(buffer, mimeType)) {
    const err = new Error('Image payload does not match a valid JPG, PNG, WEBP, or GIF binary signature.');
    err.code = 'INVALID_IMAGE_DATA';
    throw err;
  }

  return {
    name: imagePayload.name || 'image',
    kind: 'image',
    category: 'image',
    mimeType,
    size: buffer.length,
    base64,
    dataUrl: `data:${mimeType};base64,${base64}`,
  };
}
