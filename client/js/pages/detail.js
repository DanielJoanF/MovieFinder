import { addToHistory, toggleWatchLater, isWatchLater } from '../services/db.js';
import { TMDB_IMG_BASE } from '../constants/genres.js';
import { $ } from '../utils/dom.js';
import { initGlobalNavbar } from '../components/navbar.js';
import { apiRequest, fetchMovieCreditsAPI } from '../api/movies.js';

const id = new URLSearchParams(location.search).get('id');

// Daftar server pemutar film berdasarkan ID TMDB
const PLAYER_SERVERS = [
  { label: 'Server 1', getUrl: (tmdbId) => `https://vidsrc.to/embed/movie/${tmdbId}` },
  { label: 'Server 2', getUrl: (tmdbId) => `https://vidlink.pro/movie/${tmdbId}` },
  { label: 'Server 3', getUrl: (tmdbId) => `https://vidnest.fun/movie/${tmdbId}` }
];

function getPlayerUrl(tmdbId, serverIndex = 0) {
  const server = PLAYER_SERVERS[serverIndex] || PLAYER_SERVERS[0];
  return server.getUrl(tmdbId);
}

function updateSaveUI(movieId) {
  const isSaved = isWatchLater(movieId);
  const saveBtn = $('#save');
  if (!saveBtn) return;
  saveBtn.textContent = isSaved ? 'Hapus dari Watch Later' : '+ Watch Later';
  saveBtn.setAttribute('aria-pressed', String(isSaved));
}

function setupSaveButton(movie) {
  const saveBtn = $('#save');
  if (!saveBtn) return;
  updateSaveUI(movie.id);
  saveBtn.hidden = false;

  saveBtn.onclick = () => {
    toggleWatchLater(movie);
    updateSaveUI(movie.id);
  };

  window.addEventListener('storage', () => updateSaveUI(movie.id));
}

function showTrailer(movie, allowAutoplay = true) {
  const trailers = (movie.videos?.results || []).filter(v =>
    v.site === 'YouTube' && v.type === 'Trailer' && /^[\w-]{11}$/.test(v.key)
  );
  const trailer = trailers.find(v => v.official) || trailers[0];
  if (!trailer) return;

  const frame = document.createElement('iframe');
  frame.title = `Trailer ${movie.title}`;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  const autoplay = allowAutoplay && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
  frame.src = `https://www.youtube-nocookie.com/embed/${trailer.key}?playsinline=1&mute=1&autoplay=${autoplay}`;

  $('#media').replaceChildren(frame);
  $('#media').classList.add('playing');
  $('#media').hidden = false;

  const externalLink = $('#external');
  if (externalLink) {
    externalLink.href = `https://www.youtube.com/watch?v=${trailer.key}`;
    externalLink.hidden = false;
  }
}

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function createCastPlaceholder(name) {
  const placeholder = document.createElement('span');
  placeholder.className = 'cast-placeholder';
  placeholder.setAttribute('aria-hidden', 'true');
  placeholder.textContent = getInitials(name);
  return placeholder;
}

function renderCredits(credits) {
  const section = $('#credits-section');
  const crewEl = $('#crew-list');
  const castEl = $('#cast-rail');
  if (!section || !crewEl || !castEl) return;

  const crew = Array.isArray(credits?.crew) ? credits.crew : [];
  const cast = Array.isArray(credits?.cast) ? credits.cast.slice(0, 14) : [];

  const uniqueNames = (jobs) => {
    const seen = new Set();
    const names = [];
    for (const member of crew) {
      if (!member?.name || !jobs.includes(member.job)) continue;
      if (seen.has(member.name)) continue;
      seen.add(member.name);
      names.push(member.name);
    }
    return names;
  };

  const crewGroups = [
    { role: 'Sutradara', names: uniqueNames(['Director']) },
    { role: 'Penulis', names: uniqueNames(['Writer', 'Screenplay', 'Story']) }
  ].filter((group) => group.names.length > 0);

  crewEl.replaceChildren();
  if (crewGroups.length > 0) {
    crewGroups.forEach((group) => {
      const item = document.createElement('div');
      item.className = 'crew-item';

      const roleSpan = document.createElement('span');
      roleSpan.className = 'crew-role';
      roleSpan.textContent = group.role;

      const namesSpan = document.createElement('span');
      namesSpan.className = 'crew-names';
      namesSpan.textContent = group.names.join(', ');

      item.append(roleSpan, namesSpan);
      crewEl.append(item);
    });
    crewEl.hidden = false;
  } else {
    crewEl.hidden = true;
  }

  castEl.replaceChildren();
  cast.forEach((actor) => {
    const card = document.createElement('article');
    card.className = 'cast-card';
    card.setAttribute('role', 'listitem');

    const photoWrap = document.createElement('div');
    photoWrap.className = 'cast-photo';

    const actorName = actor?.name || 'Tidak diketahui';
    if (actor?.profile_path) {
      const img = document.createElement('img');
      img.src = `${TMDB_IMG_BASE}/w185${actor.profile_path}`;
      img.alt = actorName;
      img.loading = 'lazy';
      img.onerror = () => {
        photoWrap.replaceChildren(createCastPlaceholder(actorName));
      };
      photoWrap.append(img);
    } else {
      photoWrap.append(createCastPlaceholder(actorName));
    }

    const nameEl = document.createElement('p');
    nameEl.className = 'cast-name';
    nameEl.textContent = actorName;

    const charEl = document.createElement('p');
    charEl.className = 'cast-character';
    charEl.textContent = actor?.character || '';

    card.append(photoWrap, nameEl, charEl);
    castEl.append(card);
  });

  section.hidden = crewGroups.length === 0 && cast.length === 0;
}

