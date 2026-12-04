// Pure helpers for the glossary page. Apostrophe variants (' ‘ ’ ʻ ʼ `) and
// diacritics are ignored so "Jo'natuvchi" matches "Joʻnatuvchi".

export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['\u2018\u2019\u02bb\u02bc`]/g, '')
    .trim()
}

export function filterGlossary(list, { q = '', lesson = null, section = null } = {}) {
  const needle = normalize(q)
  return list.filter((e) => {
    if (lesson !== null && lesson !== '' && e.lesson !== Number(lesson)) return false
    if (section && e.section !== section) return false
    if (!needle) return true
    return [e.term, e.uz, e.note, e.exampleEn, e.exampleUz].some((f) => normalize(f).includes(needle))
  })
}

export function termAnchor(slug) {
  return `term-${slug}`
}
