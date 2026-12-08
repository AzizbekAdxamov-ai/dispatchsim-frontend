// Lesson 0 v3 (public/course/lesson-00.html): three EXITs, the user-approved US map block, 8-question quiz.
//
// Kills: a section reordered or lost; the approved map script edited (hash), or no longer wrapped in its own
// scope; an external request sneaking in; forbidden wording (simulation/scenario/score/training/test/demo) in
// visible text or quiz strings; the quiz shrinking; the next-lesson button or its class-mode hide rule lost;
// straight apostrophes back in the story text and quiz strings.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const html = readFileSync(new URL('../public/course/lesson-00.html', import.meta.url), 'utf8')

// sha256 of demo lines 92-181 (output/academy-v2/lesson-00-xarita-demo.html), the approved map script.
const MAP_JS_SHA256 = 'e4851bcc67d92bb3b98939776c4fec8695ca1d2c082bbb02509827130d6a334d'
const OPEN = '<script>/* Lesson 0 map block */(function(){\n'
const CLOSE = '\n})()</script>'

function mapScript() {
  const a = html.indexOf(OPEN)
  assert.ok(a >= 0, 'map script wrapper missing')
  const start = a + OPEN.length
  const end = html.indexOf(CLOSE, start)
  assert.ok(end > start, 'map script closing missing')
  return html.slice(start, end)
}

function sectionBody(id) {
  const start = html.indexOf(`id="${id}"`)
  assert.ok(start >= 0, id)
  const end = html.indexOf('</section>\n\n  <section', start)
  return html.slice(start, end > 0 ? end : undefined)
}

function qz() {
  const a = html.indexOf('  var QZ=[')
  const b = html.indexOf('\n  ];', a)
  assert.ok(a >= 0 && b > a, 'QZ missing')
  return new Function(`${html.slice(a, b + 5).replace('var QZ=', 'return ')}`)()
}

test('sections s-story, s-map, s-quiz appear in that order', () => {
  const i = ['s-story', 's-map', 's-quiz'].map((id) => html.indexOf(`id="${id}"`))
  assert.ok(i.every((x) => x > 0))
  assert.ok(i[0] < i[1] && i[1] < i[2])
  assert.match(html, /var SECS=\["story","map","quiz"\]/)
  assert.ok(html.includes('id="progNum">0/3<'))
})

test('the map script is byte-identical to the approved demo and wrapped in its own function', () => {
  const js = mapScript()
  assert.equal(createHash('sha256').update(js).digest('hex'), MAP_JS_SHA256)
  assert.ok(js.indexOf('const M=') >= 0)
  assert.ok(OPEN.endsWith('(function(){\n') && html.indexOf('(function(){\nconst M=') > 0)
  assert.ok(html.indexOf(OPEN) < html.indexOf('  "use strict";'), 'map script runs before the main script')
})

test('no external URLs', () => {
  const noNs = html.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')
  assert.equal(/(?:src|href)\s*=\s*["']?\s*(?:https?:)?\/\//i.test(noNs), false)
  assert.equal(/url\(\s*["']?\s*https?:/i.test(noNs), false)
  assert.equal(/@import/i.test(noNs), false)
})

const FORBIDDEN = /\b(simulation|scenario|score|training|test|demo)\b/i

test('visible text has none of the forbidden words', () => {
  const text = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|title)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
  assert.equal(FORBIDDEN.exec(text), null)
  for (const q of qz()) assert.equal(FORBIDDEN.test(JSON.stringify(q)), false, q[0])
})

test('the quiz has 8 questions, each with a valid answer index and an explanation', () => {
  const Q = qz()
  assert.equal(Q.length, 8)
  for (const [q, opts, idx, why] of Q) {
    assert.ok(q && opts.length >= 2 && idx >= 0 && idx < opts.length && why, q)
  }
})

test('next-lesson button points to lesson 1 and is hidden in class mode', () => {
  assert.ok(html.includes('class="btn next-lesson" href="/academy/lesson/1"'))
  assert.ok(html.includes('html.ds-present .next-lesson{display:none}'))
})

test('story text and quiz strings use typographic apostrophes after letters', () => {
  const story = sectionBody('s-story')
  assert.equal(/[oOgG]'/.test(story), false)
  assert.equal(/[A-Za-z0-9>]'[A-Za-z]/.test(story), false)
  for (const q of qz()) assert.equal(/[A-Za-z0-9]'[A-Za-z]/.test(JSON.stringify(q)), false, q[0])
})

test('the Dispatcher/Updater table shows its first-cell label when stacked', () => {
  assert.ok(html.includes('<div class="v2-tbl two">'))
  assert.ok(html.includes('.v2-tbl.two td:first-child::before{display:block}'))
})

// Kills: the lesson's light-theme ink leaking into the dark map demo cards (tables, truck cards, info/hud panels
// ignored inherited color). Full WCAG sweep: output/playwright/l0map-contrast-check.cjs.
test('map block binds dark-card text colors to the demo variables', () => {
  assert.match(html, /\.l0map \.card,\.l0map \.clk,\.l0map \.exit,\.l0map \.info,\.l0map \.hud,\.l0map \.tk\{--txt:var\(--m-txt\);--mut:var\(--m-mut\);color:var\(--txt\)\}/)
  assert.match(html, /\.l0map :is\(\.card,\.clk,\.info,\.hud,\.tk\) :is\(table,thead,tbody,tr,td,h3,h4,label,li\)\{color:inherit\}/)
  assert.match(html, /\.l0map #map2 text\[fill="#fff"\]:not\(\[stroke\]\)\{stroke:var\(--m-bg\)/)
})
