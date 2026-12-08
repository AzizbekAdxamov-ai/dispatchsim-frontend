// The lesson list, the server's checkpoint keys and the lesson pages must say
// the same thing: a lesson page that records a key the server drops, or a list
// entry that no page backs, loses student progress silently.
//
// Kills: lesson 0 sent to the server (it has no row there); a lesson whose
// exits differ from the backend's LESSON_EXITS; a lesson page whose SECS
// differ from the list; a tracked total that counts the intro.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ACADEMY_LESSONS, TRACKED_LESSONS, EXITS_PER_LESSON, LESSON_COUNT, lessonByNo, lessonFile } from '../src/data/academyLessons.js'

// Copy of backend/src/constants/academyLessons.js LESSON_EXITS (lessons 1..12 only).
const BACKEND_LESSON_EXITS = {
  1: ['story', 'roles', 'life', 'case', 'talk', 'quiz', 'app'],
  2: ['story', 'types', 'weight', 'haul', 'talk', 'quiz', 'app'],
  3: ['story', 'hos', 'eld', 'plan', 'insp', 'talk', 'app'],
  4: ['story', 'pm', 'break', 'fuel', 'insp', 'talk', 'app'],
  5: ['story', 'spot', 'lane', 'broker', 'price', 'talk', 'app'],
  6: ['story', 'board', 'rate', 'search', 'safe', 'talk', 'app'],
  7: ['story', 'cost', 'load', 'week', 'floor', 'talk', 'app'],
  8: ['story', 'nums', 'lang', 'sim', 'pos', 'talk', 'app'],
  9: ['story', 'flow', 'rc', 'day', 'pay', 'talk', 'app'],
  10: ['story', 'trip', 'chain', 'zone', 'hos', 'talk', 'app'],
  11: ['story', 'break', 'late', 'cancel', 'hard', 'talk', 'app'],
  12: ['story', 'sim', 'exa', 'exb', 'calc', 'talk', 'app'],
}

test('13 lessons with unique numbers 0..12', () => {
  // kills: a duplicated or skipped lesson number
  assert.deepEqual(ACADEMY_LESSONS.map((l) => l.no), Array.from({ length: 13 }, (_, i) => i))
  assert.equal(new Set(ACADEMY_LESSONS.map((l) => l.no)).size, 13)
})

test('lesson 0 is the untracked intro with its own three checkpoints', () => {
  // kills: lesson 0 becoming tracked (the server answers 400 for lessonNo 0)
  const l0 = lessonByNo(0)
  assert.equal(l0.tracked, false)
  assert.equal(l0.week, 0)
  assert.equal(l0.minutes, 40)
  assert.deepEqual(l0.exits, ['story', 'map', 'quiz'])
})

test('lessons 1..12 are tracked and their exits match the backend', () => {
  // kills: an exit key renamed on one side only
  assert.equal(TRACKED_LESSONS.length, LESSON_COUNT)
  for (const l of TRACKED_LESSONS) {
    assert.equal(l.tracked, true, `lesson ${l.no}`)
    assert.equal(l.exits.length, EXITS_PER_LESSON, `lesson ${l.no}`)
    assert.deepEqual(l.exits, BACKEND_LESSON_EXITS[l.no], `lesson ${l.no}`)
  }
  assert.deepEqual(TRACKED_LESSONS.map((l) => l.no), Array.from({ length: 12 }, (_, i) => i + 1))
})

test('every lesson page lists exactly the exits of its entry in SECS', () => {
  // kills: a page that records other keys than the list (and the server) expect
  for (const l of ACADEMY_LESSONS) {
    const file = new URL(`../public${lessonFile(l.no)}`, import.meta.url)
    const html = readFileSync(file, 'utf8')
    const m = /var SECS=(\[[^\]]*\])/.exec(html)
    assert.ok(m, `lesson ${l.no}: SECS`)
    assert.deepEqual(JSON.parse(m[1]), l.exits, `lesson ${l.no}: SECS`)
  }
})

test('the lesson page keys use the lesson number in their storage prefix', () => {
  // kills: a page copied from another lesson that still writes ds-l1-*
  for (const l of ACADEMY_LESSONS) {
    const html = readFileSync(new URL(`../public${lessonFile(l.no)}`, import.meta.url), 'utf8')
    assert.ok(html.includes(`"ds-l${l.no}-"+k`), `lesson ${l.no}: store prefix`)
  }
})
