import { toggleFavorite, isFavorite, getHistory, getFavorites } from '../services/db.js';
import { TMDB_IMG_BASE, TV_GENRES } from '../constants/genres.js';
import { $, yearOf, nameOf } from '../utils/dom.js';
import { initGlobalNavbar } from '../components/navbar.js';
import {
  searchSeriesAPI,
  fetchTrendingSeriesAPI,
  fetchPopularSeriesAPI,
  fetchTopRatedSeriesAPI,
  fetchOnTheAirSeriesAPI,
  fetchSeriesByGenreAPI,
  fetchSeriesDetailsAPI,
  fetchSeriesRecommendationsAPI
} from '../api/series.js';

const ROTATE_MS = 9000;
const CAROUSEL_MAX = 10;
const TV_GENRE_MAP = new Map(TV_GENRES);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const STATUS_LABELS = {
  'Returning Series': { text: 'BERLANJUT', cls: 'meta-status' },
  Ended: { text: 'TAMAT', cls: 'meta-status meta-status-ended' },
  Canceled: { text: 'DIBATALKAN', cls: 'meta-status meta-status-ended' },
  'In Production': { text: 'PRODUKSI', cls: 'meta-status' }
};

const el = {
  main: $('#home-main') || $('.stage > .main'),
  hero: $('#hero'),
  shelf: $('#shelf'),
  rail: $('#rail'),
  shelfTitle: $('#shelf-title'),
  badge: $('#hero-badge'),
  title: $('#hero-title'),
  text: $('#hero-text'),
  meta: $('#hero-meta'),
  open: $('#hero-open'),
  fav: $('#hero-fav'),
  dots: $('#hero-dots'),
  root: document.documentElement,
  layers: [$('#bg-a'), $('#bg-b')],
  homeCollections: $('#home-collections'),
  recommendationsSection: $('#recommendations-section'),
  recommendationsTitle: $('#recommendations-title'),
  recommendationsRail: $('#recommendations-rail'),
  popularSection: $('#popular-section'),
  popularRail: $('#popular-rail'),
  topRatedSection: $('#top-rated-section'),
  topRatedRail: $('#top-rated-rail'),
  onTheAirSection: $('#on-the-air-section'),
  onTheAirRail: $('#on-the-air-rail'),
};

const state = {
  list: [],
  index: 0,
  layer: 0,
  token: 0,
  timer: null,
  details: new Map(),
  request: 0,
  homeSectionsLoaded: false,
  homeSectionsLoading: false,
  hasHomeSections: false,
  isDefaultHome: true
};

function loadImage(src, cors = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function ambientFrom(path) {
  if (!path) return null;
  try {
    const img = await loadImage(`${TMDB_IMG_BASE}/w92${path}`, true);
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 16, 16);
    const d = ctx.getImageData(0, 0, 16, 16).data;
    let r = 0, g = 0, b = 0, w = 0;
    for (let i = 0; i < d.length; i += 4) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]);
      const mn = Math.min(d[i], d[i + 1], d[i + 2]);
      const wt = 1 + (mx - mn) / 24;
      r += d[i] * wt; g += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
    }
    r /= w; g /= w; b /= w;
    const peak = Math.max(r, g, b) || 1;
    const k = Math.min(1.4, 150 / peak);
    return `rgb(${Math.round(r * k)} ${Math.round(g * k)} ${Math.round(b * k)})`;
  } catch {
    return null;
  }
}

async function swapBackdrop(path, token) {
  if (!path) return;
  const size = matchMedia('(max-width: 640px)').matches ? 'w780' : 'w1280';
  const url = `${TMDB_IMG_BASE}/${size}${path}`;
  try { await loadImage(url); } catch { return; }
  if (token !== state.token) return;
  const next = el.layers[1 - state.layer];
  const prev = el.layers[state.layer];
  next.style.backgroundImage = `url(${url})`;
  next.classList.remove('on');
  void next.offsetWidth;
  next.classList.add('on');
  prev.classList.remove('on');
  state.layer = 1 - state.layer;
}

function createPosterPlaceholder(title) {
  const placeholder = document.createElement('span');
  placeholder.className = 'poster-placeholder';
  placeholder.setAttribute('aria-hidden', 'true');
  placeholder.textContent = title ? title.slice(0, 1).toUpperCase() : '?';
  return placeholder;
}

