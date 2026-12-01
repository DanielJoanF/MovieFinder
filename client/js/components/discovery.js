import { fetchMoviesByGenreAPI, searchMoviesAPI } from '../api/movies.js';
import { GENRES, TMDB_IMG_BASE } from '../constants/genres.js';

function movieCard(movie) {
  const link = document.createElement('a');
  link.className = 'card';
  link.href = `./detail.html?id=${encodeURIComponent(movie.id)}`;

  const poster = document.createElement('span');
  poster.className = 'poster';
  if (movie.poster_path) {
    const image = new Image();
    image.alt = '';
    image.loading = 'lazy';
    image.src = `${TMDB_IMG_BASE}/w342${movie.poster_path}`;
    poster.append(image);
  }

  const title = document.createElement('span');
  title.className = 'card-title';
  title.textContent = movie.title;
  link.append(poster, title);
  return link;
}

export async function initDiscovery(form) {
  const params = new URLSearchParams(location.search);
  const query = (params.get('q') || '').trim();
  const genre = GENRES.find(([id]) => String(id) === params.get('genre'));
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) ? Math.max(1, Math.min(500, requestedPage)) : 1;
  for (const [id, name] of GENRES) {
    form.elements.genre.add(new Option(name, id));
  }
  form.elements.genre.value = genre ? String(genre[0]) : '';
  form.elements.q.value = query;
  document.querySelector('#search-input').value = query;
  if (!query && !genre) return;

  if (!location.hash) document.querySelector('#jelajah').scrollIntoView();
  const status = document.querySelector('#discovery-status');
  status.textContent = 'Mencari film…';
  try {
    const data = query ? await searchMoviesAPI(query, page) : await fetchMoviesByGenreAPI(genre[0], page);
    const movies = query && genre
      ? data.results.filter(movie => movie.genre_ids?.includes(genre[0]))
      : data.results;
    document.querySelector('#discovery-results').replaceChildren(...movies.map(movieCard));
    status.textContent = movies.length
      ? `${movies.length} film · Halaman ${page}`
      : 'Tidak ada film yang cocok di halaman ini.';

    const totalPages = Math.min(500, data.total_pages || 1);
    function setPageLink(selector, number) {
      const link = document.querySelector(selector);
      link.hidden = number < 1 || number > totalPages;
      const url = new URL(location.href);
      url.searchParams.set('page', number);
      url.hash = 'jelajah';
      link.href = url.href;
    }
    setPageLink('#previous-page', page - 1);
    setPageLink('#next-page', page + 1);
    document.querySelector('#discovery-pages').hidden = totalPages <= 1 && page === 1;
  } catch {
    status.textContent = 'Film gagal dimuat. Tekan Cari film untuk mencoba lagi.';
  }
}
