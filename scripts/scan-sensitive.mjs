#!/usr/bin/env node
/**
 * Scans newly uploaded user files, contribution text, and repository contributions
 * for sensitive personal data, secrets, and image EXIF/GPS metadata.
 * Zero external npm dependencies — runs on Node 18+.
 *
 * Usage:
 *   node scripts/scan-sensitive.mjs --files <file1> [file2 ...]
 *   node scripts/scan-sensitive.mjs --repo
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function luhnValid(digits) {
 let sum = 0
 let alt = false
 for (let i = digits.length - 1; i >= 0; i--) {
  let d = Number(digits[i])
  if (alt) {
   d *= 2
   if (d > 9) d -= 9
  }
  sum += d
  alt = !alt
 }
 return sum % 10 === 0
}

export function israeliIdValid(nineDigits) {
 if (!/^\d{9}$/.test(nineDigits)) return false
 if (/^(\d)\1{8}$/.test(nineDigits)) return false
 let sum = 0
 for (let i = 0; i < 9; i++) {
  let step = Number(nineDigits[i]) * ((i % 2) + 1)
  if (step > 9) step -= 9
  sum += step
 }
 return sum % 10 === 0
}

/**
 * Scans arbitrary text for private personal info, secrets, or inappropriate content.
 * Returns an array of { type, detail, sample }.
 */
