#!/usr/bin/env node
/**
 * Validates the integrity and trilingual parity of the Natalia Belkin family archive.
 * Zero external dependencies — runs on Node 18+.
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { scanFile, scanText } from './scan-sensitive.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const EDITIONS = [
 { lang: 'ru', file: path.join(ROOT, 'data.js') },
 { lang: 'en', file: path.join(ROOT, 'en', 'data.js') },
 { lang: 'he', file: path.join(ROOT, 'he', 'data.js') },
]
const VALID_KINDS = new Set(['correction', 'document', 'addition', 'note', 'gap_answer'])
const SAFE_FILE_EXT = /\.(jpe?g|png|webp|gif|pdf|docx?|txt|rtf|odt)$/i

export function loadArchive(filePath) {
 const raw = fs.readFileSync(filePath, 'utf8')
 const trimmed = raw.trim()
 if (!trimmed.startsWith('window.ARCHIVE=') || !trimmed.endsWith(';')) {
  throw new Error(`${filePath}: expected "window.ARCHIVE=<json>;" format`)
 }
 return JSON.parse(trimmed.slice('window.ARCHIVE='.length, -1))
}

export function validateArchives(archivesByLang, rootDir = ROOT) {
 const errors = []
 const warnings = []
 const langs = Object.keys(archivesByLang)
 const base = archivesByLang.ru
 if (!base) {
  errors.push('Missing ru archive')
  return { errors, warnings }
 }

 const basePeople = Object.keys(base.people || {}).sort()
 const baseMedia = Object.keys(base.media || {}).sort()
 const baseEdgesCount = (base.edges || []).length
 const baseStoriesCount = (base.stories || []).length
 const baseContribs = Array.isArray(base.contributions) ? base.contributions : []

 // 1. Trilingual structural parity
 for (const lang of langs) {
  const data = archivesByLang[lang]
  const peopleIds = Object.keys(data.people || {}).sort()
  if (peopleIds.length !== basePeople.length || peopleIds.some((id, i) => id !== basePeople[i])) {
   errors.push(`[${lang}] people IDs do not match ru (${peopleIds.length} vs ${basePeople.length})`)
  }
  const mediaIds = Object.keys(data.media || {}).sort()
  if (mediaIds.length !== baseMedia.length || mediaIds.some((id, i) => id !== baseMedia[i])) {
   errors.push(`[${lang}] media hashes do not match ru (${mediaIds.length} vs ${baseMedia.length})`)
  }
  if ((data.edges || []).length !== baseEdgesCount) {
   errors.push(`[${lang}] edge count mismatch (${(data.edges || []).length} vs ${baseEdgesCount})`)
  }
  if ((data.stories || []).length !== baseStoriesCount) {
   errors.push(`[${lang}] story count mismatch (${(data.stories || []).length} vs ${baseStoriesCount})`)
  }
  for (const h of mediaIds) {
   const m = data.media[h]
   const context = m.contextIds || []
   if (!Array.isArray(context) || context.some(id => !m.ids?.includes(id))) {
    errors.push(`[${lang}] media ${h} has an invalid contextual link`)
   }
   if (m.possibleIds !== undefined) {
    if (!Array.isArray(m.possibleIds) || !m.possibleIds.length || new Set(m.possibleIds).size !== m.possibleIds.length ||
        m.possibleIds.some(id => !context.includes(id) || data.people[id]?.photos?.includes(h) || !data.people[id]?.related?.includes(h))) {
     errors.push(`[${lang}] media ${h} has an invalid tentative identification`)
    }
   }
   if (JSON.stringify(m.possibleIds) !== JSON.stringify(base.media[h]?.possibleIds)) {
    errors.push(`[${lang}] media ${h} tentative identities disagree with ru`)
   }
   if (JSON.stringify(context) !== JSON.stringify(base.media[h]?.contextIds || [])) {
    errors.push(`[${lang}] media ${h} context disagrees with ru`)
   }
   if (m.year && !/^\d{4}(?:[–-]\d{4})?$/.test(m.year)) errors.push(`[${lang}] media ${h} malformed year`)
  }
  for (const id of peopleIds) {
   for (const h of data.people[id].photos || []) {
    const shot = data.media[h]
    if (!shot?.ids.includes(id) || shot.contextIds?.includes(id)) errors.push(`[${lang}] ${id} portrait ${h} has no direct identification`)
   }
   const notes = data.people[id].photoNotes || []
   const ref = base.people[id]?.photoNotes || []
   if (!Array.isArray(notes) || notes.length !== ref.length) {
    errors.push(`[${lang}] person ${id} photo note count disagrees with ru`)
    continue
   }
   for (const [i, note] of notes.entries()) {
    if (!note?.text?.trim() || !Array.isArray(note.media) || !note.media.length ||
        note.media.some(h => !data.media[h]?.ids?.includes(id)) ||
        note.origin !== 1 || JSON.stringify(note.media) !== JSON.stringify(ref[i].media)) {
     errors.push(`[${lang}] invalid or unlinked photo note ${id} #${i}`)
    }
   }
  }
  const contribs = Array.isArray(data.contributions) ? data.contributions : []
  if (contribs.length !== baseContribs.length) {
   errors.push(`[${lang}] contributions count mismatch (${contribs.length} vs ${baseContribs.length})`)
  } else {
   for (let i = 0; i < contribs.length; i++) {
    if (contribs[i].id !== baseContribs[i].id) {
     errors.push(`[${lang}] contribution index ${i} id mismatch (${contribs[i].id} vs ${baseContribs[i].id})`)
    }
   }
  }
 }

 // 2. Validate every edition's internal references, bitmasks, and files
 const isOrigin = n => Number.isInteger(n) && n >= 0 && n <= 7
 for (const lang of langs) {
  const data = archivesByLang[lang]
  const contribs = Array.isArray(data.contributions) ? data.contributions : []
  const contribSet = new Set()
  const catalogue = path.join(rootDir, lang === 'ru' ? '' : lang, 'files.js')
  const records = fs.existsSync(catalogue)
   ? JSON.parse(fs.readFileSync(catalogue, 'utf8').trim().replace(/^window\.CATALOGUE=/, '').replace(/;$/, '')).records
   : {}

  for (const c of contribs) {
   if (!c.id || !/^C\d+$/.test(c.id)) errors.push(`[${lang}] invalid contribution id: ${c.id}`)
   if (contribSet.has(c.id)) errors.push(`[${lang}] duplicate contribution id: ${c.id}`)
   contribSet.add(c.id)
   if (!c.author || !String(c.author).trim()) errors.push(`[${lang}] contribution ${c.id} missing author`)
   if (!c.date || !/^\d{4}-\d{2}-\d{2}$/.test(c.date)) errors.push(`[${lang}] contribution ${c.id} invalid date: ${c.date}`)
   if (!VALID_KINDS.has(c.kind)) errors.push(`[${lang}] contribution ${c.id} invalid kind: ${c.kind}`)
   if (!c.summary || !String(c.summary).trim()) errors.push(`[${lang}] contribution ${c.id} missing summary`)
   const cText = [c.author, c.relation, c.summary, ...(c.sources || []).flatMap(s => [s.title, s.note])].join('\n')
   for (const f of scanText(cText, `${lang}:${c.id}`)) {
    errors.push(`[${lang}] contribution ${c.id} failed privacy scan [${f.type}]: ${f.detail}`)
   }

   for (const pid of c.ids || []) {
    if (!data.people[pid]) errors.push(`[${lang}] contribution ${c.id} references unknown person ${pid}`)
   }
   for (const mh of c.media || []) {
    if (!data.media[mh]) errors.push(`[${lang}] contribution ${c.id} references unknown media ${mh}`)
   }
   for (const si of c.stories || []) {
    if (!data.stories[si]) errors.push(`[${lang}] contribution ${c.id} references unknown story ${si}`)
   }
   for (const src of c.sources || []) {
    if (src.file && !/^https?:\/\//i.test(src.file)) {
     if (src.file.includes('..') || path.isAbsolute(src.file) || !src.file.startsWith('contributions/')) {
      errors.push(`[${lang}] contribution ${c.id} unsafe source file path: ${src.file}`)
     } else if (!SAFE_FILE_EXT.test(src.file)) {
      errors.push(`[${lang}] contribution ${c.id} disallowed source file extension: ${src.file}`)
     } else {
      const full = path.join(rootDir, src.file)
      if (!fs.existsSync(full)) errors.push(`[${lang}] contribution ${c.id} missing file on disk: ${src.file}`)
      else if (lang === 'ru') {
       for (const f of scanFile(full)) {
        errors.push(`Contribution file ${src.file} failed privacy scan [${f.type}]: ${f.detail}`)
       }
      }
     }
    }
   }
  }

  for (const [pid, p] of Object.entries(data.people || {})) {
   if (!isOrigin(p.origin)) errors.push(`[${lang}] person ${pid} invalid origin: ${p.origin}`)
   for (const [fk, fv] of Object.entries(p.origins || {})) {
    if (!isOrigin(fv)) errors.push(`[${lang}] person ${pid} invalid origins.${fk}: ${fv}`)
   }
   for (const [fk, cid] of Object.entries(p.addedBy || {})) {
    if (!contribSet.has(cid)) errors.push(`[${lang}] person ${pid} addedBy.${fk} references missing contribution ${cid}`)
   }
   for (const cid of p.contributions || []) {
    if (!contribSet.has(cid)) errors.push(`[${lang}] person ${pid} contributions references missing ${cid}`)
   }
   if ((p.notes || []).length !== (p.noteLinks || []).length) {
    errors.push(`[${lang}] person ${pid} notes/noteLinks length mismatch`)
   }
   for (let i = 0; i < (p.noteLinks || []).length; i++) {
    const link = p.noteLinks[i]
    if (link.length > 4) {
     if (!Array.isArray(link[4]) || !(link[0] & 1)) {
      errors.push(`[${lang}] person ${pid} noteLinks[${i}] invalid family register sources`)
     } else {
      for (const id of link[4]) {
       if (typeof id !== 'string' || !Object.hasOwn(records, id)) errors.push(`[${lang}] person ${pid} noteLinks[${i}] references missing register ${id}`)
      }
     }
    }
    if (JSON.stringify(link[4] || []) !== JSON.stringify(base.people?.[pid]?.noteLinks?.[i]?.[4] || [])) {
     errors.push(`[${lang}] person ${pid} noteLinks[${i}] family registers differ from ru`)
    }
    if (!isOrigin(link[0])) errors.push(`[${lang}] person ${pid} noteLinks[${i}] invalid origin: ${link[0]}`)
    for (const cid of link[3] || []) {
     if (!contribSet.has(cid)) errors.push(`[${lang}] person ${pid} noteLinks[${i}] references missing contribution ${cid}`)
    }
   }
  }

  for (let i = 0; i < (data.edges || []).length; i++) {
   const e = data.edges[i]
   if (!data.people[e.a] || !data.people[e.b]) errors.push(`[${lang}] edge ${i} unknown endpoint ${e.a}->${e.b}`)
   if (!isOrigin(e.origin)) errors.push(`[${lang}] edge ${i} invalid origin: ${e.origin}`)
   for (const ref of e.sources || []) {
    if (/^[cC]\d+$/.test(ref) && !contribSet.has(ref.toUpperCase())) {
     errors.push(`[${lang}] edge ${i} references missing contribution ${ref}`)
    }
   }
  }

  for (const [h, m] of Object.entries(data.media || {})) {
   if (!isOrigin(m.origin)) errors.push(`[${lang}] media ${h} invalid origin: ${m.origin}`)
   if (m.contrib && !contribSet.has(m.contrib)) errors.push(`[${lang}] media ${h} references missing contribution ${m.contrib}`)
   if (lang === 'ru') {
    const imgFile = path.join(rootDir, 'i', `${h}.webp`)
    if (!fs.existsSync(imgFile)) errors.push(`Missing media file on disk: i/${h}.webp`)
   }
  }

  for (let i = 0; i < (data.stories || []).length; i++) {
   const r = data.stories[i]
   if (!isOrigin(r.origin)) errors.push(`[${lang}] story ${i} invalid origin: ${r.origin}`)
   if (r.contrib && !contribSet.has(r.contrib)) errors.push(`[${lang}] story ${i} references missing contribution ${r.contrib}`)
  }
 }

 // 2.7. Knowledge gaps parity & privacy validation (optional window.ARCHIVE.gaps)
 const VALID_GAP_STATUS = new Set(['open', 'closed'])
 const VALID_GAP_BRANCH = new Set(['mother', 'father', 'both'])
 const VALID_GAP_CAT = new Set(['dates', 'kinship', 'identity', 'photo', 'document', 'place', 'story', 'verification'])
 const VALID_GAP_PRI = new Set(['high', 'medium', 'low'])
 const ruGaps = Array.isArray(archivesByLang.ru.gaps) ? archivesByLang.ru.gaps : []
 const ruGapIds = ruGaps.map(g => g.id)
 for (const lang of ['ru', 'en', 'he']) {
  const data = archivesByLang[lang]
  const gaps = Array.isArray(data.gaps) ? data.gaps : []
  const seen = new Set()
  for (const g of gaps) {
   if (!/^G\d+$/.test(g.id || '')) errors.push(`[${lang}] Invalid gap id: ${g.id}`)
   if (seen.has(g.id)) errors.push(`[${lang}] Duplicate gap id: ${g.id}`)
   seen.add(g.id)
   if (!VALID_GAP_STATUS.has(g.status)) errors.push(`[${lang}] Gap ${g.id} invalid status: ${g.status}`)
   if (g.branch != null && !VALID_GAP_BRANCH.has(g.branch)) errors.push(`[${lang}] Gap ${g.id} invalid branch: ${g.branch}`)
   if (!VALID_GAP_CAT.has(g.category)) errors.push(`[${lang}] Gap ${g.id} invalid category: ${g.category}`)
   if (g.priority && !VALID_GAP_PRI.has(g.priority)) errors.push(`[${lang}] Gap ${g.id} invalid priority: ${g.priority}`)
   for (const pid of g.ids || []) if (!data.people[pid]) errors.push(`[${lang}] Gap ${g.id} unknown person ${pid}`)
   for (const h of g.media || []) if (!data.media[h]) errors.push(`[${lang}] Gap ${g.id} unknown media ${h}`)
   for (const d of g.docs || []) if (!data.texts[d]) errors.push(`[${lang}] Gap ${g.id} unknown doc ${d}`)
   if (g.closedBy && !(data.contributions || []).some(c => c.id === g.closedBy)) {
    errors.push(`[${lang}] Gap ${g.id} closedBy unknown contribution ${g.closedBy}`)
   }
   const baseGap = ruGaps[seen.size-1]
   for (const key of ['status','priority','category','ids','media','docs','closedBy','closedDate']) {
    if (JSON.stringify(g[key]) !== JSON.stringify(baseGap?.[key])) errors.push(`[${lang}] Gap ${g.id} mismatched ${key}`)
   }
   if (!g.title?.trim() || !g.question?.trim()) errors.push(`[${lang}] Gap ${g.id} missing question or title`)
   const gText = [g.title, g.question, g.context, g.resolution].filter(Boolean).join('\n---\n')
   if (lang !== 'ru' && /[а-яА-ЯёЁ\u0600-\u06FF\u4E00-\u9FFF]/.test(gText)) errors.push(`[${lang}] Gap ${g.id} untranslated text`)
   for (const f of scanText(gText, `${lang}:gap:${g.id}`)) {
    errors.push(`[${lang}] Gap ${g.id} failed privacy scan [${f.type}]: ${f.detail}`)
   }
  }
  if (lang !== 'ru') {
   const ids = gaps.map(g => g.id)
   if (ids.length !== ruGapIds.length || ids.some((id, i) => id !== ruGapIds[i])) {
    errors.push(`[${lang}] gaps IDs/order do not match ru (${ids.length} vs ${ruGapIds.length})`)
   }
  }
 }

 const MEDIA_NOTES_EDITIONS = [
  { lang: 'ru', file: path.join(rootDir, 'media-notes.js') },
  { lang: 'en', file: path.join(rootDir, 'en', 'media-notes.js') },
  { lang: 'he', file: path.join(rootDir, 'he', 'media-notes.js') },
 ]
 if (MEDIA_NOTES_EDITIONS.every(e => fs.existsSync(e.file))) {
  const mnByLang = {}
  for (const ed of MEDIA_NOTES_EDITIONS) {
   const raw = fs.readFileSync(ed.file, 'utf8').trim()
   if (!raw.startsWith('window.MEDIA_NOTES=') || !raw.endsWith(';')) {
    errors.push(`${ed.file}: expected "window.MEDIA_NOTES=<json>;" format`)
    continue
   }
   mnByLang[ed.lang] = JSON.parse(raw.slice('window.MEDIA_NOTES='.length, -1))
   const baseData = archivesByLang[ed.lang]
   for (const [h, entry] of Object.entries(mnByLang[ed.lang])) {
    if (!baseData.media[h]) errors.push(`[${ed.lang}] media-notes references unknown media ${h}`)
    for (const si of entry.stories || []) {
     if (!baseData.stories[si]) errors.push(`[${ed.lang}] media-notes ${h} references unknown story ${si}`)
    }
    const media = baseData.media[h]
    const sameEdition = mnByLang.ru[h]
    const error = message => errors.push(`[${ed.lang}] ${h} ${message}`)
    for (const key of ['lesson', 'front', 'reverse', 'portraitDetails', 'fullFrame', 'copies', 'companionPages', 'portraitOf', 'unresolved', 'sceneDetail', 'citation', 'diaryEntry']) {
     if (JSON.stringify(entry[key]) !== JSON.stringify(sameEdition?.[key])) error(`${key} differs from ru`)
    }
    if (JSON.stringify(media?.ids) !== JSON.stringify(archivesByLang.ru.media[h]?.ids)) error('profile links differ from ru')
    for (const [key, opposite] of [['front', 'reverse'], ['reverse', 'front']]) {
     if (entry[key] && (entry[key] === h || mnByLang[ed.lang][entry[key]]?.[opposite] !== h)) error(`missing reciprocal ${opposite}`)
    }
    if (entry.fullFrame && (entry.fullFrame === h || !mnByLang[ed.lang][entry.fullFrame]?.portraitDetails?.includes(h))) error('invalid full-frame link')
    for (const detail of entry.portraitDetails || []) {
     if (mnByLang[ed.lang][detail]?.fullFrame !== h) error('missing full-frame link on detail')
    }
    for (const copy of entry.copies || []) {
     if (copy === h || !mnByLang[ed.lang][copy]?.copies?.includes(h)) error('invalid or one-way copy reference')
    }
    for (const page of entry.companionPages || []) {
     if (page === h || !baseData.media[page] || !mnByLang[ed.lang][page]?.companionPages?.includes(h)) error('invalid or one-way companion page')
    }
    if (entry.portraitOf) {
     for (const item of [media, baseData.media[entry.fullFrame]]) {
      if (!item?.ids?.includes(entry.portraitOf) || item.contextIds?.includes(entry.portraitOf)) error('portrait subject absent from crop or source photograph')
     }
    }
    if (entry.unresolved && (entry.portraitOf || media?.ids.some(k => !media.contextIds?.includes(k)))) error('unresolved portrait has a confirmed subject')
    if (media?.albums.includes('hebrew')) {
     if (!Number.isInteger(entry.lesson) || entry.lesson < 1 || entry.lesson > 10 || !entry.originalTranscript || !entry.transcript) error('incomplete notebook lesson')
     if (entry.originalTranscript !== mnByLang.ru[h]?.originalTranscript) error('notebook original differs across languages')
     if (media.year || media.place || !media.contextIds?.includes('M76')) error('notebook exercises must stay separate from biographical dates and places')
    }
    if (entry.citation) {
     const [doc, page, para] = entry.citation
     if (!media?.docs.includes(doc) || !page || !Number.isInteger(para) || para < 0 || !(para < baseData.books[doc]?.n)) error('invalid caption citation')
    }
    const mnText = [entry.desc, entry.transcript, entry.originalTranscript, entry.folder, entry.file].filter(Boolean).join('\n---\n')
    for (const f of scanText(mnText, `${ed.lang}:media-notes:${h}`)) {
     errors.push(`[${ed.lang}] media-notes ${h} failed privacy scan [${f.type}]: ${f.detail}`)
    }
   }
  }
  if (mnByLang.ru && mnByLang.en && mnByLang.he) {
   const ruKeys = Object.keys(mnByLang.ru).sort()
   for (const lang of ['en', 'he']) {
    const lk = Object.keys(mnByLang[lang]).sort()
    if (lk.length !== ruKeys.length || lk.some((k, i) => k !== ruKeys[i])) {
     errors.push(`[${lang}] media-notes keys do not match ru (${lk.length} vs ${ruKeys.length})`)
    }
   }
  }
 }

 // 3. JS syntax check across site scripts
 const jsFiles = [
  'origin.js', 'contribute.js', 'language.js',
  'archive.js', 'main.js', 'sources.js', 'tree.js', 'atlas.js', 'collections.js', 'biography.js',
  'en/archive.js', 'en/main.js', 'en/sources.js', 'en/tree.js', 'en/atlas.js', 'en/collections.js', 'en/biography.js',
  'he/archive.js', 'he/main.js', 'he/sources.js', 'he/tree.js', 'he/atlas.js', 'he/collections.js', 'he/biography.js',
 ]
 for (const rel of jsFiles) {
  const full = path.join(rootDir, rel)
  if (!fs.existsSync(full)) {
   errors.push(`Missing script: ${rel}`)
   continue
  }
  try {
   new vm.Script(fs.readFileSync(full, 'utf8'), { filename: rel })
  } catch (err) {
   errors.push(`Syntax error in ${rel}: ${err.message}`)
  }
 }

 return { errors, warnings }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 const archives = {}
 for (const ed of EDITIONS) {
  archives[ed.lang] = loadArchive(ed.file)
 }
 const { errors, warnings } = validateArchives(archives, ROOT)
 for (const w of warnings) console.warn('WARN:', w)
 if (errors.length) {
  for (const e of errors) console.error('ERROR:', e)
  console.error(`\nValidation FAILED with ${errors.length} error(s).`)
  process.exit(1)
 }
 const contribCount = (archives.ru.contributions || []).length
 console.log(
  `Validation PASSED: ${Object.keys(archives.ru.people).length} people, ` +
  `${archives.ru.edges.length} edges, ${Object.keys(archives.ru.media).length} media, ` +
  `${archives.ru.stories.length} stories, ${contribCount} contributions across RU/EN/HE.`
 )
}
