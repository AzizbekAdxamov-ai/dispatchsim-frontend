import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build, SRC_PATH, APP_OUT, COURSE_OUT } from '../scripts/build-glossary.mjs'
import { GLOSSARY } from '../src/data/glossary.js'
import { filterGlossary, normalize, termAnchor } from '../src/data/glossarySearch.js'

const out = build(JSON.parse(readFileSync(SRC_PATH, 'utf8')))

test('generated files are up to date', () => {
  assert.equal(readFileSync(APP_OUT, 'utf8'), out.app)
  assert.equal(readFileSync(COURSE_OUT, 'utf8'), out.course)
})

test('131 entries with unique slugs', () => {
  assert.equal(GLOSSARY.length, 131)
  assert.equal(new Set(GLOSSARY.map((e) => e.slug)).size, 131)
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
  assert.equal(filterGlossary(GLOSSARY, {}).length, 131)
  assert.equal(termAnchor('x-y'), 'term-x-y')
})