function createSeriesCard(series, { showRating = false } = {}) {
  const title = nameOf(series) || 'Tanpa Judul';
  const year = yearOf(series);

  const link = document.createElement('a');
  link.href = `./detail.html?id=${encodeURIComponent(series.id)}&type=tv`;
  link.className = 'card';

  const poster = document.createElement('span');
  poster.className = 'poster';

  const imgPath = series.poster_path || series.backdrop_path;
  if (imgPath) {
    const img = document.createElement('img');
    img.src = `${TMDB_IMG_BASE}/w342${imgPath}`;
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = () => {
      img.remove();
      if (!poster.querySelector('.poster-placeholder')) {
        poster.prepend(createPosterPlaceholder(title));
      }
    };
    poster.append(img);
  } else {
    poster.append(createPosterPlaceholder(title));
  }

  if (showRating && typeof series.vote_average === 'number' && series.vote_average > 0) {
    const rating = document.createElement('span');
    rating.className = 'rating-badge';
    rating.textContent = `★ ${series.vote_average.toFixed(1)}`;
    rating.setAttribute('aria-label', `Rating TMDB ${series.vote_average.toFixed(1)}`);
    poster.append(rating);
  }

  if (year) {
    const yearEl = document.createElement('span');
    yearEl.className = 'year';
    yearEl.textContent = year;
    poster.append(yearEl);
  }

  const titleEl = document.createElement('span');
  titleEl.className = 'card-title';
  titleEl.textContent = title;

  link.append(poster, titleEl);
  const ratingText = showRating && series.vote_average > 0 ? `Rating ${series.vote_average.toFixed(1)}` : '';
  link.setAttribute('aria-label', [title, year, ratingText].filter(Boolean).join(' '));
  return link;
}

function renderRail() {
  el.rail.replaceChildren();
  if (!state.list.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Tidak ada serial TV yang ditemukan.';
    el.rail.append(p);
    return;
  }

  state.list.forEach((s, i) => {
    const b = createSeriesCard(s);
    b.dataset.i = i;

    let hoverTimer;
    b.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || i === state.index) return;
      hoverTimer = setTimeout(() => {
        if (b.isConnected && b.matches(':hover')) select(i, false, false);
      }, 120);
    });
    b.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    b.addEventListener('pointerdown', () => clearTimeout(hoverTimer));
    el.rail.append(b);
  });
}

function renderDots() {
  if (!el.dots) return;
  el.dots.replaceChildren();
  if (!state.isDefaultHome || state.list.length < 2) {
    el.dots.hidden = true;
    return;
  }

  state.list.forEach((s, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'hero-dot';
    dot.dataset.i = i;
    const seriesTitle = nameOf(s) || 'Serial TV';
    dot.setAttribute('aria-label', `Slide ${i + 1}: ${seriesTitle}`);
    dot.setAttribute('aria-current', String(i === state.index));
    dot.addEventListener('click', () => {
      select(i, true, false);
    });
    el.dots.append(dot);
  });

  el.dots.hidden = false;
}

function updateHeroMode() {
  el.main?.classList.toggle('mode-carousel', state.isDefaultHome);
  if (el.shelf) el.shelf.hidden = state.isDefaultHome;
  if (el.dots) el.dots.hidden = !state.isDefaultHome || state.list.length < 2;
}

function createStarIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M12 2.5l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.4l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.5z');
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}

function paintHero(s, detail) {
  if (el.badge) {
    el.badge.textContent = 'SERIAL TV';
    el.badge.hidden = false;
  }

  const logo = detail?.images?.logos?.find((l) => !l.iso_639_1 || l.iso_639_1 === 'en') || detail?.images?.logos?.[0];
  el.title.replaceChildren();
  if (logo) {
    const img = document.createElement('img');
    img.className = 'title-logo';
    img.alt = nameOf(s);
    img.src = `${TMDB_IMG_BASE}/w500${logo.file_path}`;
    img.onerror = () => { if (el.title.contains(img)) el.title.textContent = nameOf(s); };
    el.title.append(img);
  } else {
    el.title.textContent = nameOf(s);
  }
  el.text.textContent = s.overview || detail?.overview || '';

  el.meta.replaceChildren();
  const add = (txt, cls) => {
    if (!txt) return;
    const span = document.createElement('span');
    if (cls) span.className = cls;
    span.textContent = txt;
    el.meta.append(span);
  };

  const vote = typeof s.vote_average === 'number' && s.vote_average > 0
    ? s.vote_average
    : (typeof detail?.vote_average === 'number' && detail.vote_average > 0 ? detail.vote_average : 0);
  if (vote) {
    const ratingSpan = document.createElement('span');
    ratingSpan.className = 'meta-rating';
    ratingSpan.append(createStarIcon(), document.createTextNode(vote.toFixed(1)));
    ratingSpan.setAttribute('aria-label', `Rating TMDB ${vote.toFixed(1)}`);
    el.meta.append(ratingSpan);
  }

  add(yearOf(s), 'meta-item');
  if (detail?.number_of_seasons) add(`${detail.number_of_seasons} Season`, 'meta-item');
  if (detail?.number_of_episodes) add(`${detail.number_of_episodes} Episode`, 'meta-item');

  const genreNames = (detail?.genres?.length
    ? detail.genres.map((g) => g.name)
    : (s.genre_ids || []).map((gid) => TV_GENRE_MAP.get(gid)).filter(Boolean)
  ).slice(0, 3);
  if (genreNames.length) add(genreNames.join(', '), 'meta-genres');

  const statusInfo = detail?.status ? STATUS_LABELS[detail.status] : null;
  if (statusInfo) {
    add(statusInfo.text, statusInfo.cls);
  }
}

