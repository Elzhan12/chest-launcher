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

/* ===== account (единый аккаунт Chest) ===== */
const API = (window.CHEST_API_URL || 'http://localhost:8787').replace(/\/$/, '')
const TOKEN_KEY = 'chest_token'
const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
const setToken = (t) => t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)

async function apiCall(method, path, body) {
  const token = getToken()
  const res = await fetch(API + path, {
    method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
    body: body ? JSON.stringify(body) : undefined
  })
  let json = null
  try { json = await res.json() } catch (_) {}
  if (!res.ok) throw new Error((json && json.error) || ('HTTP ' + res.status))
  return json
}

const accOverlay = $('#accOverlay')
const accBtn = $('#accountBtn')
const accClose = $('#accClose')
const accAuth = $('#accAuth')
const accProfile = $('#accProfile')
const accForm = $('#accForm')
const accError = $('#accError')
const accSubmit = $('#accSubmit')
let accMode = 'login'
let accFriends = []

function openAccount() {
  accOverlay.classList.add('is-open')
  accOverlay.setAttribute('aria-hidden', 'false')
  if (getToken()) loadProfile(); else showAuth()
}
function closeAccount() {
  accOverlay.classList.remove('is-open')
  accOverlay.setAttribute('aria-hidden', 'true')
}
function showAuth() {
  accAuth.hidden = false
  accProfile.hidden = true
  accError.textContent = ''
}
function setMode(mode) {
  accMode = mode
  accAuth.dataset.mode = mode
  $$('.acc-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.mode === mode))
  accSubmit.textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт'
  accError.textContent = ''
}
$$('.acc-tab').forEach((t) => t.addEventListener('click', () => setMode(t.dataset.mode)))

accForm.addEventListener('submit', async (e) => {
  e.preventDefault()
  accError.textContent = ''
  const fd = new FormData(accForm)
  const payload = { username: fd.get('username'), password: fd.get('password') }
  if (accMode === 'register') {
    payload.email = fd.get('email')
    payload.displayName = fd.get('displayName')
    payload.password2 = fd.get('password2')
  }
  accSubmit.disabled = true
  try {
    const r = accMode === 'login'
      ? await apiCall('POST', '/api/auth/login', payload)
      : await apiCall('POST', '/api/auth/register', payload)
    setToken(r.token)
    accForm.reset()
    await loadProfile()
    showToast('Вы вошли ✓')
  } catch (err) {
    accError.textContent = err.message
  } finally {
    accSubmit.disabled = false
  }
})

async function loadProfile() {
  try {
    const m = await apiCall('GET', '/api/me')
    const f = await apiCall('GET', '/api/friends')
    accFriends = f.friends || []
    accAuth.hidden = true
    accProfile.hidden = false
    $('#accName').textContent = m.user.displayName || m.user.username
    $('#accMeta').textContent = '@' + m.user.username + ' · email ' + (m.user.emailVerified ? 'подтверждён' : 'не подтверждён')
    $('#accFriendsCount').textContent = '(' + accFriends.length + ')'
    renderFriends()
    renderFound([])
  } catch (err) {
    setToken('')
    showAuth()
  }
}

function friendRow(u, action) {
  const row = document.createElement('div')
  row.className = 'acc-friend'
  const name = document.createElement('span')
  name.textContent = u.displayName || u.username
  const un = document.createElement('span')
  un.className = 'muted'
  un.textContent = '@' + u.username
  row.appendChild(name)
  row.appendChild(un)
  if (action) {
    const b = document.createElement('button')
    b.className = 'btn btn--primary'
    b.textContent = action.label
    b.addEventListener('click', action.onClick)
    row.appendChild(b)
  }
  return row
}

function renderFriends() {
  const box = $('#accFriends')
  box.innerHTML = ''
  if (!accFriends.length) {
    const e = document.createElement('p')
    e.className = 'acc-empty'
    e.textContent = 'Пока нет друзей.'
    box.appendChild(e)
    return
  }
  accFriends.forEach((u) => box.appendChild(friendRow(u, null)))
}

function renderFound(list) {
  const box = $('#accFound')
  box.innerHTML = ''
  list.forEach((u) => box.appendChild(friendRow(u, {
    label: 'Добавить',
    onClick: async () => {
      try { await apiCall('POST', '/api/friends/request', { userId: u.id }); showToast('Заявка отправлена ✓'); renderFound([]) }
      catch (err) { $('#accProfileError').textContent = err.message }
    }
  })))
}

$('#accSearchBtn').addEventListener('click', async () => {
  const q = $('#accSearchInput').value.trim()
  $('#accProfileError').textContent = ''
  if (!q) return
  try { const r = await apiCall('GET', '/api/friends/search?q=' + encodeURIComponent(q)); renderFound(r.users || []) }
  catch (err) { $('#accProfileError').textContent = err.message }
})

$('#accLogout').addEventListener('click', async () => {
  try { await apiCall('POST', '/api/auth/logout') } catch (_) {}
  setToken('')
  accFriends = []
  showAuth()
  showToast('Вы вышли')
})

if (accBtn) accBtn.addEventListener('click', openAccount)
if (accClose) accClose.addEventListener('click', closeAccount)
if (accOverlay) accOverlay.addEventListener('click', (e) => { if (e.target === accOverlay) closeAccount() })
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAccount() })
