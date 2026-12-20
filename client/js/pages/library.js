import {
  getHistory,
  getFavorites,
  getWatchLater,
  toggleFavorite,
  toggleWatchLater,
  removeFromHistory,
  clearHistory
} from '../services/db.js';
import { TMDB_IMG_BASE } from '../constants/genres.js';
import { $ } from '../utils/dom.js';
import { initGlobalNavbar } from '../components/navbar.js';

const TABS = {
  riwayat: {
    title: 'Riwayat tontonan',
    get: getHistory,
    remove: (m) => removeFromHistory(m.id, m.media_type),
    empty: 'Belum ada tayangan yang kamu buka.'
  },
  favorit: {
    title: 'Favorit',
    get: getFavorites,
    remove: (m) => toggleFavorite(m, m.media_type),
    empty: 'Belum ada favorit. Tekan tombol Favorit pada film atau serial yang kamu suka.'
  },
  'watch-later': {
    title: 'Watch later',
    get: getWatchLater,
    remove: (m) => toggleWatchLater(m, m.media_type),
    empty: 'Belum ada tayangan di daftar tonton nanti.'
  }
};

let currentTab = new URLSearchParams(location.search).get('tab');
if (!TABS[currentTab]) currentTab = 'riwayat';

function renderLibrary() {
  const t = TABS[currentTab];
  $('#page-title').textContent = t.title;
  document.title = `${t.title} | FilmUrang`;

  document.querySelectorAll('.tab').forEach((b) =>
    b.setAttribute('aria-selected', String(b.dataset.tab === currentTab))
  );

  const list = t.get();
  $('#count').textContent = list.length ? `${list.length} film` : '';
  $('#clear').hidden = currentTab !== 'riwayat' || !list.length;

  const grid = $('#grid');
  grid.replaceChildren();

  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = t.empty;
    grid.append(p);
    return;
  }

  list.forEach((m) => {
    const card = document.createElement('div');
    card.className = 'lib-card';

    const a = document.createElement('a');
    a.href = m.media_type === 'tv'
      ? `./detail.html?id=${encodeURIComponent(m.id)}&type=tv`
      : `./detail.html?id=${encodeURIComponent(m.id)}`;

    const poster = document.createElement('span');
    poster.className = 'poster';
    if (m.poster_path) {
      const img = document.createElement('img');
      img.src = `${TMDB_IMG_BASE}/w342${m.poster_path}`;
      img.alt = '';
      img.loading = 'lazy';
      poster.append(img);
    }
    if (m.year) {
      const yearEl = document.createElement('span');
      yearEl.className = 'year';
      yearEl.textContent = m.year;
      poster.append(yearEl);
    }

    const titleEl = document.createElement('span');
    titleEl.className = 'card-title';
    titleEl.textContent = m.title || '';

    a.append(poster, titleEl);

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'lib-remove';
    rm.textContent = 'Hapus';
    rm.setAttribute('aria-label', `Hapus ${m.title || 'tayangan'} dari ${t.title}`);
    rm.addEventListener('click', () => {
      t.remove(m);
      renderLibrary();
    });

    card.append(a, rm);
    grid.append(card);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initGlobalNavbar();

  document.querySelectorAll('.tab').forEach((b) =>
    b.addEventListener('click', () => {
      currentTab = b.dataset.tab;
      history.replaceState(null, '', `?tab=${currentTab}`);
      renderLibrary();
    })
  );

  $('#clear')?.addEventListener('click', () => {
    if (confirm('Hapus semua riwayat tontonan?')) {
      clearHistory();
      renderLibrary();
    }
  });

  renderLibrary();
});
