/* Lesson glossary: fills .lg-box[data-lesson] and routes a[data-gl] links.
   Vanilla, no dependencies. Data comes from glossary-data.js (window.DS_GLOSSARY). */
(function () {
  'use strict'
  var root = document.documentElement
  var data = window.DS_GLOSSARY || []

  // Present (class) mode wins over embed: the class iframe sets both classes
  // but its parent has no listener, so links must open in a new tab instead.
  function mode() {
    if (root.classList.contains('ds-present')) return 'present'
    if (root.classList.contains('ds-embed')) return 'embed'
    return 'standalone'
  }

  function applyTarget(a) {
    var m = mode()
    if (m === 'present') { a.target = '_blank'; a.rel = 'noopener' }
    else if (m === 'standalone') a.target = '_top'
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag)
    if (cls) n.className = cls
    if (text != null) n.textContent = text
    return n
  }

  function fill(box) {
    var n = Number(box.getAttribute('data-lesson'))
    var terms = data.filter(function (e) { return e.lesson === n })
    if (!terms.length) return
    var d = el('details', 'lg-details')
    d.appendChild(el('summary', null, 'Lug‘at: ' + n + '-dars atamalari (' + terms.length + ')'))
    var list = el('div', 'lg-list')
    terms.forEach(function (e) {
      var item = el('div', 'lg-item')
      var a = el('a', 'lg-term', e.term)
      a.setAttribute('data-gl', e.slug)
      a.href = '/academy/glossary#term-' + e.slug
      applyTarget(a)
      item.appendChild(a)
      item.appendChild(el('span', 'lg-uz', e.uz))
      item.appendChild(el('p', 'lg-note', e.note))
      var ex = el('p', 'lg-ex')
      ex.appendChild(el('span', 'lg-en', e.exampleEn))
      ex.appendChild(el('span', 'lg-exuz', e.exampleUz))
      item.appendChild(ex)
      list.appendChild(item)
    })
    d.appendChild(list)
    box.textContent = ''
    box.appendChild(d)
  }

  function init() {
    var boxes = document.querySelectorAll('.lg-box[data-lesson]')
    for (var i = 0; i < boxes.length; i++) fill(boxes[i])
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[data-gl]') : null
    if (!a) return
    var slug = a.getAttribute('data-gl')
    var m = mode()
    if (m === 'present') {
      applyTarget(a)
    } else if (m === 'embed') {
      ev.preventDefault()
      parent.postMessage({ type: 'ds-glossary', slug: slug }, location.origin)
    } else {
      applyTarget(a)
    }
  })

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
