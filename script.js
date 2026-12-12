// ─── SCROLL FADE-IN ──────────────────────────────────────────────────────────
// Watches elements with .fade-in and adds .visible when they enter the viewport
const observer = new IntersectionObserver(
  (entries) => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('visible');
    observer.unobserve(e.target);
  }),
  { threshold: 0.1 }
);
document.querySelectorAll('.card, .skill-group, .about-card, .about-text, .hero-stats .stat')
  .forEach(el => { el.classList.add('fade-in'); observer.observe(el); });

// ─── SCROLL: NAV HIGHLIGHT + PROGRESS BAR ─────────────────────────────────────
// One rAF-throttled handler: all layout reads first, then writes, at most once per frame
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('nav ul a[href^="#"]');
const progressBar = document.getElementById('scrollProgress');
let scrollTicking = false;
function onScrollFrame() {
  scrollTicking = false;
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  let current = '';
  sections.forEach(s => { if (y >= s.offsetTop - 120) current = s.id; });
  progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  navLinks.forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === `#${current}`);
  });
}
window.addEventListener('scroll', () => {
  if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(onScrollFrame); }
}, { passive: true });

// ─── PAGE LOAD ANIMATION ──────────────────────────────────────────────────────
// Adds .loaded to body once everything is ready, triggering CSS fade-in
window.addEventListener('load', () => {
  document.body.classList.add('loaded');
});

// ─── TYPED HERO TEXT ──────────────────────────────────────────────────────────
// Cycles through words in the hero headline with a typewriter effect
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const words = ['games.', 'web apps.', 'pixel art.', 'platformers.', 'simulators.'];
let wi = 0, ci = 0, deleting = false;
const el = document.getElementById('typedText');
if (prefersReducedMotion) {
  el.textContent = words[0];
} else {
  function type() {
    const word = words[wi];
    el.textContent = deleting ? word.slice(0, ci--) : word.slice(0, ci++);
    if (!deleting && ci === word.length + 1) { deleting = true; setTimeout(type, 1400); return; }
    if (deleting && ci === 0) { deleting = false; wi = (wi + 1) % words.length; }
    setTimeout(type, deleting ? 60 : 100);
  }
  type();
}

// ─── PROJECT FILTER ───────────────────────────────────────────────────────────
// Auto-assigns data-filter to each card based on its tags, then handles clicks
const filterBtns = document.querySelectorAll('.filter-btn');
const cards = document.querySelectorAll('.card');
document.querySelector('.nav-count').textContent = cards.length;

// Assign filter categories from tag content
cards.forEach(card => {
  const tags = [...card.querySelectorAll('.tag')].map(t => t.textContent.toLowerCase());
  const isWip = card.querySelector('.wip-badge');
  const hasItch = [...card.querySelectorAll('.card-links a')].some(a => a.href.includes('itch.io'));
  let filters = [];
  if (tags.includes('scratch')) filters.push('scratch');
  if (tags.some(t => ['html', 'css', 'javascript', 'python'].includes(t))) filters.push('web');
  if (hasItch) filters.push('itch');
  if (isWip) filters.push('wip');
  card.dataset.filter = filters.join(' ');
});

// Inject live counts into each filter button label
filterBtns.forEach(btn => {
  const f = btn.dataset.filter;
  const count = f === 'all'
    ? cards.length
    : [...cards].filter(c => c.dataset.filter.includes(f)).length;
  btn.innerHTML = btn.textContent + `<span class="filter-count">${count}</span>`;
});

// ─── PROJECT SEARCH ───────────────────────────────────────────────────────────
// Combines with the active category filter: a card must match both to show
const searchInput = document.getElementById('projectSearch');
const noResults = document.getElementById('noResults');

function cardMatchesSearch(card, term) {
  if (!term) return true;
  const title = card.querySelector('h3').textContent.toLowerCase();
  const tags = [...card.querySelectorAll('.tag')].map(t => t.textContent.toLowerCase()).join(' ');
  return (title + ' ' + tags).includes(term);
}

function applyVisibility() {
  const activeFilter = document.querySelector('.filter-btn.active').dataset.filter;
  const term = searchInput.value.trim().toLowerCase();
  let visibleCount = 0;
  cards.forEach(card => {
    clearTimeout(card._hideTimer);
    const matchesFilter = activeFilter === 'all' || card.dataset.filter.includes(activeFilter);
    const matchesSearch = cardMatchesSearch(card, term);
    const match = matchesFilter && matchesSearch;
    if (match) visibleCount++;
    if (match) {
      card.classList.remove('hidden', 'card-fading');
    } else {
      card.classList.add('card-fading');
      // Wait for fade-out transition to finish before hiding from layout
      card._hideTimer = setTimeout(() => card.classList.add('hidden'), 280);
    }
  });
  noResults.classList.toggle('hidden', visibleCount !== 0);
  updateGridState();
}

