#!/usr/bin/env node
// Academy v2 prose guard.
// Why: lessons 3-12 may get simpler TEXT only. Exercises, animations, scripts,
// styles, SVGs, numbers and ids must stay byte-identical. This guard proves it:
// prose containers collapse into a placeholder, then everything else is compared
// byte for byte. No dependencies; pure functions are exported for tests.
//
// CLI: node scripts/academy-prose-guard.mjs <before.html> <after.html>
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const VOID = new Set(['br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'wbr'])
const FROZEN_CLASSES = new Set(['ex', 'calc', 'chat', 'chatsim'])
const FORBIDDEN = /\b(Simulation|Scenario|Score|Training|Test)\b|simulyatsiya|\btest\b/i

// Approved wording fixes (product rule: the UI never reveals it is a simulation,
// so Simulation/Scenario/Score/Training/Test and their Uzbek forms may not show).
// Each pair is [exact text in the 3f9c018 original, exact approved replacement].
// compare() applies them to the BEFORE html only, so every other byte of the
// lesson stays frozen. Each pair must occur in the original, or the guard fails
// (a stale entry would silently widen what is allowed).
export const WORDING_FIXES = {
  '03': [
    ["HOS simulyatori: driverning", "HOS mashqi: driverning"],
    ["HOS simulyatorida eng", "HOS mashqida eng"],
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '04': [
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '05': [
    ["Bozor simulyatori", "Bozor mashqi"],
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '06': [
    ["Filtr simulyatori", "Filtr mashqi"],
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '07': [
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '08': [
    ["<span class=\"lbl\">Simulyator</span>", "<span class=\"lbl\">Mashq</span>"],
    ["Simulyatordagi broker", "Mashqdagi broker"],
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '09': [
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '10': [
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '11': [
    ["yakuniy simulyatsiya va imtihon", "yakuniy amaliyot va imtihon"],
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
  '12': [
    ["<title>Yakuniy simulyatsiya</title>", "<title>Yakuniy amaliyot</title>"],
    ["12-dars · Yakuniy simulyatsiya", "12-dars · Yakuniy amaliyot"],
    ["<span class=\"lbl\">Kun simulyatsiyasi</span>", "<span class=\"lbl\">Kun amaliyoti</span>"],
    ["<h1 id=\"h1\">Yakuniy simulyatsiya va imtihon</h1>", "<h1 id=\"h1\">Yakuniy amaliyot va imtihon</h1>"],
    ["[\"Simulyatsiya\",\"sim\",12]", "[\"Amaliyot\",\"sim\",12]"],
    ["[\"Test A\",\"exa\",10]", "[\"Savollar A\",\"exa\",10]"],
    ["[\"Test B\",\"exb\",10]", "[\"Savollar B\",\"exb\",10]"],
    ["Yakuniy test: ", "Yakuniy savollar: "],
  ],
}

const LEARN_RE = /<!-- v2:learn -->[\s\S]*?<!-- \/v2:learn -->/g
const REMEMBER_RE = /<!-- v2:remember -->[\s\S]*?<!-- \/v2:remember -->/g

export function stripV2Blocks(html) {
  return html.replace(LEARN_RE, '').replace(REMEMBER_RE, '')
}

// Raw token stream: comment | block (script/style/svg) | tag | text
export function tokenize(html) {
  const re = /<!--[\s\S]*?-->|<(script|style|svg)\b[\s\S]*?<\/\1\s*>|<\/?[a-zA-Z][^>]*>|[^<]+|</g
  const tokens = []
  let m
  while ((m = re.exec(html))) {
    const raw = m[0]
    let type = 'text'
    if (raw.startsWith('<!--')) type = 'comment'
    else if (m[1]) type = 'block'
    else if (/^<\/?[a-zA-Z]/.test(raw)) type = 'tag'
    tokens.push({ type, raw, block: m[1] || null })
  }
  return tokens
}

function parseTag(raw) {
  const close = raw.startsWith('</')
  const name = (raw.match(/^<\/?([a-zA-Z0-9]+)/) || [])[1].toLowerCase()
  const cls = (raw.match(/\sclass="([^"]*)"/) || [])[1] || ''
  return { close, name, classes: cls.split(/\s+/).filter(Boolean), raw }
}

// The prose containers named in the plan (class names verified against lessons 3-12).
function isProseRoot(el, anc) {
  const has = (c) => el.classes.includes(c)
  if (anc.some((a) => FROZEN_CLASSES.has(a.name) || a.classes.some((c) => FROZEN_CLASSES.has(c)) || a.name === 'form')) return false
  if (el.classes.some((c) => FROZEN_CLASSES.has(c)) || el.name === 'form') return false
  if (['lead', 'prose', 'callout', 'ask', 'approx', 'trap', 'story-cost', 'rule'].some(has)) return true
  if (has('c') && anc.some((a) => a.classes.includes('tl'))) return true
  if (el.name === 'li' && anc.some((a) => a.classes.includes('task'))) return true
  if (el.name === 'p' && anc.some((a) => a.name === 'footer' && a.classes.includes('foot'))) return true
  if (el.name === 'h2' && anc.some((a) => a.classes.includes('sign'))) return true
  return false
}

// Inline/paragraph tags that may be reshaped inside a prose container.
function isCollapsible(t) {
  const { name, classes } = t
  if (['b', 'strong', 'i', 'em', 'br', 'p'].includes(name)) return true
  if (name === 'span') return classes.length === 0 || classes.every((c) => ['mono', 'lbl', 'who'].includes(c))
  if (name === 'a') return true
  return false
}

const numRe = /\d+/g

export function normalize(html) {
  const tokens = tokenize(html)
  const out = []
  const blocks = []
  const links = []
  const numbers = []
  const trNumbers = []
  const proseTexts = []
  const stack = []
  let rootIdx = -1
  let pending = false
  const flush = () => {
    if (pending) out.push('§')
    pending = false
  }
  for (const tok of tokens) {
    const inProse = rootIdx >= 0
    if (tok.type === 'block') {
      flush()
      out.push(tok.raw)
      blocks.push(tok.raw)
    } else if (tok.type === 'comment') {
      flush()
      out.push(tok.raw)
    } else if (tok.type === 'text') {
      if (!inProse) out.push(tok.raw)
      else if (tok.raw.trim()) {
        pending = true
        proseTexts.push(tok.raw)
        const inTr = stack.some((s) => s.tr)
        for (const n of tok.raw.match(numRe) || []) (inTr ? trNumbers : numbers).push(n)
      }
    } else {
      const t = parseTag(tok.raw)
      if (!t.close) {
        const el = { ...t, collapsed: false, tr: false, root: false }
        if (inProse && isCollapsible(t)) {
          el.collapsed = true
          if (t.name === 'i' && t.classes.includes('tr')) el.tr = true
          if (t.name === 'a' && !/\sdata-gl=/.test(t.raw)) links.push(t.raw)
        } else {
          flush()
          out.push(t.raw)
          if (!inProse && isProseRoot(t, stack)) {
            el.root = true
            rootIdx = stack.length
          }
        }
        if (!VOID.has(t.name) && !/\/>$/.test(t.raw)) stack.push(el)
      } else {
        let i = stack.length - 1
        while (i >= 0 && stack[i].name !== t.name) i--
        if (i < 0) {
          flush()
          out.push(t.raw)
          continue
        }
        const el = stack[i]
        stack.length = i
        if (el.collapsed) continue
        flush()
        out.push(t.raw)
        if (el.root) rootIdx = -1
      }
    }
  }
  flush()
  return { skeleton: out.join(''), blocks, links, numbers, trNumbers, proseText: proseTexts.join(' ') }
}

function multiset(a) {
  const m = new Map()
  for (const x of a) m.set(x, (m.get(x) || 0) + 1)
  return m
}

function diffMultiset(a, b) {
  const ma = multiset(a)
  const mb = multiset(b)
  const diff = []
  for (const k of new Set([...ma.keys(), ...mb.keys()])) {
    const x = ma.get(k) || 0
    const y = mb.get(k) || 0
    if (x !== y) diff.push(`${k}: before ${x}, after ${y}`)
  }
  return diff
}

function firstDiff(a, b) {
  const n = Math.min(a.length, b.length)
  let i = 0
  while (i < n && a[i] === b[i]) i++
  const ctx = (s) => JSON.stringify(s.slice(Math.max(0, i - 60), i + 80))
  return `at ${i}: before ${ctx(a)} | after ${ctx(b)}`
}

// Contract check of the two authored blocks (plan: "Glossary snippet contract").
export function checkV2Blocks(afterHtml, lessonNo) {
  const errors = []
  const learn = afterHtml.match(LEARN_RE) || []
  const remember = afterHtml.match(REMEMBER_RE) || []
  if (learn.length !== 1) errors.push(`expected 1 v2:learn block, found ${learn.length}`)
  else {
    const li = (learn[0].match(/<li>/g) || []).length
    if (li !== 3) errors.push(`v2:learn must have 3 <li>, found ${li}`)
    if (!learn[0].includes('<span class="lbl">Bugun nimani bilib olasiz</span>')) errors.push('v2:learn label missing')
  }
  if (remember.length !== 1) errors.push(`expected 1 v2:remember block, found ${remember.length}`)
  else {
    const r = remember[0]
    const n = (r.match(/<a data-gl="/g) || []).length
    if (n < 3 || n > 5) errors.push(`v2:remember must have 3-5 terms, found ${n}`)
    if (!r.includes(`<div class="lg-box" data-lesson="${lessonNo}"></div>`)) errors.push('lg-box data-lesson mismatch')
    for (const m of r.matchAll(/<a data-gl="([^"]+)" href="([^"]+)"/g)) {
      if (!/^[a-z0-9-]+$/.test(m[1])) errors.push(`bad slug ${m[1]}`)
      if (m[2] !== `/academy/glossary#term-${m[1]}`) errors.push(`bad href for ${m[1]}`)
    }
  }
  for (const b of [...learn, ...remember]) {
    const text = b.replace(/<[^>]*>/g, ' ')
    if (FORBIDDEN.test(text)) errors.push(`forbidden word in authored block: ${text.match(FORBIDDEN)[0]}`)
  }
  return errors
}

export function applyWordingFixes(beforeHtml, fixes) {
  const errors = []
  let html = beforeHtml
  for (const [from, to] of fixes) {
    if (!html.includes(from)) errors.push(`approved wording fix not found in original: ${JSON.stringify(from)}`)
    else html = html.split(from).join(to)
  }
  return { html, errors }
}

export function compare(beforeHtml, afterHtml, opts = {}) {
  const errors = []
  const fixes = opts.wordingFixes ?? (opts.lessonNo != null ? WORDING_FIXES[String(opts.lessonNo).padStart(2, '0')] : null) ?? []
  const fixed = applyWordingFixes(beforeHtml, fixes)
  errors.push(...fixed.errors)
  beforeHtml = fixed.html
  const a = normalize(stripV2Blocks(beforeHtml))
  const b = normalize(stripV2Blocks(afterHtml))
  if (a.skeleton !== b.skeleton) errors.push(`skeleton differs ${firstDiff(a.skeleton, b.skeleton)}`)
  if (a.blocks.length !== b.blocks.length) errors.push(`script/style/svg block count ${a.blocks.length} -> ${b.blocks.length}`)
  else a.blocks.forEach((x, i) => { if (x !== b.blocks[i]) errors.push(`script/style/svg block #${i} differs`) })
  const nd = diffMultiset(a.numbers, b.numbers)
  if (nd.length) errors.push(`prose numbers changed: ${nd.join('; ')}`)
  const seen = new Set([...a.numbers, ...a.trNumbers])
  const extra = [...new Set(b.trNumbers)].filter((n) => !seen.has(n))
  if (extra.length) errors.push(`translation introduces numbers not in the original: ${extra.join(', ')}`)
  if (a.links.join('\n') !== b.links.join('\n')) errors.push('links in prose changed')
  const fw = b.proseText.match(FORBIDDEN)
  const fwBefore = a.proseText.match(FORBIDDEN)
  if (fw && !fwBefore) errors.push(`forbidden word in prose: ${fw[0]}`)
  if (opts.lessonNo != null && opts.checkBlocks !== false) errors.push(...checkV2Blocks(afterHtml, opts.lessonNo))
  return { ok: errors.length === 0, errors, stats: { numbers: b.numbers.length, trNumbers: b.trNumbers.length } }
}

// CLI
if (process.argv[1] && basename(process.argv[1]) === 'academy-prose-guard.mjs') {
  const [, , beforePath, afterPath] = process.argv
  if (!beforePath || !afterPath) {
    console.error('usage: node scripts/academy-prose-guard.mjs <before.html> <after.html>')
    process.exit(2)
  }
  const m = basename(afterPath).match(/lesson-(\d+)/)
  const res = compare(readFileSync(beforePath, 'utf8'), readFileSync(afterPath, 'utf8'), { lessonNo: m ? Number(m[1]) : null })
  console.log(`${basename(afterPath)}: ${res.ok ? 'OK' : 'FAIL'}  (prose numbers ${res.stats.numbers}, translation numbers ${res.stats.trNumbers})`)
  for (const e of res.errors) console.log('  - ' + e)
  process.exit(res.ok ? 0 : 1)
}
