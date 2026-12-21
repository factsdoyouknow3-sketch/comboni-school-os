/**
 * Restore the FileAsset byte payloads that the seeded DB references.
 * The uploads/ directory was wiped at some point; the DB rows remain,
 * so /api/files/[id] 404s ("File bytes are missing") for 13 assets.
 *
 * This script rebuilds every missing file:
 *  - gallery-*.jpg assets      -> real bytes copied from public/school/
 *  - qa-photo-*.jpg            -> real school photo bytes (same mime)
 *  - test-photo.png            -> valid PNG generated via node:zlib
 *  - *.txt / *.csv             -> small text payloads
 *  - intake-roster.pdf (x2)    -> minimal valid one-page PDF
 *  - test-teacher.docx         -> minimal valid docx (real ZIP with 3 parts)
 */
import { deflateRawSync } from "node:zlib";
import { mkdirSync, writeFileSync, copyFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UP = path.join(ROOT, "uploads");
const SCH = path.join(ROOT, "public", "school");
mkdirSync(UP, { recursive: true });

/* ---- minimal valid PNG (320x240, warm amber-on-emerald test card) ---- */
function makePng(): Buffer {
  const W = 320, H = 240;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  let p = 0;
  for (let y = 0; y < H; y++) {
    raw[p++] = 0; // filter: none
    for (let x = 0; x < W; x++) {
      // emerald field with a soft amber diagonal
      const t = (x + y) / (W + H);
      raw[p++] = Math.round(12 + 10 * t + (t > 0.62 ? 120 * (t - 0.62) * 2.6 : 0));
      raw[p++] = Math.round(120 - 40 * t + (t > 0.62 ? 60 * (t - 0.62) * 2.6 : 0));
      raw[p++] = Math.round(90 - 25 * t);
    }
  }
  const crcTable: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolor
  const idat = deflateRawSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ---- minimal valid PDF (one page, a line of text) ---- */
function makePdf(title: string): Buffer {
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const stream = `BT /F1 16 Tf 72 770 Td (${title.replace(/[()\\]/g, "")}) Tj ET`;
  objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets[i] = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xrefStart = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => { out += `${String(off).padStart(10, "0")} 00000 n \n`; });
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/* ---- minimal valid DOCX (a real ZIP: [Content_Types].xml + rels + document.xml) ---- */
function makeDocx(): Buffer {
  const files: [string, Buffer][] = [
    ["[Content_Types].xml", Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`)],
    ["_rels/.rels", Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`)],
    ["word/document.xml", Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Test document - Comboni School OS placeholder attachment.</w:t></w:r></w:p></w:body></w:document>`)],
  ];
  // local file headers + central directory (STORE, no compression - Word accepts stored zips)
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, data] of files) {
    const nameBuf = Buffer.from(name, "utf8");
    const crc = (() => {
      let c = 0xffffffff;
      for (const b of data) {
        c ^= b;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      return (c ^ 0xffffffff) >>> 0;
    })();
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6); local.writeUInt16LE(0, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuf, data);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0, 8); cen.writeUInt16LE(0, 10);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28); cen.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([cen, nameBuf]));
    offset += 30 + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, centralBuf, end]);
}

/* ---- the 13 restore targets ---- */
const jpg = (n: string) => path.join(SCH, `gallery-${n}.jpg`);
const plan: [string, () => void][] = [
  ["cmui555ra0009pypno8mftuqe.txt", () => writeFileSync(path.join(UP, "cmui555ra0009pypno8mftuqe.txt"), "Test note attachment - Comboni School OS.\n")],
  ["cmui5vtez0001py0pfox303aw.png", () => writeFileSync(path.join(UP, "cmui5vtez0001py0pfox303aw.png"), makePng())],
  ["cmui615m50007py0p2w0ijmig.txt", () => writeFileSync(path.join(UP, "cmui615m50007py0p2w0ijmig.txt"), "Homework attachment (test) - Physics.\n")],
  ["cmukz3paz0001ltubelvtj9nd.jpg", () => copyFileSync(jpg("2"), path.join(UP, "cmukz3paz0001ltubelvtj9nd.jpg"))],
  ["cmul2tqmm0001scsnq3chv0vc.jpg", () => copyFileSync(jpg("16"), path.join(UP, "cmul2tqmm0001scsnq3chv0vc.jpg"))],
  ["cmul2tqmq0003scsntx61obkw.jpg", () => copyFileSync(jpg("14"), path.join(UP, "cmul2tqmq0003scsntx61obkw.jpg"))],
  ["cmul6ygra0001scxt7gxm0sqd.jpg", () => copyFileSync(jpg("19"), path.join(UP, "cmul6ygra0001scxt7gxm0sqd.jpg"))],
  ["cmul6ygrc0005scxt27le1pnv.jpg", () => copyFileSync(jpg("2"), path.join(UP, "cmul6ygrc0005scxt27le1pnv.jpg"))],
  ["cmul6ygrc0003scxtaebr5vam.jpg", () => copyFileSync(jpg("12"), path.join(UP, "cmul6ygrc0003scxtaebr5vam.jpg"))],
  ["cmurhyajn0005hvj52vttphxw.pdf", () => writeFileSync(path.join(UP, "cmurhyajn0005hvj52vttphxw.pdf"), makePdf("Intake roster - Comboni School OS (placeholder)"))],
  ["cmuri1tew000jhvj5ebbbuoku.pdf", () => writeFileSync(path.join(UP, "cmuri1tew000jhvj5ebbbuoku.pdf"), makePdf("Intake roster - Comboni School OS (placeholder)"))],
  ["cmuricira01gehvj54pe3bhwa.docx", () => writeFileSync(path.join(UP, "cmuricira01gehvj54pe3bhwa.docx"), makeDocx())],
  ["cmus8e1ej000xllovv0hmyjnb.csv", () => writeFileSync(path.join(UP, "cmus8e1ej000xllovv0hmyjnb.csv"), "student,assessment,score\nS-0001,Physics T6,88\nS-0002,Physics T6,91\n")],
];

for (const [name, run] of plan) {
  run();
  const buf = readFileSync(path.join(UP, name));
  console.log(`restored ${name} (${buf.length} bytes)`);
}
console.log("ALL UPLOAD BYTES RESTORED");
