import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build, SRC_PATH, APP_OUT, COURSE_OUT } from '../scripts/build-glossary.mjs'
import { GLOSSARY, GLOSSARY_SECTIONS } from '../src/data/glossary.js'
import { filterGlossary, normalize, termAnchor } from '../src/data/glossarySearch.js'

const out = build(JSON.parse(readFileSync(SRC_PATH, 'utf8')))

test('generated files are up to date', () => {
  assert.equal(readFileSync(APP_OUT, 'utf8'), out.app)
  assert.equal(readFileSync(COURSE_OUT, 'utf8'), out.course)
})

test('141 entries with unique slugs', () => {
  assert.equal(GLOSSARY.length, 141)
  assert.equal(new Set(GLOSSARY.map((e) => e.slug)).size, 141)
})

test('CSA score is shown as CSA rating', () => {
  const e = GLOSSARY.find((x) => x.slug === 'csa-rating')
  assert.equal(e.term, 'CSA rating')
  assert.equal(e.exampleEn, 'Our CSA rating is clean.')
})

test('filter: english, uzbek, apostrophes, lesson, section', () => {
  assert.ok(filterGlossary(GLOSSARY, { q: 'shipper' }).some((e) => e.slug === 'shipper'))
  const uz = filterGlossary(GLOSSARY, { q: 'jo‘natuvchi' })
  assert.deepEqual(uz.map((e) => e.slug), filterGlossary(GLOSSARY, { q: "jo'natuvchi" }).map((e) => e.slug))
  assert.equal(normalize('Joʻna’tuv`chi'), 'jonatuvchi')
  assert.ok(uz.some((e) => e.slug === 'shipper'))
  assert.ok(filterGlossary(GLOSSARY, { lesson: 0 }).every((e) => e.lesson === 0))
  assert.ok(filterGlossary(GLOSSARY, { section: 'HOS' }).every((e) => e.section === 'HOS'))
  assert.equal(filterGlossary(GLOSSARY, { q: 'zzzzqq' }).length, 0)
  assert.equal(filterGlossary(GLOSSARY, {}).length, 141)
  assert.equal(termAnchor('x-y'), 'term-x-y')
})

const GEO_SLUGS = ['state-abbreviation', 'time-zone', 'et-ct-mt-pt', 'dst', 'interstate', 'mile-marker', 'exit', 'chain-law', 'solo-team', 'loaded-miles']

test('the Geografiya filter returns exactly the 10 geography terms', () => {
  // kills: a new term filed under the wrong section, or the section missing from the filter chips
  assert.ok(GLOSSARY_SECTIONS.includes('Geografiya'))
  assert.equal(GLOSSARY_SECTIONS.length, 9)
  const geo = filterGlossary(GLOSSARY, { section: 'Geografiya' })
  assert.equal(geo.length, 10)
  assert.deepEqual(geo.map((e) => e.slug).sort(), [...GEO_SLUGS].sort())
})

test('the lesson 0 glossary box includes the new geography terms', () => {
  // kills: new terms assigned to a later lesson, so lesson 0 never links them
  const l0 = new Set(filterGlossary(GLOSSARY, { lesson: 0 }).map((e) => e.slug))
  for (const s of GEO_SLUGS) assert.ok(l0.has(s), s)
})
