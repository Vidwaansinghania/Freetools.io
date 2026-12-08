import { describe, expect, it } from 'vitest';
import { PDFDocument, PDFName, StandardFonts, degrees } from '@cantoo/pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as ops from '../pdfops';

const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAAUBgEFzbKpzQAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

async function fixture(pages = 6, extra?: (doc: PDFDocument) => Promise<void> | void): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) doc.addPage([300, 400]).drawText(`PAGE-${i}`, { x: 40, y: 200, size: 24, font });
  await extra?.(doc);
  return doc.save({ useObjectStreams: false });
}

/** Read every page's text with pdf.js, the same engine browsers use. */
async function texts(bytes: Uint8Array, password?: string): Promise<string[]> {
  const task = pdfjs.getDocument({ data: bytes.slice(), password, verbosity: 0 });
  const doc = await task.promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    out.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' ').replace(/\s+/g, ' ').trim());
  }
  await task.destroy();
  return out;
}

const raw = (b: Uint8Array) => new TextDecoder('latin1').decode(b);

describe('pdf page operations', () => {
  it('assembles pages in any order, with repeats and rotation', async () => {
    const src = await fixture(6);
    const reversed = await ops.assemblePages(src, [5, 4, 3, 2, 1, 0].map((index) => ({ index })));
    expect(await texts(reversed)).toEqual(['PAGE-6', 'PAGE-5', 'PAGE-4', 'PAGE-3', 'PAGE-2', 'PAGE-1']);
    const odd = await ops.assemblePages(src, [0, 2, 4].map((index) => ({ index })));
    expect(await texts(odd)).toEqual(['PAGE-1', 'PAGE-3', 'PAGE-5']);
    const dup = await ops.assemblePages(src, [{ index: 0 }, { index: 0, rotate: 90 }]);
    const doc = await PDFDocument.load(dup);
    expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([0, 90]);
    await expect(ops.assemblePages(src, [])).rejects.toThrow(/at least one page/i);
  });

  it('interleaves front and back scans', async () => {
    const front = await ops.assemblePages(await fixture(6), [{ index: 0 }, { index: 2 }]);
    const back = await ops.assemblePages(await fixture(6), [{ index: 3 }, { index: 1 }]);
    expect(await texts(await ops.interleave(front, back, true))).toEqual(['PAGE-1', 'PAGE-2', 'PAGE-3', 'PAGE-4']);
  });
});

describe('pdf stamping', () => {
  it('adds page numbers, running numbers and keeps the original text', async () => {
    const out = await ops.stampText(await fixture(3), {
      items: [
        { text: 'Page {page} of {total}', position: 'bottom-center' },
        { text: 'ABC-{n}', position: 'top-right' },
      ],
      size: 10,
      color: '#000000',
      margin: 20,
      startNumber: 1,
      digits: 4,
    });
    const t = await texts(out);
    expect(t[1]).toContain('PAGE-2');
    expect(t[1]).toContain('Page 2 of 3');
    expect(t[2]).toContain('ABC-0003');
  });

  it('stamps rotated pages without failing, and watermarks every page', async () => {
    const src = await fixture(2, (d) => d.getPage(1).setRotation(degrees(90)));
    const out = await ops.watermark(src, { text: 'DRAFT', size: 40, color: '#ff0000', opacity: 0.3, angle: 45, tile: false });
    const t = await texts(out);
    expect(t.every((x) => x.includes('DRAFT'))).toBe(true);
  });

  it('explains characters the built-in font cannot draw', async () => {
    await expect(ops.watermark(await fixture(1), { text: '日本', size: 20, color: '#000', opacity: 1, angle: 0, tile: false })).rejects.toThrow(/cannot draw/);
  });
});

