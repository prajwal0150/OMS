import fs from 'node:fs/promises';

/**
 * Content checks for uploads. The MIME type a browser declares (and the file
 * extension) are chosen by the client; the first bytes of the file are not.
 * Each allowed type maps to a signature check on those bytes.
 */
const SAMPLE_BYTES = 4096;

const startsWith = (bytes: Buffer, signature: number[], offset = 0): boolean =>
  bytes.length >= offset + signature.length &&
  signature.every((value, index) => bytes[offset + index] === value);

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

const isPng = (b: Buffer) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const isJpeg = (b: Buffer) => startsWith(b, [0xff, 0xd8, 0xff]);
const isGif = (b: Buffer) => startsWith(b, ascii('GIF87a')) || startsWith(b, ascii('GIF89a'));
const isWebp = (b: Buffer) => startsWith(b, ascii('RIFF')) && startsWith(b, ascii('WEBP'), 8);
const isPdf = (b: Buffer) => startsWith(b, ascii('%PDF-'));
/** ZIP containers: .zip and the Office Open XML formats (.docx, .xlsx, .pptx). */
const isZip = (b: Buffer) =>
  startsWith(b, [0x50, 0x4b, 0x03, 0x04]) ||
  startsWith(b, [0x50, 0x4b, 0x05, 0x06]) ||
  startsWith(b, [0x50, 0x4b, 0x07, 0x08]);
/** OLE2 compound files: legacy .doc, .xls, .ppt. */
const isOle = (b: Buffer) => startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
/** ISO base media (MP4, QuickTime): an `ftyp` box at offset 4. */
const isIsoMedia = (b: Buffer) => startsWith(b, ascii('ftyp'), 4);
/** Matroska / WebM (EBML header). */
const isEbml = (b: Buffer) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]);
/** Plain text / CSV: no NUL bytes and valid UTF-8 in the sample. */
const isText = (b: Buffer) => {
  if (b.includes(0x00)) return false;
  // Trim a possibly split multi-byte character at the end of the sample.
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(b.subarray(0, Math.max(0, b.length - 4)));
  return !decoded.includes('\uFFFD');
};

const CHECKS: Record<string, (bytes: Buffer) => boolean> = {
  'image/png': isPng,
  'image/jpeg': isJpeg,
  'image/jpg': isJpeg,
  'image/gif': isGif,
  'image/webp': isWebp,
  'video/mp4': isIsoMedia,
  'video/quicktime': isIsoMedia,
  'video/webm': isEbml,
  'video/x-matroska': isEbml,
  'application/pdf': isPdf,
  'application/zip': isZip,
  'application/x-zip-compressed': isZip,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': isZip,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': isZip,
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': isZip,
  'application/msword': isOle,
  'application/vnd.ms-excel': isOle,
  'application/vnd.ms-powerpoint': isOle,
  'text/plain': isText,
  'text/csv': isText,
};

/** True when the bytes look like the declared type. Unknown types never pass. */
export const matchesSignature = (mimeType: string, bytes: Buffer): boolean => {
  const check = CHECKS[mimeType];
  return check ? check(bytes) : false;
};

/** Reads the head of a file on disk and checks it against the declared type. */
export const fileMatchesSignature = async (filePath: string, mimeType: string): Promise<boolean> => {
  const handle = await fs.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(SAMPLE_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, SAMPLE_BYTES, 0);
    return matchesSignature(mimeType, buffer.subarray(0, bytesRead));
  } finally {
    await handle.close();
  }
};