// Featured cards only get their wide layout in the default, unfiltered view
function updateGridState() {
  const filtered = document.querySelector('.filter-btn.active').dataset.filter !== 'all'
    || searchInput.value.trim() !== ''
    || document.getElementById('projectSort').value !== 'default';
  document.querySelector('.projects-grid').classList.toggle('is-filtered', filtered);
}

// Handle filter button clicks
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    applyVisibility();
  });
});

searchInput.addEventListener('input', applyVisibility);

// ─── PROJECT SORT ─────────────────────────────────────────────────────────────
// Re-orders cards in the DOM by live view/love counts or by real Scratch publish date
const projectsGrid = document.querySelector('.projects-grid');
const cardsArr = [...cards];
const originalCardOrder = [...cardsArr];

function parseStatValue(el) {
  if (!el) return -Infinity;
  const text = el.textContent.trim().toUpperCase();
  const num = parseFloat(text) || 0;
  if (text.includes('M')) return num * 1_000_000;
  if (text.includes('K')) return num * 1_000;
  return num;
}

document.getElementById('projectSort').addEventListener('change', (e) => {
  const value = e.target.value;
  let sorted;
  if (value === 'views' || value === 'loves') {
    sorted = [...cardsArr].sort((a, b) =>
      parseStatValue(b.querySelector(`[data-auto$="-${value}"]`)) -
      parseStatValue(a.querySelector(`[data-auto$="-${value}"]`))
    );
  } else if (value === 'newest') {
    sorted = [...cardsArr].sort((a, b) =>
      (b.dataset.shared || '0000-00-00').localeCompare(a.dataset.shared || '0000-00-00')
    );
  } else {
    sorted = originalCardOrder;
  }
  sorted.forEach(card => projectsGrid.appendChild(card));
  updateGridState();
});

// ─── "NEW" PROJECT BADGE ──────────────────────────────────────────────────────
// Auto-expiring badge based on each card's real Scratch publish date (data-shared)
const NEW_BADGE_DAYS = 30;
cardsArr.forEach(card => {
  const shared = card.dataset.shared;
  if (!shared || card.querySelector('.card-badge')) return;
  const daysSince = (Date.now() - new Date(shared + 'T00:00:00').getTime()) / 86400000;
  if (daysSince >= 0 && daysSince <= NEW_BADGE_DAYS) {
    const badge = document.createElement('div');
    badge.className = 'card-badge card-badge-new';
    badge.textContent = 'New';
    card.prepend(badge);
  }
});

// ─── PROJECT IMAGE LIGHTBOX ───────────────────────────────────────────────────
// Click a project card (anywhere except its links) to view its image enlarged
const lightboxOverlay = document.getElementById('lightboxOverlay');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxClose = document.getElementById('lightboxClose');
const lightboxTitle = document.getElementById('lightboxTitle');
const lightboxLinks = document.getElementById('lightboxLinks');

// Shows the image with the project's name and its links as buttons underneath
function openLightbox(img) {
  const card = img.closest('.card');
  lightboxImg.src = img.src;
  lightboxImg.alt = img.alt;
  lightboxTitle.textContent = card.querySelector('h3').textContent;
  lightboxLinks.replaceChildren(...[...card.querySelectorAll('.card-links a')].map(a => a.cloneNode(true)));
  lightboxOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  lightboxOverlay.classList.remove('open');
  document.body.style.overflow = '';
}
document.querySelectorAll('.card').forEach(card => {
  const img = card.querySelector('.card-img img');
  if (!img) return;
  card.setAttribute('data-lightbox', 'true');
  card.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    openLightbox(img);
  });
});
lightboxClose.addEventListener('click', closeLightbox);
lightboxOverlay.addEventListener('click', (e) => { if (e.target === lightboxOverlay) closeLightbox(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });

// ─── HAMBURGER MENU ───────────────────────────────────────────────────────────
// Toggles mobile nav open/closed; auto-closes when a link is tapped
const toggle = document.getElementById('navToggle');
const menu = document.getElementById('navMenu');
toggle.addEventListener('click', () => {
  toggle.classList.toggle('open');
  menu.classList.toggle('open');
});
document.querySelectorAll('#navMenu a').forEach(a => {
  a.addEventListener('click', () => {
    toggle.classList.remove('open');
    menu.classList.remove('open');
  });
});

// ─── FOOTER YEAR ─────────────────────────────────────────────────────────────
// Keeps the copyright year current automatically
document.getElementById('year').textContent = new Date().getFullYear();

// ─── LIGHT / DARK MODE TOGGLE ────────────────────────────────────────────────
// Reads saved preference from localStorage, defaults to dark
const themeToggle = document.getElementById('themeToggle');
const themeIcon   = themeToggle.querySelector('.theme-icon');
const themeLabel  = themeToggle.querySelector('.theme-label');

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeIcon.textContent  = theme === 'light' ? '🌙' : '☀️';
  themeLabel.textContent = theme === 'light' ? 'Dark' : 'Light';
  localStorage.setItem('theme', theme);
}