describe('pdf layout', () => {
  it('resizes, adds margins and crops', async () => {
    const src = await fixture(2);
    const a4 = await ops.resizePages(src, ops.PAPER.A4);
    expect((await ops.pageSizes(a4))[0].paper).toBe('A4');
    expect(await texts(a4)).toEqual(['PAGE-1', 'PAGE-2']);
    const margins = await ops.addMargins(src, { top: 10, right: 20, bottom: 30, left: 40 });
    expect((await ops.pageSizes(margins))[0]).toMatchObject({ width: 360, height: 440 });
    const cropped = await ops.cropPages(src, { top: 10, right: 10, bottom: 10, left: 10 });
    expect((await ops.pageSizes(cropped))[0]).toMatchObject({ width: 280, height: 380 });
  });

  it('builds N-up sheets and booklets', async () => {
    const src = await fixture(6);
    const four = await ops.nUp(src, 4, ops.PAPER.A4);
    expect(await texts(four)).toEqual(['PAGE-1 PAGE-2 PAGE-3 PAGE-4', 'PAGE-5 PAGE-6']);
    expect(ops.bookletOrder(8)).toEqual([[7, 0], [1, 6], [5, 2], [3, 4]]);
    expect(ops.bookletOrder(6)).toEqual([[null, 0], [1, null], [5, 2], [3, 4]]);
    const book = await ops.booklet(src, ops.PAPER.A4);
    expect((await texts(book)).length).toBe(4);
  });
});

describe('pdf metadata and inspection', () => {
  const withMeta = () =>
    fixture(1, (doc) => {
      doc.setTitle('SecretTitle');
      doc.setAuthor('SecretAuthor');
      const xmp = doc.context.stream('<x:xmpmeta>SecretXmpMarker</x:xmpmeta>', { Type: 'Metadata', Subtype: 'XML' });
      doc.catalog.set(PDFName.of('Metadata'), doc.context.register(xmp));
    });

  it('reads and removes both the Info dictionary and the XMP packet', async () => {
    const src = await withMeta();
    const before = await ops.readInfo(src);
    expect(before.title).toBe('SecretTitle');
    expect(before.hasXmp).toBe(true);
    expect(raw(src)).toContain('SecretXmpMarker');

    const clean = await ops.removeMetadata(src);
    const after = await ops.readInfo(clean);
    expect(after.title).toBe('');
    expect(after.author).toBe('');
    expect(after.hasXmp).toBe(false);
    expect(raw(clean)).not.toContain('SecretXmpMarker');
    expect(await texts(clean)).toEqual(['PAGE-1']);
  });

  it('writes new metadata', async () => {
    const out = await ops.writeInfo(await withMeta(), { title: 'New title', author: 'Someone' });
    expect(await ops.readInfo(out)).toMatchObject({ title: 'New title', author: 'Someone', hasXmp: false });
  });

  it('reports fonts, attachments, images, sizes and structure', async () => {
    const src = await fixture(2, async (doc) => {
      await doc.attach(new TextEncoder().encode('attached-content'), 'note.txt', { mimeType: 'text/plain' });
      const img = await doc.embedPng(PNG);
      doc.getPage(0).drawImage(img, { x: 10, y: 10, width: 50, height: 50 });
    });
    expect((await ops.listFonts(src)).map((f) => f.name)).toContain('Helvetica');
    const files = await ops.listAttachments(src);
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe('note.txt');
    expect(new TextDecoder().decode(files[0].data)).toBe('attached-content');
    const images = await ops.listImages(src);
    expect(images[0]).toMatchObject({ width: 2, height: 2 });
    expect(images[0].rgba?.length).toBe(16);
    const size = await ops.sizeReport(src);
    expect(size.parts.map((p) => p.label)).toEqual(expect.arrayContaining(['Images', 'Page content', 'Attachments']));
    expect((await ops.structureReport(src)).catalog).toContain('Pages');
    expect(ops.pdfVersion(src)).toMatch(/^\d\.\d$/);
  });

  it('flattens form fields', async () => {
    const src = await fixture(1, (doc) => {
      const field = doc.getForm().createTextField('name');
      field.setText('FILLED-VALUE');
      field.addToPage(doc.getPage(0), { x: 40, y: 100, width: 150, height: 24 });
    });
    const { bytes, fields } = await ops.flattenForm(src);
    expect(fields).toBe(1);
    expect((await PDFDocument.load(bytes)).getForm().getFields()).toHaveLength(0);
    expect((await texts(bytes))[0]).toContain('FILLED-VALUE');
    await expect(ops.flattenForm(await fixture(1))).rejects.toThrow(/no fillable/i);
  });
});