async function loadDetail() {
  initGlobalNavbar();

  const backBtn = $('#back');
  if (backBtn && document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
    backBtn.onclick = (event) => {
      event.preventDefault();
      history.back();
    };
  }

  try {
    if (!/^\d+$/.test(id || '')) throw new Error('Invalid Movie ID');
    const [movieResult, creditsResult] = await Promise.allSettled([
      apiRequest(`/movies/${id}`),
      fetchMovieCreditsAPI(id)
    ]);
    if (movieResult.status === 'rejected') throw movieResult.reason;
    const movie = movieResult.value;

    document.title = `${movie.title} · FilmUrang`;
    $('#title').textContent = movie.title;
    $('#meta').textContent = [
      movie.release_date?.slice(0, 4),
      movie.runtime && `${movie.runtime} menit`,
      ...((movie.genres || []).map(g => g.name)),
      movie.vote_average > 0 && `TMDB ${movie.vote_average.toFixed(1)}`
    ].filter(Boolean).join(' · ');

    $('#overview').textContent = movie.overview || 'Sinopsis belum tersedia.';

    if (movie.poster_path) {
      $('#poster').src = `${TMDB_IMG_BASE}/w342${movie.poster_path}`;
      $('#media').hidden = false;
    }

    if (movie.backdrop_path) {
      const art = $('.detail-art');
      if (art) art.style.backgroundImage = `url("${TMDB_IMG_BASE}/w1280${movie.backdrop_path}")`;
    }

    setupSaveButton(movie);

    const playerScreen = $('#player-screen');
    const body = $('#player-body');
    const serverButtonsEl = $('#server-buttons');
    const closeBtn = $('#player-close');

    function renderPlayer(tmdbId, serverIndex = 0) {
      const wrapper = document.createElement('div');
      wrapper.className = 'vidsrc-wrapper';

      const frame = document.createElement('iframe');
      frame.src = getPlayerUrl(tmdbId, serverIndex);
      frame.title = `Pemutar: ${movie.title}`;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.setAttribute('frameborder', '0');

      wrapper.appendChild(frame);
      body.replaceChildren(wrapper);

      if (serverButtonsEl) {
        const buttons = PLAYER_SERVERS.map((server, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-quiet server-btn';
          btn.textContent = server.label;
          btn.setAttribute('aria-pressed', String(idx === serverIndex));
          btn.onclick = () => {
            frame.src = getPlayerUrl(tmdbId, idx);
            serverButtonsEl.querySelectorAll('.server-btn').forEach((el, i) => {
              el.setAttribute('aria-pressed', String(i === idx));
            });
          };
          return btn;
        });
        serverButtonsEl.replaceChildren(...buttons);
      }
    }

    function openPlayer() {
      if (!playerScreen || !body || !playerScreen.hidden) return;
      $('#media iframe')?.remove();
      playerScreen.hidden = false;
      document.body.classList.add('no-scroll');
      $('#player-title').textContent = movie.title;
      renderPlayer(id, 0);
      closeBtn?.focus();
      addToHistory(movie);
    }

    function closePlayer() {
      if (!playerScreen || playerScreen.hidden) return;
      playerScreen.hidden = true;
      document.body.classList.remove('no-scroll');
      body.replaceChildren();
      serverButtonsEl?.replaceChildren();
      showTrailer(movie, false);
      $('#play')?.focus();
    }

    if (playerScreen && body) {
      if (closeBtn) closeBtn.onclick = closePlayer;
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !playerScreen.hidden) closePlayer();
      });
      const playBtn = $('#play');
      playBtn.disabled = false;
      playBtn.onclick = openPlayer;
    }

    if (creditsResult.status === 'fulfilled' && creditsResult.value) {
      renderCredits(creditsResult.value);
    } else if (creditsResult.status === 'rejected') {
      console.warn('Gagal memuat data pemeran & kru:', creditsResult.reason);
    }

    if (new URLSearchParams(location.search).get('play') === '1') {
      openPlayer();
    } else {
      showTrailer(movie);
    }

  } catch (err) {
    console.error(err);
    $('#title').textContent = 'Detail film gagal dimuat';
    $('#overview').textContent = 'Kembali ke daftar film atau muat ulang halaman.';
  }
}

document.addEventListener('DOMContentLoaded', loadDetail);
