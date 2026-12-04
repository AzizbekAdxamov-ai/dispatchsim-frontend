import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { GLOSSARY, GLOSSARY_SECTIONS } from '../../data/glossary'
import { filterGlossary, termAnchor } from '../../data/glossarySearch'
import { GLOSSARY_COPY as C } from '../../data/glossaryCopy'
import './AcademyGlossary.css'

const LESSONS = Array.from({ length: 13 }, (_, n) => n)
const LESSON_COUNTS = LESSONS.map((n) => GLOSSARY.filter((e) => e.lesson === n).length)

export default function AcademyGlossary() {
  const location = useLocation()
  const [q, setQ] = useState('')
  const [lesson, setLesson] = useState('')
  const [section, setSection] = useState('')
  const [flash, setFlash] = useState(null)

  const shown = useMemo(
    () => filterGlossary(GLOSSARY, { q, lesson: lesson === '' ? null : lesson, section: section || null }),
    [q, lesson, section],
  )

  // A deep link (#term-<slug>) clears the filters so the card is in the list, then
  // scrolls once the shell's page transition has mounted this page and the cards
  // have rendered.
  useEffect(() => {
    const id = decodeURIComponent(location.hash.replace(/^#/, ''))
    if (!id.startsWith('term-')) return undefined
    const slug = id.slice(5)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQ(''); setLesson(''); setSection('')
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const el = document.getElementById(id)
        if (!el) return
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        setFlash(slug)
      })
    })
    const off = setTimeout(() => setFlash(null), 2200)
    return () => { cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); clearTimeout(off) }
  }, [location.hash])

  const filtered = q !== '' || lesson !== '' || section !== ''
  const clear = () => { setQ(''); setLesson(''); setSection('') }

  return (
    <div className="ac-page gl-page">
      <div className="gl-toolbar">
        <input
          className="ac-input gl-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={C.searchPlaceholder}
          aria-label={C.searchLabel}
        />
        <select
          className="ac-input gl-lesson"
          value={lesson}
          onChange={(e) => setLesson(e.target.value)}
          aria-label={C.lessonLabel}
        >
          <option value="">{C.allLessons}</option>
          {LESSONS.map((n) => (
            <option key={n} value={n}>{C.lessonOption(n, LESSON_COUNTS[n])}</option>
          ))}
        </select>
      </div>

      <div className="gl-chips" role="group" aria-label={C.sectionLabel}>
        {['', ...GLOSSARY_SECTIONS].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            className={'gl-chip' + (section === s ? ' on' : '')}
            aria-pressed={section === s}
            onClick={() => setSection(s)}
          >
            {s || C.allSections}
          </button>
        ))}
      </div>

      <div className="ac-muted gl-count ac-mono">{C.count(shown.length, GLOSSARY.length)}</div>

      {shown.length === 0 ? (
        <div className="ac-panel gl-empty">
          <h2>{C.emptyTitle}</h2>
          <p className="ac-muted">{C.emptyBody}</p>
          {filtered && <button type="button" className="ac-btn ac-btn-ghost ac-btn-sm" onClick={clear}>{C.clear}</button>}
        </div>
      ) : (
        <div className="gl-grid">
          {shown.map((e) => (
            <motion.article
              key={e.slug}
              id={termAnchor(e.slug)}
              className="gl-card"
              animate={flash === e.slug
                ? { boxShadow: '0 0 0 2px var(--accent)', scale: 1.01 }
                : { boxShadow: '0 0 0 0px var(--accent)', scale: 1 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <h3 className="gl-term ac-mono">{e.term}</h3>
              <div className="gl-uz">{e.uz}</div>
              <p className="gl-note">{e.note}</p>
              <div className="gl-ex">
                <span className="gl-ex-label">{C.example}</span>
                <div className="gl-ex-en">{e.exampleEn}</div>
                <div className="gl-ex-uz">{e.exampleUz}</div>
              </div>
              <div className="gl-badges">
                <span className="gl-badge ac-mono">{C.lessonBadge(e.lesson)}</span>
                <span className="gl-badge">{e.section}</span>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  )
}