describe('pdf security', () => {
  const perms = { printing: true, modifying: false, copying: false, annotating: false, fillingForms: false };

  it('protects with a password that is then required', async () => {
    const locked = await ops.protect(await fixture(2), { userPassword: 'open-sesame', permissions: perms });
    expect(raw(locked)).toContain('/Encrypt');
    // The screen says AES-256: that is security handler version 5, revision 6.
    expect(raw(locked)).toMatch(/\/V 5\b/);
    expect(raw(locked)).toMatch(/\/R 6\b/);
    expect(raw(locked)).toContain('/AESV3');
    await expect(texts(locked)).rejects.toThrow(/password/i);
    await expect(texts(locked, 'wrong')).rejects.toThrow(/password/i);
    expect(await texts(locked, 'open-sesame')).toEqual(['PAGE-1', 'PAGE-2']);
  });

  it('unlocks to a readable, unencrypted copy', async () => {
    const locked = await ops.protect(await fixture(2), { userPassword: 'open-sesame', permissions: perms });
    await expect(ops.unlock(locked, 'wrong')).rejects.toThrow();
    const open = await ops.unlock(locked, 'open-sesame');
    expect(raw(open)).not.toContain('/Encrypt');
    expect(await texts(open)).toEqual(['PAGE-1', 'PAGE-2']);
  });

  it('restricts permissions while still opening without a password', async () => {
    const restricted = await ops.protect(await fixture(1), { ownerPassword: 'owner', permissions: perms });
    expect(raw(restricted)).toContain('/Encrypt');
    expect(await texts(restricted)).toEqual(['PAGE-1']);
    expect(raw(restricted)).toContain('/AESV3');
    expect(await ops.pageCount(restricted)).toBe(1);
    // Editing a restricted file asks for Unlock first instead of silently ignoring the lock.
    await expect(ops.assemblePages(restricted, [{ index: 0 }])).rejects.toThrow(/Unlock PDF/);
    expect(await texts(await ops.unlock(restricted, ''))).toEqual(['PAGE-1']);
    const task = pdfjs.getDocument({ data: restricted.slice(), verbosity: 0 });
    const flags = await (await task.promise).getPermissions();
    expect(flags).not.toBeNull();
    expect(flags).not.toContain(pdfjs.PermissionFlag.COPY);
    expect(flags).toContain(pdfjs.PermissionFlag.PRINT);
    await task.destroy();
  });
});

describe('pdf marks, redaction rebuild and text layout', () => {
  it('draws editor marks on the page', async () => {
    const out = await ops.applyMarks(await fixture(1), [
      { type: 'text', page: 0, x: 0.1, y: 0.1, text: 'ADDED-NOTE', size: 14, color: '#000000' },
      { type: 'rect', page: 0, x: 0.1, y: 0.5, w: 0.3, h: 0.1, color: '#ffff00', opacity: 0.4, fill: true },
      { type: 'ink', page: 0, points: [[0.1, 0.8], [0.5, 0.9]], color: '#ff0000', width: 2, opacity: 1 },
      { type: 'image', page: 0, x: 0.6, y: 0.6, w: 0.2, h: 0.1, png: PNG },
    ]);
    expect((await texts(out))[0]).toContain('ADDED-NOTE');
  });

  it('removes the original text of pages replaced by images', async () => {
    const jpeg = Uint8Array.from(
      atob('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='),
      (c) => c.charCodeAt(0),
    );
    const out = await ops.rebuildWithImages(await fixture(3), new Map([[1, { jpeg, width: 300, height: 400 }]]));
    expect(await texts(out)).toEqual(['PAGE-1', '', 'PAGE-3']);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(3);
  });

  it('turns Markdown and long text into pages', async () => {
    const md = '# Heading\n\nSome **bold** text and a [link](https://example.com).\n\n- one\n- two\n';
    const out = await ops.blocksToPdf(ops.markdownToBlocks(md), ops.PAPER.A4);
    const t = (await texts(out))[0];
    expect(t).toContain('Heading');
    expect(t).toContain('Some bold text');
    expect(t).toContain('• one');
    const long = await ops.blocksToPdf(ops.textToBlocks(Array.from({ length: 200 }, (_, i) => `line ${i}`).join('\n')), ops.PAPER.A4);
    expect((await texts(long)).length).toBeGreaterThan(2);
  });
});
