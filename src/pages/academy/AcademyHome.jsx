import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { getAcademyMe } from '../../api/academy'
import { signalAcademyReady } from '../../components/academy/academyIntroSignal'
import { useAuth } from '../../context/AuthContext'
import { ACADEMY_COPY, academyLoadError, canTeachClass } from '../../data/academyAccess'
import { ACADEMY_LESSONS, EXITS_PER_LESSON, LESSON_COUNT, TRACKED_LESSONS, WEEK_COUNT } from '../../data/academyLessons'
import { ensureStorageOwner, readLessonState } from '../../data/academyStorage'
import '../PageHeader.css'
import './academy.css'

const R = 20
const C = 2 * Math.PI * R

// done === null: the server has not answered yet. Showing "0/7" then reads as
// "no progress", so the ring stays empty and says so. `total`: this lesson's
// own checkpoint count (the intro has 2, the others 7).
function Ring({ done, total, busy }) {
  const loading = done === null
  const ratio = loading ? 0 : Math.min(1, done / total)
  return (
    <svg className="ac-ring" width="52" height="52" viewBox="0 0 52 52" role="img" aria-busy={busy} aria-label={busy ? 'Yuklanmoqda' : loading ? `– / ${total}` : `${done} / ${total}`}>
      <circle className="ac-ring-bg" cx="26" cy="26" r={R} strokeWidth="4" />
      <motion.circle
        className="ac-ring-fg"
        cx="26" cy="26" r={R} strokeWidth="4"
        strokeDasharray={C}
        initial={{ strokeDashoffset: C }}
        animate={{ strokeDashoffset: C * (1 - ratio) }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        transform="rotate(-90 26 26)"
      />
      <text className="ac-ring-text" x="26" y="30" textAnchor="middle">{loading ? '–' : done}/{total}</text>
    </svg>
  )
}

export default function AcademyHome() {
  const [me, setMe] = useState(null)
  const [load, setLoad] = useState(null) // null | 'forbidden' | 'failed'
  const { user } = useAuth()
  const isMentor = canTeachClass(user)
  // Lesson 0 (intro) is not stored on the server: its progress is this browser's own copy.
  // Read once per visit (the page remounts when the student comes back from a lesson).
  const introDone = useMemo(() => {
    ensureStorageOwner(user?.id)
    const intro = ACADEMY_LESSONS.find((l) => l.no === 0)
    const state = readLessonState(0)
    return intro.exits.filter((k) => state.exitsDone[k]).length
  }, [user?.id])

  useEffect(() => {
    const controller = new AbortController()
    getAcademyMe(controller.signal)
      .then(setMe)
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setLoad(academyLoadError(err))
      })
    return () => controller.abort()
  }, [])

  // First data (or a failure) is something to look at: the entrance can lift.
  useEffect(() => {
    if (me || load) signalAcademyReady()
  }, [me, load])

  const byNo = new Map((me?.lessons ?? []).map((l) => [l.lessonNo, l]))
  const doneOf = (l) => (l.tracked ? byNo.get(l.no)?.exitsCount ?? 0 : introDone)
  const ringOf = (l) => (!l.tracked || me ? doneOf(l) : null)
  // The /84 total counts the tracked lessons only; the intro has its own ring.
  const total = TRACKED_LESSONS.reduce((sum, l) => sum + doneOf(l), 0)
  // The intro is offered only to someone who has done nothing at all.
  const known = me !== null || load !== null // until then the next lesson is a guess
  const nothingDone = total === 0 && introDone === 0
  const next = nothingDone
    ? ACADEMY_LESSONS[0]
    : TRACKED_LESSONS.find((l) => doneOf(l) < l.exits.length) ?? null

  return (
    <div className="ac-page">
      <div className="page-head">
        <div>
          <div className="page-title">Dispatcher kursi</div>
          <div className="page-sub">
            {me?.cohort ? `Guruh: ${me.cohort.name}` : 'Hali guruhga qo‘shilmagansiz'}
            {me?.mentor ? ` · Mentor: ${me.mentor.name}` : ''}
          </div>
        </div>
      </div>

      {load === 'forbidden' ? (
        <div className="ac-panel ac-locked" role="status">
          <h2>{ACADEMY_COPY.inviteOnly}</h2>
          <div className="ac-muted">{ACADEMY_COPY.inviteOnlyHint}</div>
        </div>
      ) : (<>
      {load === 'failed' && <div className="ac-error">{ACADEMY_COPY.loadFailed}</div>}

      <div className="ac-panel ac-summary" aria-busy={!me && !load}>
        <div>
          <div className="ac-summary-total">{me ? total : '–'}/{LESSON_COUNT * EXITS_PER_LESSON}</div>
          <div className="ac-muted">bajarilgan nuqta (EXIT)</div>
        </div>
        {!known ? null : next ? (
          <Link className="ac-btn" to={`/academy/lesson/${next.no}`}>
            {nothingDone ? 'Boshlash' : 'Davom etish'}: {next.no}-dars
          </Link>
        ) : (
          <div className="ac-muted">Hamma darslar tugadi</div>
        )}
      </div>

      {Array.from({ length: WEEK_COUNT + 1 }, (_, i) => i).map((week) => (
        <section className="ac-week" key={week}>
          <div className="ac-week-title">{week === 0 ? 'Kirish' : `${week}-hafta`}</div>
          <div className="ac-cards">
            {ACADEMY_LESSONS.filter((l) => l.week === week).map((l) => (
              <div className="ac-card-wrap" key={l.no}>
                <Link className="ac-card" to={`/academy/lesson/${l.no}`}>
                  <Ring done={ringOf(l)} total={l.exits.length} busy={l.tracked && !me && !load} />
                  <div>
                    <div className="ac-card-title">{l.no}-dars. {l.title}</div>
                    <div className="ac-card-meta ac-mono">{l.minutes} daqiqa</div>
                  </div>
                </Link>
                {isMentor && (
                  <Link className="ac-btn ac-btn-ghost ac-btn-sm ac-card-class" to={`/academy/class/${l.no}`}>Darsda</Link>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
      </>)}
    </div>
  )
}
