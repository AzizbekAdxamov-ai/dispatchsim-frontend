// Academy v2 prose guard (scripts/academy-prose-guard.mjs).
//
// Kills: a text-simplification pass that quietly changes an exercise, a script,
// an SVG, an id/data-* attribute or a number. Part 1 proves the guard itself on
// small fixtures; part 2 compares lessons 3-12 with the pre-v2 originals
// (git commit 3f9c018) and is skipped when that git object is not available.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { compare, normalize, stripV2Blocks, WORDING_FIXES } from '../scripts/academy-prose-guard.mjs'

const BASE = '3f9c018'
const page = (body, script = 'var a=1') =>
  `<main><section class="sec"><p class="prose">${body}</p><div class="card ex"><h3>Mashq 5</h3><button id="go">Go</button></div></section><script>${script}</script></main>`
const opts = { checkBlocks: false }

test('guard: prose rewording with the same numbers passes', () => {
  const a = page('Driver 11 soat haydaydi. <b>Limit</b> tugadi.')
  const b = page('Limit tugadi. Driver 11 soat haydaydi.<br><br>Yangi paragraf.')
  assert.equal(compare(a, b, opts).ok, true)
})

test('guard: changed number, exercise text, script and attribute all fail', () => {
  const a = page('Driver 11 soat haydaydi.')
  assert.equal(compare(a, page('Driver 12 soat haydaydi.'), opts).ok, false)
  assert.equal(compare(a, a.replace('Mashq 5', 'Mashq 6'), opts).ok, false)
  assert.equal(compare(a, a.replace('var a=1', 'var a=2'), opts).ok, false)
  assert.equal(compare(a, a.replace('id="go"', 'id="stop"'), opts).ok, false)
  assert.equal(compare(a, a.replace('</section>', '<div>x</div></section>'), opts).ok, false)
})

test('guard: text inside .ex stays frozen even if it looks like prose', () => {
  const a = '<div class="card ex"><div class="callout">Salom 3</div></div>'
  assert.equal(compare(a, a.replace('Salom', 'Hello'), opts).ok, false)
})

test('guard: translations may repeat numbers from the original, nothing new', () => {
  const a = page('Receiver closes at 7.')
  assert.equal(compare(a, page('Receiver closes at 7.<br><i class="tr">Soat 7 da yopiladi.</i>'), opts).ok, true)
  assert.equal(compare(a, page('Receiver closes at 7.<br><i class="tr">Soat 9 da yopiladi.</i>'), opts).ok, false)
})

test('guard: v2:learn / v2:remember blocks are ignored, their contract is checked', () => {
  const a = page('Matn 1.')
  const learn = '<!-- v2:learn --><div class="callout lg-learn"><span class="lbl">Bugun nimani bilib olasiz</span><ul><li>a</li><li>b</li><li>c</li></ul></div><!-- /v2:learn -->'
  const rem = (n) =>
    `<!-- v2:remember --><div class="callout lg-remember"><p><a data-gl="hos" href="/academy/glossary#term-hos" target="_top">HOS</a> · <a data-gl="eld" href="/academy/glossary#term-eld" target="_top">ELD</a> · <a data-gl="load" href="/academy/glossary#term-load" target="_top">Load</a></p></div><div class="lg-box" data-lesson="${n}"></div><!-- /v2:remember -->`
  const b = a.replace('<section class="sec">', '<section class="sec">' + learn).replace('</section>', rem(3) + '</section>')
  assert.equal(stripV2Blocks(b), a)
  assert.equal(compare(a, b, { lessonNo: 3, wordingFixes: [] }).ok, true)
  assert.equal(compare(a, b, { lessonNo: 4, wordingFixes: [] }).ok, false)
  assert.equal(compare(a, a, { lessonNo: 3, wordingFixes: [] }).ok, false)
})

test('guard: forbidden words in new prose are rejected', () => {
  const a = page('Matn.')
  assert.equal(compare(a, page('Final test.'), opts).ok, false)
  assert.equal(compare(a, page('Yakuniy simulyatsiya.'), opts).ok, false)
})

test('normalize: nested inline tags and paragraphs collapse to one placeholder', () => {
  const n = normalize('<div class="prose"><p>a <b>b</b></p><p>c</p></div>')
  assert.equal(n.skeleton, '<div class="prose">\u00a7</div>')
})

test('guard: approved wording fix is applied to the original; an unlisted change still fails', () => {
  const a = page('Matn.').replace('Mashq 5', 'Bozor simulyatori')
  const fixes = [['Bozor simulyatori', 'Bozor mashqi']]
  const good = a.replace('Bozor simulyatori', 'Bozor mashqi')
  assert.equal(compare(a, good, { ...opts, wordingFixes: fixes }).ok, true)
  assert.equal(compare(a, good, opts).ok, false, 'without the allow-list the change fails')
  const other = a.replace('Bozor simulyatori', 'Bozor tahlili')
  assert.equal(compare(a, other, { ...opts, wordingFixes: fixes }).ok, false, 'a different wording is not allowed')
  assert.equal(compare(a, a, { ...opts, wordingFixes: fixes }).ok, false, 'the fix is mandatory, old wording fails')
  assert.equal(compare(a, good, { ...opts, wordingFixes: [['yo‘q matn', 'x']] }).ok, false, 'stale entry fails')
})

test('guard: the real allow-list is keyed by lesson 03-12 and is actually used', () => {
  assert.deepEqual(Object.keys(WORDING_FIXES).sort(), ['03', '04', '05', '06', '07', '08', '09', '10', '11', '12'])
  const before = original('05')
  if (!before) return
  const after = readFileSync(new URL('../public/course/lesson-05.html', import.meta.url), 'utf8')
  assert.equal(compare(before, after, { lessonNo: 5 }).ok, true)
  assert.equal(compare(before, after, { lessonNo: 5, wordingFixes: [] }).ok, false, 'fails without the allow-list')
  assert.equal(compare(before, after.replace('Bozor mashqi', 'Bozor tahlili'), { lessonNo: 5 }).ok, false)
})

function original(n) {
  try {
    return execFileSync('git', ['show', `${BASE}:public/course/lesson-${n}.html`], {
      cwd: new URL('..', import.meta.url),
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return null
  }
}

for (let i = 3; i <= 12; i++) {
  const n = String(i).padStart(2, '0')
  const before = original(n)
  test(`lessons: lesson-${n} only changed in prose`, { skip: before ? false : `git object ${BASE} not available` }, () => {
    const after = readFileSync(new URL(`../public/course/lesson-${n}.html`, import.meta.url), 'utf8')
    const res = compare(before, after, { lessonNo: i })
    assert.deepEqual(res.errors, [])
  })
}
