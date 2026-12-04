import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { GLOSSARY } from '../src/data/glossary.js'

const shared = new URL('../public/course/shared/', import.meta.url)
const course = new URL('../public/course/', import.meta.url)

test('shared glossary files use no literal colours', () => {
  for (const f of ['glossary.js', 'glossary.css']) {
    const t = readFileSync(new URL(f, shared), 'utf8')
    assert.doesNotMatch(t, /#[0-9a-fA-F]{3,8}\b/, f)
    assert.doesNotMatch(t, /rgba?\(|hsla?\(/, f)
  }
})

test('every data-gl slug in the lessons exists in the glossary', () => {
  const slugs = new Set(GLOSSARY.map((e) => e.slug))
  for (const f of readdirSync(course).filter((n) => /^lesson-.*\.html$/.test(n))) {
    const html = readFileSync(new URL(f, course), 'utf8')
    for (const m of html.matchAll(/data-gl="([^"]*)"/g)) {
      assert.ok(slugs.has(m[1]), `${f}: unknown slug ${m[1]}`)
    }
  }
})

// ---- glossary.js click mode handling (node:vm, fake DOM) ----
import vm from 'node:vm'

function runGlossary(classes) {
  let click = null
  const posted = []
  const set = new Set(classes)
  const ctx = {
    document: {
      readyState: 'complete',
      documentElement: { classList: { contains: (c) => set.has(c) } },
      addEventListener: (t, fn) => { if (t === 'click') click = fn },
      querySelectorAll: () => [],
    },
    window: { DS_GLOSSARY: [] },
    location: { origin: 'https://app.test' },
    parent: { postMessage: (m, o) => posted.push([m, o]) },
  }
  vm.runInNewContext(readFileSync(new URL('glossary.js', shared), 'utf8'), ctx)
  const a = { target: '', rel: '', getAttribute: () => 'rate-con' }
  let prevented = false
  const ev = {
    target: { closest: () => a },
    preventDefault: () => { prevented = true },
  }
  click(ev)
  return { a, posted, prevented }
}

test('glossary click: ds-embed + ds-present opens a new tab, no preventDefault', () => {
  const r = runGlossary(['ds-embed', 'ds-present'])
  assert.equal(r.prevented, false)
  assert.equal(r.a.target, '_blank')
  assert.equal(r.a.rel, 'noopener')
  assert.equal(r.posted.length, 0)
})

test('glossary click: ds-present only opens a new tab', () => {
  const r = runGlossary(['ds-present'])
  assert.equal(r.prevented, false)
  assert.equal(r.a.target, '_blank')
})

test('glossary click: ds-embed only posts to parent with location.origin', () => {
  const r = runGlossary(['ds-embed'])
  assert.equal(r.prevented, true)
  assert.deepEqual(JSON.parse(JSON.stringify(r.posted)), [[{ type: 'ds-glossary', slug: 'rate-con' }, 'https://app.test']])
})

test('glossary click: standalone targets _top', () => {
  const r = runGlossary([])
  assert.equal(r.prevented, false)
  assert.equal(r.a.target, '_top')
  assert.equal(r.posted.length, 0)
})