// Apply saved preference, or fall back to the OS light/dark setting on first visit
const systemPrefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
applyTheme(localStorage.getItem('theme') || (systemPrefersLight ? 'light' : 'dark'));

// Color transitions only run during a switch, not on every element all the time
themeToggle.addEventListener('click', () => {
  const root = document.documentElement;
  root.classList.add('theme-switching');
  applyTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  setTimeout(() => root.classList.remove('theme-switching'), 300);
});

// ─── ANIMATED NUMBER COUNTERS ────────────────────────────────────────────────
// Counts up hero stats from 0 when they scroll into view (ease-out cubic curve)
const counters = document.querySelectorAll('.stat-num[data-target]');
const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    const target = parseFloat(el.dataset.target);
    const suffix = el.dataset.suffix || '';
    const decimals = target % 1 !== 0 ? 1 : 0; // 1 decimal for 1.5M, none for integers
    if (prefersReducedMotion || document.documentElement.classList.contains('lite')) {
      el.textContent = target.toFixed(decimals) + suffix;
      counterObserver.unobserve(el);
      return;
    }
    const duration = 1800;
    const start = performance.now();
    function update(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = (eased * target).toFixed(decimals) + suffix;
      if (progress < 1) requestAnimationFrame(update);
      else el.textContent = target.toFixed(decimals) + suffix;
    }
    requestAnimationFrame(update);
    counterObserver.unobserve(el); // only run once per element
  });
}, { threshold: 0.6 });
counters.forEach(c => counterObserver.observe(c));

// ─── KONAMI CODE EASTER EGG ──────────────────────────────────────────────────
// ↑ ↑ ↓ ↓ ← → ← → B A: shows a "cheat code activated" toast
const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
let konamiIndex = 0;

document.addEventListener('keydown', (e) => {
  if (e.key === KONAMI[konamiIndex]) {
    konamiIndex++;
    if (konamiIndex === KONAMI.length) {
      konamiIndex = 0;
      showKonamiToast();
    }
  } else {
    konamiIndex = e.key === KONAMI[0] ? 1 : 0;
  }
});

function showKonamiToast() {
  // Don't stack duplicates
  if (document.getElementById('konamiToast')) return;

  const toast = document.createElement('div');
  toast.id = 'konamiToast';
  toast.textContent = '🎮 Cheat code activated! +30 lives';
  document.body.appendChild(toast);

  // Slide in
  requestAnimationFrame(() => toast.classList.add('konami-show'));

  // Slide out after 3s
  setTimeout(() => {
    toast.classList.remove('konami-show');
    toast.addEventListener('transitionend', () => toast.remove(), { once: true });
  }, 3000);
}

// ─── LITE MODE FPS CHECK ─────────────────────────────────────────────────────
// If this device renders the full page under ~24fps, switch to lite mode and remember it for a week.
// Skipped when the tab is hidden or frames stall entirely, so a backgrounded tab never trips it.
(function () {
  const root = document.documentElement;
  let pref = null;
  try { pref = localStorage.getItem('lite'); } catch (e) {}
  if (root.classList.contains('lite') || pref === 'off' || prefersReducedMotion) return;
  window.addEventListener('load', () => setTimeout(() => {
    if (document.visibilityState !== 'visible') return;
    let frames = 0;
    const start = performance.now();
    function tick(now) {
      frames++;
      if (now - start < 2000) { requestAnimationFrame(tick); return; }
      if (document.visibilityState !== 'visible' || frames < 10) return;
      if (frames / ((now - start) / 1000) < 24) {
        root.classList.add('lite');
        try { localStorage.setItem('lite', 'auto:' + Date.now()); } catch (e) {}
      }
    }
    requestAnimationFrame(tick);
  }, 3000));
})();
