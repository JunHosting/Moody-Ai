import { inflateRawSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const TEXT_EXTENSIONS = new Set([
  '.txt', '.md', '.markdown', '.rst', '.log', '.csv', '.tsv', '.json', '.jsonl',
  '.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.html', '.htm', '.css', '.scss',
  '.less', '.xml', '.svg', '.yaml', '.yml', '.toml', '.ini', '.conf', '.env',
  '.py', '.pyw', '.java', '.kt', '.go', '.rs', '.c', '.h', '.cpp', '.hpp', '.cs',
  '.php', '.rb', '.swift', '.sql', '.sh', '.bash', '.ps1', '.bat', '.dockerfile',
  '.gitignore', '.properties', '.gradle', '.makefile', '.vue', '.svelte', '.astro',
]);
const MAX_FILE_TEXT = 80_000;
const MAX_ZIP_ENTRIES = 1000;
const MAX_ZIP_TEXT_TOTAL = 250_000;
const MAX_ZIP_ENTRY_SIZE = 1_000_000;
const MAX_ZIP_UNCOMPRESSED_TOTAL = 4_000_000;

function xmlText(xml) {
  return String(xml || '')
    .replace(/<\/(?:w:p|a:p|row|c|si|t)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n) || 32))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16) || 32))
    .replace(/[\t ]{2,}/g, ' ').replace(/\n[ \t]+/g, '\n').trim();
}

function safeTextBuffer(buffer) {
  if (!buffer || !buffer.length) return '';
  const sample = buffer.subarray(0, Math.min(buffer.length, 8192));
  let zeros = 0;
  for (const byte of sample) if (byte === 0) zeros += 1;
  if (zeros / Math.max(1, sample.length) > 0.01) return '';
  return buffer.toString('utf8').replace(/\u0000/g, '').slice(0, MAX_FILE_TEXT);
}

export function extractZipEntries(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) return [];
  const scanStart = Math.max(0, buffer.length - 65_557);
  let eocd = -1;
  for (let i = buffer.length - 22; i >= scanStart; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Invalid or unsupported ZIP archive.');
  const totalEntries = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  let offset = buffer.readUInt32LE(eocd + 16);
  if (totalEntries > MAX_ZIP_ENTRIES || offset + centralSize > buffer.length) {
    throw new Error('ZIP archive has too many entries or an invalid directory.');
  }
  const entries = [];
  let extractedBytes = 0;
  for (let count = 0; count < totalEntries && offset + 46 <= buffer.length; count += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) break;
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    offset += 46 + nameLength + extraLength + commentLength;
    if (!name || name.endsWith('/') || (flags & 1) || uncompressedSize > MAX_ZIP_ENTRY_SIZE || extractedBytes + uncompressedSize > MAX_ZIP_UNCOMPRESSED_TOTAL) continue;
    // Never ingest dotenv files from an uploaded archive into model context or workspace memory.
    if (/^\.env(?:\.|$)/i.test(path.posix.basename(name.replace(/\\/g, '/')))) continue;
    const ext = path.extname(name).toLowerCase();
    const officeXml = /^(word\/document\.xml|ppt\/slides\/slide\d+\.xml|xl\/(?:sharedStrings|worksheets\/sheet\d+)\.xml)$/i.test(name);
    if (!TEXT_EXTENSIONS.has(ext) && !officeXml) continue;
    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) continue;
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) continue;
    const compressed = buffer.subarray(dataStart, dataEnd);
    let content;
    try {
      if (method === 0) content = compressed;
      else if (method === 8) content = inflateRawSync(compressed, { maxOutputLength: MAX_ZIP_ENTRY_SIZE });
      else continue;
    } catch { continue; }
    if (content.length > MAX_ZIP_ENTRY_SIZE || extractedBytes + content.length > MAX_ZIP_UNCOMPRESSED_TOTAL) continue;
    extractedBytes += content.length;
    let text = safeTextBuffer(content);
    if (officeXml) text = xmlText(text);
    else if (ext === '.svg' || ext === '.xml' || ext === '.html' || ext === '.htm') text = text.slice(0, MAX_FILE_TEXT);
    if (text.trim()) entries.push({ name: name.replace(/\\/g, '/').replace(/^\/+/, '').slice(0, 180), text });
  }
  return entries;
}

