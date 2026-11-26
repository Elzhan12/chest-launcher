const $ = (s) => document.querySelector(s)
const $$ = (s) => Array.from(document.querySelectorAll(s))

/* year */
const y = $('#year'); if (y) y.textContent = new Date().getFullYear()

/* progress + header */
const progress = $('#progress')
const header = $('#header')
const onScroll = () => {
  const h = document.documentElement
  const max = h.scrollHeight - h.clientHeight
  if (progress) progress.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%'
  if (header) header.classList.toggle('header--scrolled', window.scrollY > 20)
}
window.addEventListener('scroll', onScroll, { passive: true })
onScroll()

/* cursor glow */
const glow = $('#cursorGlow')
if (glow) window.addEventListener('mousemove', (e) => {
  glow.style.transform = `translate(${e.clientX - 150}px, ${e.clientY - 150}px)`
})

/* burger */
const burger = $('#burger')
const nav = $('#nav')
if (burger && nav) {
  burger.addEventListener('click', () => { burger.classList.toggle('open'); nav.classList.toggle('open') })
  nav.addEventListener('click', (e) => { if (e.target.tagName === 'A') { burger.classList.remove('open'); nav.classList.remove('open') } })
}

/* reveal */
const io = new IntersectionObserver((es) => es.forEach((en) => {
  if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target) }
}), { threshold: 0.15 })
$$('.reveal').forEach((el) => io.observe(el))

/* count-up */
const cio = new IntersectionObserver((es) => es.forEach((en) => {
  if (!en.isIntersecting) return
  cio.unobserve(en.target)
  const el = en.target
  const end = +el.dataset.count
  const t0 = performance.now()
  const dur = 1200
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur)
    el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)))
    if (k < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}), { threshold: 0.6 })
$$('[data-count]').forEach((el) => cio.observe(el))

/* cube parallax */
if (!matchMedia('(pointer: coarse)').matches) {
  const cubes = $$('.cube')
  window.addEventListener('mousemove', (e) => {
    const x = (e.clientX / innerWidth - 0.5) * 2
    const y = (e.clientY / innerHeight - 0.5) * 2
    cubes.forEach((c) => {
      const d = +c.dataset.depth || 20
      c.style.transform = `translate(${x * d}px, ${y * d}px)`
    })
  })
}

/* download + toast */
const toast = $('#toast')
let tt
function showToast(t) {
  if (!toast) return
  toast.textContent = t
  toast.classList.add('show')
  clearTimeout(tt)
  tt = setTimeout(() => toast.classList.remove('show'), 1800)
}
const dl = $('#downloadBtn')
if (dl) dl.addEventListener('click', () => showToast('Ссылка на скачивание скоро появится ✓'))
/* bg mobs parallax */
if (!matchMedia('(pointer: coarse)').matches) {
  const mobs = Array.from(document.querySelectorAll('.bgmob'))
  window.addEventListener('mousemove', (e) => {
    const x = (e.clientX / innerWidth - 0.5) * 2
    const y = (e.clientY / innerHeight - 0.5) * 2
    mobs.forEach((m) => {
      const d = +m.dataset.depth || 15
      m.style.setProperty('--px', (x * d).toFixed(1))
      m.style.setProperty('--py', (y * d).toFixed(1))
    })
  })
}