export function scanText(text, label = 'text') {
 const findings = []
 if (!text || typeof text !== 'string') return findings

 const add = (type, detail, sample = '') => {
  findings.push({ label, type, detail, sample: String(sample).slice(0, 60) })
 }

 // 1. Email addresses
 const emails = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)
 if (emails) {
  for (const e of new Set(emails)) add('EMAIL', 'Personal email address detected', e)
 }

 // 2. Phone numbers (international, Israeli, Russian, or labeled)
 const phoneRes = [
  /(?:\+972|\+7|\+1|\+44|\+49|\+33|\+380)[\s().-]*\d[\d\s().-]{6,14}\d/g,
  /\b0(?:5[0-9]|7[2-9]|[23489])[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
  /\b8[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{2}[-.\s]?\d{2}\b/g,
  /(?:тел\.?|телефон|моб\.?|сот\.?|phone|tel\.?|cell|mobile|whatsapp|viber|telegram|טלפון|נייד|פקס)[\s:№#-]{0,8}[+\d][\d\s().-]{5,18}/gi,
 ]
 for (const re of phoneRes) {
  const hits = text.match(re)
  if (hits) {
   for (const h of new Set(hits)) add('PHONE', 'Phone number detected', h)
  }
 }

 // 3. Government IDs / Passports / SSN / Israeli Teudat Zehut / INN / SNILS
 const ssn = text.match(/\b\d{3}-\d{2}-\d{4}\b/g)
 if (ssn) {
  for (const s of new Set(ssn)) add('PERSONAL_ID', 'SSN-like ID number detected', s)
 }
 const labeledId = text.match(/(?:паспорт|серия\s+\d|№\s*паспорта|инн\b|снилс|теудат|т\.?з\.?|passport|ssn|social security|national\s*id|id\s*(?:no|num|number|#)|תעודת זהות|ת\.?ז\.?|דרכון)[\s:№#-]{0,12}[A-ZА-Я0-9-]{5,20}/gi)
 if (labeledId) {
  for (const m of new Set(labeledId)) add('PERSONAL_ID', 'Passport or national ID reference with number detected', m)
 }
 // Standalone 9-digit numbers that pass the Israeli Teudat Zehut checksum
 const nineDigits = text.match(/\b\d{9}\b/g) || []
 for (const n of new Set(nineDigits)) {
  if (israeliIdValid(n)) add('PERSONAL_ID', 'Valid 9-digit national ID (Teudat Zehut) checksum match', n)
 }

 // 4. Credit cards & IBANs / bank accounts
 const cardCandidates = text.match(/\b(?:\d[\s-]?){13,19}\b/g) || []
 for (const c of new Set(cardCandidates)) {
  const digits = c.replace(/\D/g, '')
  if (digits.length >= 13 && digits.length <= 19 && luhnValid(digits)) {
   add('FINANCIAL', 'Payment card number (Luhn valid) detected', c)
  }
 }
 const ibans = text.match(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g) || []
 for (const ib of new Set(ibans)) {
  if (/^(?:IL|DE|FR|GB|NL|BE|CH|ES|IT|PL|AT|SE|NO|DK|FI|CZ|GR|PT|IE|LU|RO|HU|BG|LT|LV|EE)/.test(ib)) {
   add('FINANCIAL', 'IBAN bank account number detected', ib)
  }
 }
 const bankLabeled = text.match(/(?:bank\s*account|routing\s*number|счет\s*№|р\/с\s*\d|карт[аы]\s*№|מספר חשבון|מספר כרטיס)[\s:№#-]{0,12}[A-Z0-9\s-]{6,26}/gi)
 if (bankLabeled) {
  for (const b of new Set(bankLabeled)) add('FINANCIAL', 'Bank or payment account detail detected', b)
 }

 // 5. Secrets, tokens, passwords, private keys
 const secretHits = text.match(/(?:ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z-_]{35}|sk-[a-zA-Z0-9]{20,}|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:password|passwd|пароль|סיסמה)\s*[:=]\s*\S{3,})/gi)
 if (secretHits) {
  for (const s of new Set(secretHits)) add('SECRET', 'Credential, password, or secret token detected', s.slice(0, 24) + '...')
 }

 // 6. Explicit / NSFW / abusive keywords in filenames or text
 const nsfwHits = text.match(/\b(?:nude|naked|porn|xxx|nsfw|onlyfans|sex\s*tape|голая|голый|порно|интимн(?:ое|ые)\s*фото|עירום|פורנו)\b/gi)
 if (nsfwHits) {
  for (const n of new Set(nsfwHits)) add('INAPPROPRIATE', 'Explicit or private/intimate content indicator', n)
 }

 return findings
}

function extractDocxText(filePath) {
 const py = [
  'import sys, zipfile, re',
  'with zipfile.ZipFile(sys.argv[1]) as z:',
  '  chunks = []',
  '  for name in z.namelist():',
  '    if name.endswith(".xml") and any(k in name for k in ("document", "content", "header", "footer", "core", "comments")):',
  '      raw = z.read(name).decode("utf-8", "ignore")',
  '      chunks.append(re.sub(r"<[^>]+>", " ", raw))',
  '  print("\\n".join(chunks))',
 ].join('\n')
 for (const bin of ['python3', 'python']) {
  try {
   return execFileSync(bin, ['-c', py, filePath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch {
   // try next interpreter
  }
 }
 return ''
}

function extractPdfText(buf) {
 const chunks = []
 // Uncompressed metadata / literal strings
 const latin = buf.toString('latin1')
 chunks.push(latin.replace(/[^\x20-\x7E\r\n]/g, ' '))
 // Decompress FlateDecode streams
 const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g
 let m
 while ((m = streamRe.exec(latin)) !== null) {
  const rawStream = Buffer.from(m[1], 'latin1')
  try {
   const inflated = zlib.inflateSync(rawStream)
   chunks.push(inflated.toString('utf8'))
  } catch {
   // ignore non-flate streams (images, etc.)
  }
 }
 return chunks.join('\n')
}

export function inspectImageMetadata(buf, ext) {
 const metaFindings = []
 if (ext === '.webp') {
  let offset = 12
  while (offset + 8 <= buf.length) {
   const fourcc = buf.toString('ascii', offset, offset + 4)
   const size = buf.readUInt32LE(offset + 4)
   if (fourcc === 'EXIF' || fourcc === 'XMP ') {
    const payload = buf.subarray(offset + 8, offset + 8 + size).toString('utf8')
    metaFindings.push({ type: 'IMAGE_METADATA', detail: `WebP contains ${fourcc.trim()} metadata chunk (must be stripped)`, sample: payload.slice(0, 60) })
    metaFindings.push(...scanText(payload, `image:${fourcc.trim()}`))
   }
   offset += 8 + size + (size % 2)
  }
 } else if (ext === '.jpg' || ext === '.jpeg') {
  // Check for EXIF / GPS / XMP markers in JPEG APP1 / COM segments
  const ascii = buf.toString('latin1')
  if (ascii.includes('Exif\0\0') || ascii.includes('http://ns.adobe.com/xap/')) {
   metaFindings.push({ type: 'IMAGE_METADATA', detail: 'JPEG contains EXIF/XMP metadata (strip before publishing)', sample: 'Exif/XMP' })
  }
  if (/GPSLatitude|GPSLongitude|GPSInfo/i.test(ascii)) {
   metaFindings.push({ type: 'IMAGE_GPS', detail: 'JPEG contains GPS location tags (must be stripped)', sample: 'GPS' })
  }
 } else if (ext === '.png') {
  const ascii = buf.toString('latin1')
  if (ascii.includes('eXIf') || ascii.includes('XML:com.adobe.xmp')) {
   metaFindings.push({ type: 'IMAGE_METADATA', detail: 'PNG contains EXIF/XMP metadata (strip before publishing)', sample: 'eXIf/XMP' })
  }
 }
 return metaFindings
}

/**
 * Strips EXIF and XMP metadata chunks from a WebP Buffer in pure Node.js
 * and updates the VP8X feature flags and RIFF file size cleanly.
 */
export function stripWebpMetadata(buf) {
 if (buf.length < 12 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
  return buf
 }
 const kept = []
 let offset = 12
 let stripped = false
 while (offset + 8 <= buf.length) {
  const fourcc = buf.toString('ascii', offset, offset + 4)
  const size = buf.readUInt32LE(offset + 4)
  const padded = size + (size % 2)
  const chunk = Buffer.from(buf.subarray(offset, offset + 8 + padded))
  offset += 8 + padded
  if (fourcc === 'EXIF' || fourcc === 'XMP ') {
   stripped = true
   continue
  }
  if (fourcc === 'VP8X' && chunk.length >= 12) {
   // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) flags in VP8X header byte
   chunk[8] = chunk[8] & ~(0x08 | 0x04)
  }
  kept.push(chunk)
 }
 if (!stripped) return buf
 const body = Buffer.concat(kept)
 const header = Buffer.alloc(12)
 header.write('RIFF', 0, 'ascii')
 header.writeUInt32LE(4 + body.length, 4)
 header.write('WEBP', 8, 'ascii')
 return Buffer.concat([header, body])
}

/**
 * Scans a file on disk for sensitive data and metadata.
 * options.allowImageMetadata (default false): set true when inspecting a source photo that will be stripped on WebP conversion.
 */
export function scanFile(filePath, options = {}) {
 const findings = []
 const base = path.basename(filePath)
 const ext = path.extname(filePath).toLowerCase()
 findings.push(...scanText(base, `${base}:filename`))

 const buf = fs.readFileSync(filePath)
 if (['.txt', '.rtf', '.md', '.json', '.csv'].includes(ext)) {
  findings.push(...scanText(buf.toString('utf8'), base))
 } else if (['.docx', '.odt'].includes(ext)) {
  const text = extractDocxText(filePath)
  findings.push(...scanText(text, base))
 } else if (ext === '.pdf') {
  const text = extractPdfText(buf)
  findings.push(...scanText(text, base))
 } else if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) {
  const meta = inspectImageMetadata(buf, ext)
  for (const m of meta) {
   if (options.allowImageMetadata && (m.type === 'IMAGE_METADATA' || m.type === 'IMAGE_GPS')) continue
   findings.push({ label: base, ...m })
  }
 }
 return findings
}

function scanRepo() {
 const findings = []
 // 1. Scan all saved contribution files under contributions/
 const contribRoot = path.join(ROOT, 'contributions')
 if (fs.existsSync(contribRoot)) {
  const walk = dir => {
   for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(full)
    else findings.push(...scanFile(full))
   }
  }
  walk(contribRoot)
 }
 // 2. Scan ARCHIVE.contributions entries across RU/EN/HE
 for (const rel of ['data.js', 'en/data.js', 'he/data.js']) {
  const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8').trim()
  const data = JSON.parse(raw.slice('window.ARCHIVE='.length, -1))
  for (const c of data.contributions || []) {
   const text = [c.author, c.relation, c.summary, ...(c.sources || []).flatMap(s => [s.title, s.note])].join('\n')
   findings.push(...scanText(text, `${rel}:${c.id}`))
  }
 }
 // 2.5. Scan MEDIA_NOTES entries across RU/EN/HE if present
 for (const rel of ['media-notes.js', 'en/media-notes.js', 'he/media-notes.js']) {
  const full = path.join(ROOT, rel)
  if (!fs.existsSync(full)) continue
  const raw = fs.readFileSync(full, 'utf8').trim()
  const mn = JSON.parse(raw.slice('window.MEDIA_NOTES='.length, -1))
  for (const [h, note] of Object.entries(mn)) {
   const txt = [note.desc, note.transcript, note.originalTranscript, note.folder, note.file].filter(Boolean).join('\n---\n')
   findings.push(...scanText(txt, `${rel}:${h}`))
  }
 }
 // 3. Scan all WebP images in i/ for EXIF/XMP metadata chunks
 const imgDir = path.join(ROOT, 'i')
 if (fs.existsSync(imgDir)) {
  for (const name of fs.readdirSync(imgDir)) {
   if (!name.endsWith('.webp')) continue
   const buf = fs.readFileSync(path.join(imgDir, name))
   const meta = inspectImageMetadata(buf, '.webp')
   for (const m of meta) findings.push({ label: `i/${name}`, ...m })
  }
 }
 return findings
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 const args = process.argv.slice(2)
 let findings = []
 if (args.includes('--repo')) {
  findings = scanRepo()
 } else if (args.includes('--files')) {
  const idx = args.indexOf('--files')
  const files = args.slice(idx + 1).filter(a => !a.startsWith('--'))
  for (const f of files) findings.push(...scanFile(f))
 } else if (args.includes('--text')) {
  const idx = args.indexOf('--text')
  findings = scanText(args[idx + 1] || '', 'cli-text')
 } else {
  console.error('Usage: node scripts/scan-sensitive.mjs --files <f1> [f2...] | --repo | --text "<str>"')
  process.exit(1)
 }

 if (findings.length) {
  console.error(`SENSITIVE DATA SCAN FAILED (${findings.length} finding(s)):`)
  for (const f of findings) {
   console.error(`  [${f.type}] ${f.label}: ${f.detail}${f.sample ? ` ("${f.sample}")` : ''}`)
  }
  process.exit(2)
 }
 console.log('Sensitive data scan PASSED: 0 personal numbers, secrets, or unstripped image metadata found.')
}