async function getDetail(id) {
  if (state.details.has(id)) return state.details.get(id);
  try {
    const d = await fetchSeriesDetailsAPI(id);
    state.details.set(id, d);
    return d;
  } catch {
    return null;
  }
}

async function select(i, byUser, centerCard = true) {
  const s = state.list[i];
  if (!s) return;
  const token = ++state.token;
  state.index = i;
  el.rail.querySelectorAll('.card').forEach((c) =>
    c.setAttribute('aria-current', String(Number(c.dataset.i) === i)));
  el.dots?.querySelectorAll('.hero-dot').forEach((d) =>
    d.setAttribute('aria-current', String(Number(d.dataset.i) === i)));

  if (centerCard && !state.isDefaultHome) {
    const card = el.rail.querySelector(`[data-i="${i}"]`);
    if (card) {
      const left = card.getBoundingClientRect().left - el.rail.getBoundingClientRect().left;
      el.rail.scrollBy({
        left: left - (el.rail.clientWidth - card.offsetWidth) / 2,
        behavior: reduceMotion.matches ? 'auto' : 'smooth'
      });
    }
  }

  paintHero(s, state.details.get(s.id));
  el.open.disabled = false;
  updateFavButton(s.id);

  if (byUser) restartTimer();

  swapBackdrop(s.backdrop_path || s.poster_path, token);
  const detailRequest = getDetail(s.id).then((detail) => {
    if (token === state.token && detail) paintHero(s, detail);
  });
  const color = await ambientFrom(s.poster_path || s.backdrop_path);
  if (token === state.token && color) el.root.style.setProperty('--ambient', color);
  await detailRequest;
}

function restartTimer() {
  clearInterval(state.timer);
  if (reduceMotion.matches || state.list.length < 2) return;
  if (localStorage.getItem('moviefinder_autorotate') === 'off') return;
  state.timer = setInterval(() => {
    const drawerOpen = $('#drawer')?.classList.contains('open');
    const searchFocused = $('#search-form')?.matches(':focus-within');
    const railHovered = !state.isDefaultHome && el.rail.matches(':hover');
    const dotsHovered = state.isDefaultHome && el.dots?.matches(':hover');
    if (document.hidden || drawerOpen || searchFocused || railHovered || dotsHovered) return;
    select((state.index + 1) % state.list.length, false);
  }, ROTATE_MS);
}

async function show(loader, title, { limit = 20 } = {}) {
  const request = ++state.request;
  ++state.token;
  clearInterval(state.timer);
  state.list = [];
  el.open.disabled = true;
  if (el.badge) el.badge.hidden = true;
  el.title.textContent = 'Memuat serial...';
  el.text.textContent = '';
  el.meta.replaceChildren();
  el.shelfTitle.textContent = title;
  el.rail.replaceChildren();
  el.dots?.replaceChildren();
  updateHeroMode();
  el.rail.setAttribute('aria-busy', 'true');

  try {
    const data = await loader();
    if (request !== state.request) return [];
    state.list = (data.results || [])
      .filter((s) => s.poster_path || s.backdrop_path)
      .slice(0, limit);
    if (!state.list.length) el.title.textContent = 'Serial TV tidak ditemukan';
    if (state.isDefaultHome) {
      renderDots();
    } else {
      renderRail();
    }
    updateHeroMode();
    if (state.list.length) select(0, true);
    return state.list;
  } catch {
    if (request !== state.request) return [];
    el.title.textContent = 'Daftar serial gagal dimuat';
    el.text.textContent = 'Coba cari lagi atau muat ulang halaman.';
    return [];
  } finally {
    if (request === state.request) el.rail.removeAttribute('aria-busy');
  }
}

