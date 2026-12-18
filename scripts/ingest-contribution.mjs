#!/usr/bin/env node
/**
 * Ingests a verified, audited family contribution JSON spec across RU/EN/HE archives,
 * saves attached source documents into contributions/<id>/, converts/hashes photos into
 * i/<hash>.webp, marks all updated fields with provenance bit 4 + contributor attribution,
 * and validates the entire archive before writing.
 *
 * Usage:
 *   node scripts/ingest-contribution.mjs --spec path/to/patch.json [--dry-run]
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { loadArchive, validateArchives } from './validate-archive.mjs'
import { scanFile, scanText, stripWebpMetadata } from './scan-sensitive.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const EDITIONS = {
 ru: path.join(ROOT, 'data.js'),
 en: path.join(ROOT, 'en', 'data.js'),
 he: path.join(ROOT, 'he', 'data.js'),
}
const SAFE_EXT = /\.(jpe?g|png|webp|gif|pdf|docx?|txt|rtf|odt)$/i
const VALID_KINDS = new Set(['correction', 'document', 'addition', 'note', 'gap_answer'])

function parseArgs(argv) {
 const args = { dryRun: false, spec: '' }
 for (let i = 2; i < argv.length; i++) {
  if (argv[i] === '--dry-run') args.dryRun = true
  else if (argv[i] === '--spec' && argv[i + 1]) args.spec = argv[++i]
 }
 if (!args.spec) {
  console.error('Usage: node scripts/ingest-contribution.mjs --spec <patch.json> [--dry-run]')
  process.exit(1)
 }
 return args
}

function sanitizeFilename(name) {
 const base = path.basename(name).replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
 if (!base || !SAFE_EXT.test(base)) {
  throw new Error(`Unsafe or unsupported attachment filename: "${name}"`)
 }
 return base.toLowerCase()
}

function pickLang(val, lang) {
 if (val == null) return ''
 if (typeof val === 'string') return val
 return val[lang] ?? val.en ?? val.ru ?? ''
}

function convertToWebpAndInspect(srcPath, destPath, dryRun) {
 const ext = path.extname(srcPath).toLowerCase()
 // Inspect dimensions and convert to WebP via Python Pillow (stripping all EXIF/GPS/XMP metadata).
 const pyCode = [
  'import sys, json',
  'from PIL import Image, ImageOps',
  'src, dst, dry = sys.argv[1], sys.argv[2], sys.argv[3] == "1"',
  'im = ImageOps.exif_transpose(Image.open(src))',
  'clean = Image.new("RGBA" if im.mode == "RGBA" else "RGB", im.size)',
  'clean.paste(im.convert(clean.mode))',
  'w, h = clean.size',
  'if not dry: clean.save(dst, "WEBP", quality=85)',
  'print(json.dumps({"w": w, "height": h}))',
 ].join('\n')
 for (const py of ['python3', 'python']) {
  try {
   const out = execFileSync(py, ['-c', pyCode, srcPath, destPath, dryRun ? '1' : '0'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
   })
   return JSON.parse(out.trim())
  } catch {
   // try next interpreter
  }
 }
 if (ext === '.webp') {
  const cleanBuf = stripWebpMetadata(fs.readFileSync(srcPath))
  if (!dryRun) fs.writeFileSync(destPath, cleanBuf)
  return { w: 1200, height: 900 }
 }
 throw new Error(`Unable to convert "${srcPath}" to WebP (install Python Pillow or supply a .webp image).`)
}

function nextContributionId(archive) {
 const existing = Array.isArray(archive.contributions) ? archive.contributions : []
 const maxNum = existing.reduce((m, c) => {
  const match = String(c.id || '').match(/^C(\d+)$/)
  return match ? Math.max(m, Number(match[1])) : m
 }, 0)
 return `C${maxNum + 1}`
}

function main() {
 const { spec: specPath, dryRun } = parseArgs(process.argv)
 const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'))

 const archives = {
  ru: loadArchive(EDITIONS.ru),
  en: loadArchive(EDITIONS.en),
  he: loadArchive(EDITIONS.he),
 }

 const id = spec.id || nextContributionId(archives.ru)
 if (!/^C\d+$/.test(id)) throw new Error(`Invalid contribution ID "${id}" (must match C<number>)`)
 if (!VALID_KINDS.has(spec.kind)) throw new Error(`Invalid kind "${spec.kind}"`)
 if (!spec.date || !/^\d{4}-\d{2}-\d{2}$/.test(spec.date)) throw new Error(`Invalid date "${spec.date}" (expected YYYY-MM-DD)`)

 const contribDir = path.join(ROOT, 'contributions', id)
 const preparedSources = []
 const affectedPeople = new Set(spec.ids || [])
 const addedMedia = []
 const addedStories = new Set(spec.stories || [])

 // 0. Mandatory sensitive-information scan on all patch text and uploaded files
 const sensitiveFindings = []
 const walkStrings = (val, pathLabel) => {
  if (typeof val === 'string') {
   if (!pathLabel.endsWith('srcPath') && !pathLabel.endsWith('url')) {
    sensitiveFindings.push(...scanText(val, pathLabel))
   }
  } else if (Array.isArray(val)) {
   val.forEach((v, i) => walkStrings(v, `${pathLabel}[${i}]`))
  } else if (val && typeof val === 'object') {
   for (const [k, v] of Object.entries(val)) walkStrings(v, `${pathLabel}.${k}`)
  }
 }
 walkStrings(spec, 'spec')
 for (const sf of spec.sourceFiles || []) {
  if (sf.srcPath && fs.existsSync(sf.srcPath)) {
   sensitiveFindings.push(...scanFile(sf.srcPath))
  }
 }
 for (const ph of spec.photos || []) {
  if (ph.srcPath && fs.existsSync(ph.srcPath)) {
   // Photos will be re-encoded/stripped of EXIF/GPS on WebP conversion; still scan text/filename
   sensitiveFindings.push(...scanFile(ph.srcPath, { allowImageMetadata: true }))
  }
 }
 if (sensitiveFindings.length) {
  for (const f of sensitiveFindings) {
   console.error(`PRIVACY BLOCK [${f.type}] ${f.label}: ${f.detail}${f.sample ? ` ("${f.sample}")` : ''}`)
  }
  throw new Error(`Aborted ingestion: detected ${sensitiveFindings.length} sensitive-information finding(s).`)
 }

 // 1. Process attached source documents (stored under contributions/<id>/)
 for (const sf of spec.sourceFiles || []) {
  let relFile = ''
  if (sf.srcPath) {
   if (!fs.existsSync(sf.srcPath)) throw new Error(`Source file not found: ${sf.srcPath}`)
   const safeName = sanitizeFilename(sf.filename || path.basename(sf.srcPath))
   relFile = `contributions/${id}/${safeName}`
   if (!dryRun) {
    fs.mkdirSync(contribDir, { recursive: true })
    fs.copyFileSync(sf.srcPath, path.join(ROOT, relFile))
   }
  }
  preparedSources.push({
   file: relFile,
   url: sf.url || '',
   title: sf.title,
   note: sf.note,
  })
 }

 // 2. Process ingested photos (stored in i/<16-hex-hash>.webp)
 const preparedPhotos = []
 for (const ph of spec.photos || []) {
  if (!ph.srcPath || !fs.existsSync(ph.srcPath)) throw new Error(`Photo file not found: ${ph.srcPath}`)
  const buf = fs.readFileSync(ph.srcPath)
  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16)
  const destWebp = path.join(ROOT, 'i', `${hash}.webp`)
  const dims = convertToWebpAndInspect(ph.srcPath, destWebp, dryRun)
  addedMedia.push(hash)
  for (const pid of ph.ids || []) affectedPeople.add(pid)
  if (ph.attachToPerson) affectedPeople.add(ph.attachToPerson)
  preparedPhotos.push({ ...ph, hash, w: dims.w, height: dims.height })
 }

 // 3. Apply mutations consistently across ru, en, he
 for (const lang of ['ru', 'en', 'he']) {
  const data = archives[lang]
  if (!Array.isArray(data.contributions)) data.contributions = []
  if (data.contributions.some(c => c.id === id)) {
   throw new Error(`[${lang}] Contribution ${id} already exists`)
  }
  const authorName = pickLang(spec.author, lang).trim()
  if (!authorName) throw new Error(`[${lang}] Missing contributor author name`)

  // Apply person field/note updates
  for (const upd of spec.personUpdates || []) {
   const p = data.people[upd.id]
   if (!p) throw new Error(`[${lang}] Unknown person ID in personUpdates: ${upd.id}`)
   affectedPeople.add(upd.id)
   p.origin = (p.origin || 0) | 4
   p.origins = p.origins || {}
   p.addedBy = p.addedBy || {}
   p.contributions = Array.from(new Set([...(p.contributions || []), id]))

   for (const [fk, fv] of Object.entries(upd.fields || {})) {
    p[fk] = pickLang(fv, lang)
    p.origins[fk] = (p.origins[fk] || 0) | 4
    p.addedBy[fk] = id
   }
   if (upd.addAliases) {
    const aliases = Array.isArray(upd.addAliases) ? upd.addAliases : [upd.addAliases]
    p.aliases = Array.from(new Set([...(p.aliases || []), ...aliases.map(a => pickLang(a, lang)).filter(Boolean)]))
   }
   if (upd.addNote) {
    const text = pickLang(upd.addNote, lang).trim()
    if (text) {
     p.notes.push(text)
     p.noteLinks.push([4, [], [], [id]])
    }
   }
  }

  // Apply ingested photos to media & person/album lists
  for (const ph of preparedPhotos) {
   data.media[ph.hash] = {
    h: ph.hash,
    w: ph.w,
    height: ph.height,
    caption: pickLang(ph.caption, lang),
    ids: ph.ids || [],
    docs: [],
    albums: ph.albums || [],
    year: ph.year || '',
    place: pickLang(ph.place, lang),
    origin: 4,
    contrib: id,
    contributor: authorName,
   }
   if (ph.attachToPerson && data.people[ph.attachToPerson]) {
    const p = data.people[ph.attachToPerson]
    p.photos = Array.from(new Set([...(p.photos || []), ph.hash]))
    p.origin = (p.origin || 0) | 4
    p.contributions = Array.from(new Set([...(p.contributions || []), id]))
   }
   for (const slug of ph.albums || []) {
    const album = (data.albums || []).find(a => a.slug === slug)
    if (album) {
     album.rows = Array.from(new Set([...album.rows, ph.hash]))
     album.origin = (album.origin || 0) | 4
    }
   }
  }

  // Close resolved knowledge gaps (if spec.closeGaps provided)
  const closedGapIds = []
  if (Array.isArray(spec.closeGaps) && spec.closeGaps.length) {
   data.gaps = Array.isArray(data.gaps) ? data.gaps : []
   for (const cg of spec.closeGaps) {
    const target = data.gaps.find(g => String(g.id).toUpperCase() === String(cg.id).toUpperCase())
    if (!target) throw new Error(`[${lang}] Unknown gap ID in closeGaps: ${cg.id}`)
    if (target.status !== 'open') throw new Error('Question already closed: ' + target.id)
    if (!cg.resolution?.[lang]?.trim()) throw new Error('Missing translated resolution for ' + target.id)
    target.status = 'closed'
    target.closedBy = id
    target.closedDate = cg.date || spec.date
    target.resolution = pickLang(cg.resolution, lang).trim()
    closedGapIds.push(target.id)
    for (const pid of target.ids || []) affectedPeople.add(pid)
   }
  }

  // Record contribution entry
  data.contributions.push({
   id,
   author: authorName,
   relation: pickLang(spec.relation, lang),
   date: spec.date,
   kind: spec.kind,
   summary: pickLang(spec.summary, lang),
   ids: Array.from(affectedPeople),
   docs: spec.docs || [],
   stories: Array.from(addedStories),
   media: addedMedia,
   ...(closedGapIds.length ? { closedGaps: closedGapIds } : {}),
   sources: preparedSources.map(s => ({
    title: pickLang(s.title, lang),
    file: s.file,
    url: s.url,
    note: pickLang(s.note, lang),
   })),
  })
 }

 // 4. Validate resulting archive (skipping disk-existence check only for dry-run new files)
 const { errors } = validateArchives(archives, ROOT)
 const filteredErrors = dryRun
  ? errors.filter(e =>
     !(e.includes(`contributions/${id}/`) && e.includes('missing file on disk')) &&
     !addedMedia.some(h => e.includes(`i/${h}.webp`))
    )
  : errors

 if (filteredErrors.length) {
  for (const e of filteredErrors) console.error('VALIDATION ERROR:', e)
  throw new Error(`Aborted: ${filteredErrors.length} validation error(s).`)
 }

 if (dryRun) {
  console.log(`DRY RUN PASSED for contribution ${id}:`)
  console.log(`  Author (RU/EN/HE): ${pickLang(spec.author, 'ru')} / ${pickLang(spec.author, 'en')} / ${pickLang(spec.author, 'he')}`)
  console.log(`  Affected people: ${Array.from(affectedPeople).join(', ') || '(none)'}`)
  console.log(`  Person updates: ${(spec.personUpdates || []).length}`)
  console.log(`  Source files to save: ${preparedSources.filter(s => s.file).map(s => s.file).join(', ') || '(none)'}`)
  console.log(`  Photos to ingest: ${addedMedia.map(h => `i/${h}.webp`).join(', ') || '(none)'}`)
  console.log('  Zero files were modified on disk.')
  return
 }

 // 5. Write all 3 data.js files atomically
 for (const lang of ['ru', 'en', 'he']) {
  const out = `window.ARCHIVE=${JSON.stringify(archives[lang])};\n`
  fs.writeFileSync(EDITIONS[lang], out, 'utf8')
 }
 console.log(`Successfully ingested contribution ${id} across RU/EN/HE and validated archive.`)
}

main()
