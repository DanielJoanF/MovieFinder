import { getFavorites, getWatchLater, getHistory } from '../services/db.js';
import { TMDB_IMG_BASE } from '../constants/genres.js';

function setupShelf(section, getList, storageKey, empty) {
  if (!section) return;
  const rail = section.querySelector('.rail');
  const prev = section.querySelector('.prev');
  const next = section.querySelector('.next');
  if (!rail || !prev || !next) return;

  function controls() {
    const end = rail.scrollWidth - rail.clientWidth;
    prev.hidden = next.hidden = end < 2;
    prev.disabled = rail.scrollLeft < 2;
    next.disabled = rail.scrollLeft >= end - 2;
  }

  function scroll(direction) {
    rail.scrollBy({
      left: direction * rail.clientWidth,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
  }

  prev.onclick = () => scroll(-1);
  next.onclick = () => scroll(1);
  rail.addEventListener('scroll', controls, { passive: true });
  new ResizeObserver(controls).observe(rail);

  function render() {
    rail.replaceChildren();
    const list = getList();

    if (!list.length) {
      rail.textContent = empty;
      controls();
      return;
    }

    for (const movie of list) {
      const card = document.createElement('a');
      card.className = 'card';
      card.href = movie.media_type === 'tv'
        ? `./detail.html?id=${encodeURIComponent(movie.id)}&type=tv`
        : `./detail.html?id=${encodeURIComponent(movie.id)}`;

      const poster = document.createElement('span');
      poster.className = 'poster';
      if (movie.poster_path) {
        const img = new Image();
        img.alt = '';
        img.loading = 'lazy';
        img.src = `${TMDB_IMG_BASE}/w342${movie.poster_path}`;
        poster.append(img);
      } else {
        poster.textContent = movie.title || '';
      }

      if (movie.year) {
        const year = document.createElement('span');
        year.className = 'year';
        year.textContent = movie.year;
        poster.append(year);
      }

      const title = document.createElement('span');
      title.className = 'card-title';
      title.textContent = movie.title || '';

      card.append(poster, title);
      rail.append(card);
    }

    controls();
  }

  render();
  if (storageKey === 'moviefinder_favorites') {
    window.addEventListener('favoriteschange', render);
  }
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) render();
  });
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key === storageKey) render();
  });
}

export function initCollectionShelves() {
  setupShelf(
    document.querySelector('#watch-later'),
    getWatchLater,
    'moviefinder_watchlater',
    'Simpan film dari halaman detail untuk menambahkannya ke Watch Later.'
  );
  setupShelf(
    document.querySelector('#riwayat'),
    getHistory,
    'moviefinder_history',
    'Film yang kamu putar akan muncul di sini.'
  );
  setupShelf(
    document.querySelector('#favorites'),
    getFavorites,
    'moviefinder_favorites',
    'Film yang kamu tandai sebagai favorit akan muncul di sini.'
  );
}