async function extractPdfText(buffer) {
  const dir = await fs.mkdtemp(path.join(tmpdir(), 'moody-pdf-'));
  const file = path.join(dir, `${crypto.randomUUID()}.pdf`);
  try {
    await fs.writeFile(file, buffer, { mode: 0o600 });
    return await new Promise((resolve) => {
      const child = spawn('pdftotext', ['-layout', file, '-'], { stdio: ['ignore', 'pipe', 'ignore'] });
      const chunks = [];
      let size = 0;
      const timer = setTimeout(() => child.kill('SIGKILL'), 12_000);
      child.stdout.on('data', (chunk) => {
        size += chunk.length;
        if (size <= MAX_FILE_TEXT * 4) chunks.push(chunk);
        else child.kill('SIGKILL');
      });
      child.on('error', () => { clearTimeout(timer); resolve(''); });
      child.on('close', (code) => {
        clearTimeout(timer);
        resolve(code === 0 ? Buffer.concat(chunks).toString('utf8').slice(0, MAX_FILE_TEXT) : '');
      });
    });
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function extractAttachment(attachment, { vision = false } = {}) {
  const legacy = typeof attachment === 'string';
  const name = legacy ? 'image attachment' : String(attachment?.name || 'unnamed file').slice(0, 180);
  if (/^\.env(?:\.|$)/i.test(path.posix.basename(name.replace(/\\/g, '/')))) {
    return { name, text: '[Environment file excluded from model context.]' };
  }
  const dataUrl = legacy ? attachment : String(attachment?.dataUrl || '');
  const match = dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return { name, text: `[Attachment: ${name}; file data could not be read.]` };
  const mimeType = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (mimeType.startsWith('image/')) {
    if (vision) return { name, imageUrl: dataUrl, text: '' };
    return { name, text: `[Image attached: ${name}. The selected model does not advertise image-vision support.]` };
  }
  const ext = path.extname(name).toLowerCase();
  if (ext === '.zip' || mimeType === 'application/zip' || mimeType === 'application/x-zip-compressed') {
    try {
      const entries = extractZipEntries(buffer);
      let total = 0;
      const sections = entries.map((entry) => {
        const remaining = MAX_ZIP_TEXT_TOTAL - total;
        if (remaining <= 0) return '';
        const text = entry.text.slice(0, remaining);
        total += text.length;
        return `--- ${entry.name} ---\n${text}`;
      }).filter(Boolean);
      return { name, text: sections.length ? `[ZIP archive ${name}: extracted ${sections.length} text file(s)]\n${sections.join('\n\n')}` : `[ZIP archive ${name} attached; no supported text files were found.]` };
    } catch (error) {
      return { name, text: `[ZIP archive ${name} could not be inspected: ${error.message}]` };
    }
  }
  if (ext === '.pdf' || mimeType === 'application/pdf') {
    const extracted = await extractPdfText(buffer).catch(() => '');
    return { name, text: extracted.trim() ? `[PDF ${name}]\n${extracted}` : `[PDF ${name} attached; searchable text extraction was unavailable or the PDF is image-only.]` };
  }
  if (['.docx', '.pptx', '.xlsx'].includes(ext)) {
    try {
      const entries = extractZipEntries(buffer);
      const selected = entries.filter((entry) => ext === '.docx'
        ? entry.name === 'word/document.xml'
        : ext === '.pptx' ? entry.name.startsWith('ppt/slides/slide') : /xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/i.test(entry.name));
      const text = selected.map((entry) => xmlText(entry.text)).filter(Boolean).join('\n\n').slice(0, MAX_FILE_TEXT);
      return { name, text: text ? `[Office document ${name}]\n${text}` : `[Office document ${name} attached; text could not be extracted.]` };
    } catch {
      return { name, text: `[Office document ${name} attached; text could not be extracted.]` };
    }
  }
  const text = TEXT_EXTENSIONS.has(ext) || mimeType.startsWith('text/') || mimeType === 'application/json'
    ? safeTextBuffer(buffer)
    : '';
  return { name, text: text.trim() ? `[File ${name}]\n${text}` : `[File attached: ${name} (${mimeType}, ${buffer.length} bytes). No text extractor is available for this format.]` };
}