function renderShelfRail(sectionEl, railEl, list, options = {}) {
  if (!sectionEl || !railEl) return false;
  const items = (list || [])
    .filter((s) => s?.id && (s.poster_path || s.backdrop_path))
    .slice(0, 20);

  if (!items.length) {
    railEl.replaceChildren();
    sectionEl.hidden = true;
    return false;
  }

  railEl.replaceChildren(...items.map((series) => createSeriesCard(series, options)));
  sectionEl.hidden = false;
  return true;
}

function updateHomeCollectionsVisibility() {
  if (!el.homeCollections) return;
  el.homeCollections.hidden = !state.isDefaultHome || !state.hasHomeSections;
}

async function fetchRecommendationsWithFallback(trendingListPromise) {
  const historyTv = getHistory().find((m) => m.media_type === 'tv');
  if (historyTv?.id) {
    const data = await fetchSeriesRecommendationsAPI(historyTv.id);
    return { data, source: 'history', seed: historyTv };
  }

  const favoriteTv = getFavorites().find((m) => m.media_type === 'tv');
  if (favoriteTv?.id) {
    const data = await fetchSeriesRecommendationsAPI(favoriteTv.id);
    return { data, source: 'favorite', seed: favoriteTv };
  }

  let trendingList = [];
  if (trendingListPromise) {
    trendingList = await trendingListPromise;
  } else {
    const trendingData = await fetchTrendingSeriesAPI();
    trendingList = (trendingData.results || []).filter((s) => s.poster_path || s.backdrop_path);
  }

  const fallbackTv = trendingList?.[0];
  if (!fallbackTv?.id) {
    return { data: { results: [] }, source: 'trending', seed: null };
  }

  const data = await fetchSeriesRecommendationsAPI(fallbackTv.id);
  return { data, source: 'trending', seed: fallbackTv };
}

async function loadSeriesSections(trendingListPromise = null) {
  if (state.homeSectionsLoaded || state.homeSectionsLoading) {
    updateHomeCollectionsVisibility();
    return;
  }

  state.homeSectionsLoading = true;
  try {
    const [recRes, popRes, topRes, onAirRes] = await Promise.allSettled([
      fetchRecommendationsWithFallback(trendingListPromise),
      fetchPopularSeriesAPI(),
      fetchTopRatedSeriesAPI(),
      fetchOnTheAirSeriesAPI()
    ]);

    let visibleCount = 0;

    if (recRes.status === 'fulfilled' && recRes.value) {
      const { data, source, seed } = recRes.value;
      const seedTitle = nameOf(seed);
      if (el.recommendationsTitle) {
        if (source === 'history' && seedTitle) {
          el.recommendationsTitle.textContent = `Karena kamu menonton ${seedTitle}`;
        } else if (source === 'favorite' && seedTitle) {
          el.recommendationsTitle.textContent = `Karena kamu menyukai ${seedTitle}`;
        } else {
          el.recommendationsTitle.textContent = 'Rekomendasi untukmu';
        }
      }
      if (renderShelfRail(el.recommendationsSection, el.recommendationsRail, data?.results)) {
        visibleCount++;
      }
    } else if (el.recommendationsSection) {
      el.recommendationsSection.hidden = true;
    }

    if (popRes.status === 'fulfilled') {
      if (renderShelfRail(el.popularSection, el.popularRail, popRes.value?.results)) {
        visibleCount++;
      }
    } else if (el.popularSection) {
      el.popularSection.hidden = true;
    }

    if (topRes.status === 'fulfilled') {
      if (renderShelfRail(el.topRatedSection, el.topRatedRail, topRes.value?.results, { showRating: true })) {
        visibleCount++;
      }
    } else if (el.topRatedSection) {
      el.topRatedSection.hidden = true;
    }

    if (onAirRes.status === 'fulfilled') {
      if (renderShelfRail(el.onTheAirSection, el.onTheAirRail, onAirRes.value?.results)) {
        visibleCount++;
      }
    } else if (el.onTheAirSection) {
      el.onTheAirSection.hidden = true;
    }

    state.hasHomeSections = visibleCount > 0;
    state.homeSectionsLoaded = true;
    updateHomeCollectionsVisibility();
  } finally {
    state.homeSectionsLoading = false;
  }
}

