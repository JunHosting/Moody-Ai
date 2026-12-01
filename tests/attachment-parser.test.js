import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { extractAttachment, extractZipEntries } from '../attachment-parser.js';

function dataUrl(mime, value) {
  return `data:${mime};base64,${Buffer.from(value).toString('base64')}`;
}

test('extracts ordinary text attachments', async () => {
  const result = await extractAttachment({ name: 'notes.md', dataUrl: dataUrl('text/markdown', '# Project\\nReady') });
  assert.match(result.text, /# Project\\nReady/);
});

test('keeps legacy images compatible and only forwards vision images to capable models', async () => {
  const url = dataUrl('image/png', 'fake-image-bytes');
  const vision = await extractAttachment(url, { vision: true });
  const noVision = await extractAttachment(url, { vision: false });
  assert.equal(vision.imageUrl, url);
  assert.match(noVision.text, /does not advertise image-vision support/);
});

test('extracts text files from ZIP without unpacking files to disk', async () => {
  const archive = execFileSync('python3', ['-c', [
    'import io,sys,zipfile',
    'b=io.BytesIO()',
    'z=zipfile.ZipFile(b,"w",zipfile.ZIP_DEFLATED)',
    'z.writestr("src/index.html", "<html><body>Moody workspace</body></html>")',
    'z.writestr("README.md", "# Setup\\nRun npm test")',
    'z.writestr("assets/image.png", b"\\x89PNG\\r\\n")',
    'z.close()',
    'sys.stdout.buffer.write(b.getvalue())',
  ].join(';')]);
  const entries = extractZipEntries(archive);
  assert.equal(entries.length, 2);
  assert.match(entries.find((item) => item.name === 'src/index.html').text, /Moody workspace/);
  const attachment = await extractAttachment({
    name: 'moody-project.zip',
    dataUrl: `data:application/zip;base64,${archive.toString('base64')}`,
  });
  assert.match(attachment.text, /src\/index.html/);
  assert.match(attachment.text, /README.md/);
});

test('unknown binary files are represented honestly instead of pretending to parse them', async () => {
  const result = await extractAttachment({ name: 'video.mp4', dataUrl: dataUrl('video/mp4', 'binary') });
  assert.match(result.text, /No text extractor is available/);
});

test('ZIP inspection supports more than eighty entries and excludes dotenv secrets', () => {
  const archive = execFileSync('python3', ['-c', [
    'import io,sys,zipfile',
    'b=io.BytesIO()',
    'z=zipfile.ZipFile(b,"w",zipfile.ZIP_DEFLATED)',
    'z.writestr(".env", "SECRET_VALUE=should-not-appear")',
    'z.writestr("config/.env.production", "ANOTHER_SECRET=hidden")',
    'z.writestr("src/main.js", "console.log(1)")',
    '[z.writestr(f"docs/file-{i}.md", f"# File {i}") for i in range(90)]',
    'z.close()',
    'sys.stdout.buffer.write(b.getvalue())',
  ].join(';')]);
  const entries = extractZipEntries(archive);
  assert.equal(entries.length, 91);
  assert.equal(entries.some((item) => /^\.env(?:\.|$)/i.test(item.name.split('/').pop())), false);
  assert.ok(entries.some((item) => item.name === 'docs/file-89.md'));
  const joined = entries.map((item) => item.text).join('\n');
  assert.doesNotMatch(joined, /SECRET_VALUE|ANOTHER_SECRET/);
});