function updateFavButton(seriesId) {
  if (!el.fav) return;
  const isFav = isFavorite(seriesId, 'tv');
  el.fav.textContent = isFav ? 'Tersimpan' : 'Favorit';
  el.fav.classList.toggle('active', isFav);
}

function showTrending() {
  state.isDefaultHome = true;
  updateHeroMode();
  updateHomeCollectionsVisibility();
  const trendingPromise = show(() => fetchTrendingSeriesAPI(), 'Serial Trending', { limit: CAROUSEL_MAX });
  loadSeriesSections(trendingPromise);
}

function showGenre(id, name) {
  state.isDefaultHome = false;
  updateHeroMode();
  updateHomeCollectionsVisibility();
  show(() => fetchSeriesByGenreAPI(id), `Genre TV: ${name}`, { limit: 20 });
  $('#shelf')?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}

function handleSearch(query) {
  if (!query) return showTrending();
  state.isDefaultHome = false;
  updateHeroMode();
  updateHomeCollectionsVisibility();
  show(() => searchSeriesAPI(query), `Hasil serial untuk "${query}"`, { limit: 20 });
  $('#shelf')?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}

document.addEventListener('DOMContentLoaded', () => {
  initGlobalNavbar({
    onSearch: (q) => handleSearch(q),
    onGenreClick: (id, name) => showGenre(id, name),
    genres: TV_GENRES,
    genreBaseHref: './series.html'
  });

  el.open?.addEventListener('click', () => {
    const series = state.list[state.index];
    if (series) {
      location.assign(`./detail.html?id=${encodeURIComponent(series.id)}&type=tv&play=1`);
    }
  });

  el.fav?.addEventListener('click', () => {
    const s = state.list[state.index];
    if (!s) return;
    toggleFavorite(s, 'tv');
    updateFavButton(s.id);
  });

  el.rail?.addEventListener('keydown', (e) => {
    const card = e.target.closest('.card');
    const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!card || !direction) return;
    e.preventDefault();
    const index = Number(card.dataset.i) + direction;
    el.rail.querySelector(`[data-i="${index}"]`)?.focus({ preventScroll: true });
    select(index, true);
  });

  el.dots?.addEventListener('keydown', (e) => {
    if (!state.isDefaultHome || state.list.length < 2) return;
    const len = state.list.length;
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (state.index + 1) % len;
    else if (e.key === 'ArrowLeft') nextIndex = (state.index - 1 + len) % len;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = len - 1;
    if (nextIndex === null) return;
    e.preventDefault();
    select(nextIndex, true, false);
    el.dots.querySelector(`[data-i="${nextIndex}"]`)?.focus({ preventScroll: true });
  });

  el.hero?.addEventListener('keydown', (e) => {
    if (!state.isDefaultHome || state.list.length < 2 || e.target.closest('#hero-dots')) return;
    const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    e.preventDefault();
    const len = state.list.length;
    select((state.index + direction + len) % len, true, false);
  });

  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeActive = false;

  el.main?.addEventListener('touchstart', (e) => {
    if (!state.isDefaultHome || state.list.length < 2 || e.touches.length !== 1) return;
    if (e.target.closest('#shelf, .rail, header')) return;
    swipeStartX = e.touches[0].clientX;
    swipeStartY = e.touches[0].clientY;
    swipeActive = true;
  }, { passive: true });

  el.main?.addEventListener('touchend', (e) => {
    if (!swipeActive || !e.changedTouches.length) return;
    swipeActive = false;
    const dx = e.changedTouches[0].clientX - swipeStartX;
    const dy = e.changedTouches[0].clientY - swipeStartY;
    if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy) * 1.3) return;
    const len = state.list.length;
    const direction = dx < 0 ? 1 : -1;
    select((state.index + direction + len) % len, true, false);
  }, { passive: true });

  el.main?.addEventListener('touchcancel', () => {
    swipeActive = false;
  }, { passive: true });

  reduceMotion.addEventListener('change', restartTimer);

  const searchParam = new URLSearchParams(location.search).get('q');
  const genreParam = new URLSearchParams(location.search).get('genre');
  const genreHit = TV_GENRES.find(([id]) => String(id) === genreParam);

  if (searchParam) {
    const searchInput = $('#search-input');
    if (searchInput) searchInput.value = searchParam;
    handleSearch(searchParam);
  } else if (genreHit) {
    showGenre(genreHit[0], genreHit[1]);
  } else {
    showTrending();
  }
});
