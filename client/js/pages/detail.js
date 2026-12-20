import { addToHistory, toggleWatchLater, isWatchLater } from '../services/db.js';
import { TMDB_IMG_BASE } from '../constants/genres.js';
import { $ } from '../utils/dom.js';
import { initGlobalNavbar } from '../components/navbar.js';
import { apiRequest, fetchMovieCreditsAPI } from '../api/movies.js';
import {
  fetchSeriesDetailsAPI,
  fetchSeriesCreditsAPI,
  fetchSeriesSeasonAPI
} from '../api/series.js';

const params = new URLSearchParams(location.search);
const id = params.get('id');
const mediaType = params.get('type') === 'tv' ? 'tv' : 'movie';
const isTv = mediaType === 'tv';

// Daftar server pemutar film & serial TV berdasarkan ID TMDB
const PLAYER_SERVERS = [
  {
    label: 'Server 1',
    getMovieUrl: (tmdbId) => `https://vidsrc.to/embed/movie/${tmdbId}`,
    getTvUrl: (tmdbId, season, episode) => `https://vidsrc.to/embed/tv/${tmdbId}/${season}/${episode}`
  },
  {
    label: 'Server 2',
    getMovieUrl: (tmdbId) => `https://vidlink.pro/movie/${tmdbId}`,
    getTvUrl: (tmdbId, season, episode) => `https://vidlink.pro/tv/${tmdbId}/${season}/${episode}`
  },
  {
    label: 'Server 3',
    getMovieUrl: (tmdbId) => `https://vidnest.fun/movie/${tmdbId}`,
    getTvUrl: (tmdbId, season, episode) => `https://vidnest.fun/tv/${tmdbId}/${season}/${episode}`
  }
];

function getPlayerUrl(tmdbId, serverIndex = 0, { type = 'movie', season = 1, episode = 1 } = {}) {
  const server = PLAYER_SERVERS[serverIndex] || PLAYER_SERVERS[0];
  return type === 'tv'
    ? server.getTvUrl(tmdbId, season, episode)
    : server.getMovieUrl(tmdbId);
}

function getDisplayTitle(item) {
  return item?.title || item?.name || 'Tanpa Judul';
}

function updateSaveUI(itemId) {
  const isSaved = isWatchLater(itemId, mediaType);
  const saveBtn = $('#save');
  if (!saveBtn) return;
  saveBtn.textContent = isSaved ? 'Hapus dari Watch Later' : '+ Watch Later';
  saveBtn.setAttribute('aria-pressed', String(isSaved));
}

function setupSaveButton(item) {
  const saveBtn = $('#save');
  if (!saveBtn) return;
  updateSaveUI(item.id);
  saveBtn.hidden = false;

  saveBtn.onclick = () => {
    toggleWatchLater(item, mediaType);
    updateSaveUI(item.id);
  };

  window.addEventListener('storage', () => updateSaveUI(item.id));
}

function showTrailer(item, allowAutoplay = true) {
  const trailers = (item.videos?.results || []).filter(v =>
    v.site === 'YouTube' && v.type === 'Trailer' && /^[\w-]{11}$/.test(v.key)
  );
  const trailer = trailers.find(v => v.official) || trailers[0];
  if (!trailer) return;

  const frame = document.createElement('iframe');
  frame.title = `Trailer ${getDisplayTitle(item)}`;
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

function renderCredits(credits, item) {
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

  const creators = Array.isArray(item?.created_by)
    ? [...new Set(item.created_by.map((c) => c?.name).filter(Boolean))]
    : [];

  const crewGroups = [
    ...(isTv ? [{ role: 'Kreator', names: creators }] : []),
    { role: 'Sutradara', names: uniqueNames(['Director']) },
    { role: 'Penulis', names: uniqueNames(['Writer', 'Screenplay', 'Story']) }
  ].filter((group) => group.names.length > 0);

  crewEl.replaceChildren();
  if (crewGroups.length > 0) {
    crewGroups.forEach((group) => {
      const groupEl = document.createElement('div');
      groupEl.className = 'crew-item';

      const roleSpan = document.createElement('span');
      roleSpan.className = 'crew-role';
      roleSpan.textContent = group.role;

      const namesSpan = document.createElement('span');
      namesSpan.className = 'crew-names';
      namesSpan.textContent = group.names.join(', ');

      groupEl.append(roleSpan, namesSpan);
      crewEl.append(groupEl);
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

function getSortedSeasons(seasons) {
  const valid = (Array.isArray(seasons) ? seasons : []).filter(
    (s) => typeof s?.season_number === 'number' && (s.episode_count ?? 1) > 0
  );
  const regular = valid.filter((s) => s.season_number > 0).sort((a, b) => a.season_number - b.season_number);
  const specials = valid.filter((s) => s.season_number === 0);
  return [...regular, ...specials];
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
    if (!/^\d+$/.test(id || '')) throw new Error('Invalid Media ID');
    const [detailResult, creditsResult] = await Promise.allSettled([
      isTv ? fetchSeriesDetailsAPI(id) : apiRequest(`/movies/${id}`),
      isTv ? fetchSeriesCreditsAPI(id) : fetchMovieCreditsAPI(id)
    ]);
    if (detailResult.status === 'rejected') throw detailResult.reason;
    const item = detailResult.value;
    const displayTitle = getDisplayTitle(item);

    document.title = `${displayTitle} · FilmUrang`;
    $('#title').textContent = displayTitle;

    const metaParts = isTv
      ? [
          item.first_air_date?.slice(0, 4),
          item.number_of_seasons && `${item.number_of_seasons} Season`,
          item.number_of_episodes && `${item.number_of_episodes} Episode`,
          ...((item.genres || []).map(g => g.name)),
          item.vote_average > 0 && `TMDB ${item.vote_average.toFixed(1)}`
        ]
      : [
          item.release_date?.slice(0, 4),
          item.runtime && `${item.runtime} menit`,
          ...((item.genres || []).map(g => g.name)),
          item.vote_average > 0 && `TMDB ${item.vote_average.toFixed(1)}`
        ];

    $('#meta').textContent = metaParts.filter(Boolean).join(' · ');
    $('#overview').textContent = item.overview || 'Sinopsis belum tersedia.';

    if (item.poster_path) {
      $('#poster').src = `${TMDB_IMG_BASE}/w342${item.poster_path}`;
      $('#media').hidden = false;
    }

    if (item.backdrop_path) {
      const art = $('.detail-art');
      if (art) art.style.backgroundImage = `url("${TMDB_IMG_BASE}/w1280${item.backdrop_path}")`;
    }

    setupSaveButton(item);

    const playerScreen = $('#player-screen');
    const body = $('#player-body');
    const serverButtonsEl = $('#server-buttons');
    const closeBtn = $('#player-close');
    const playBtn = $('#play');
    const playerTvControls = $('#player-tv-controls');
    const playerSeasonSelect = $('#player-season-select');
    const playerEpisodeSelect = $('#player-episode-select');

    const sortedSeasons = isTv ? getSortedSeasons(item.seasons) : [];
    const tvState = {
      season: sortedSeasons[0]?.season_number ?? 1,
      episode: 1,
      serverIndex: 0,
      cache: new Map(),
      activeFrame: null
    };

    function getPlayerTitleText() {
      return isTv
        ? `${displayTitle} · S${tvState.season} E${tvState.episode}`
        : displayTitle;
    }

    function updatePlayButtonLabel() {
      if (!playBtn) return;
      playBtn.textContent = isTv
        ? `Putar S${tvState.season} · E${tvState.episode}`
        : 'Putar film';
    }

    function updateActiveEpisodeUI() {
      document.querySelectorAll('#episode-list .episode-card').forEach((card) => {
        const isCurrent = Number(card.dataset.episode) === tvState.episode;
        card.setAttribute('aria-pressed', String(isCurrent));
        card.classList.toggle('active', isCurrent);
      });
      if (playerEpisodeSelect && playerEpisodeSelect.value !== String(tvState.episode)) {
        playerEpisodeSelect.value = String(tvState.episode);
      }
      updatePlayButtonLabel();
    }

    function refreshPlayerSource() {
      const titleEl = $('#player-title');
      if (titleEl) titleEl.textContent = getPlayerTitleText();
      if (tvState.activeFrame) {
        tvState.activeFrame.src = getPlayerUrl(id, tvState.serverIndex, {
          type: mediaType,
          season: tvState.season,
          episode: tvState.episode
        });
      }
    }

    function renderPlayer(tmdbId, serverIndex = 0) {
      tvState.serverIndex = serverIndex;
      const wrapper = document.createElement('div');
      wrapper.className = 'vidsrc-wrapper';

      const frame = document.createElement('iframe');
      frame.src = getPlayerUrl(tmdbId, serverIndex, {
        type: mediaType,
        season: tvState.season,
        episode: tvState.episode
      });
      frame.title = `Pemutar: ${getPlayerTitleText()}`;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.setAttribute('frameborder', '0');

      tvState.activeFrame = frame;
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
            tvState.serverIndex = idx;
            frame.src = getPlayerUrl(tmdbId, idx, {
              type: mediaType,
              season: tvState.season,
              episode: tvState.episode
            });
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
      if (!playerScreen || !body) return;
      if (!playerScreen.hidden) {
        refreshPlayerSource();
        return;
      }
      $('#media iframe')?.remove();
      playerScreen.hidden = false;
      document.body.classList.add('no-scroll');
      $('#player-title').textContent = getPlayerTitleText();
      if (playerTvControls) playerTvControls.hidden = !isTv || sortedSeasons.length === 0;
      renderPlayer(id, tvState.serverIndex);
      closeBtn?.focus();
      addToHistory(item, mediaType);
    }

    function closePlayer() {
      if (!playerScreen || playerScreen.hidden) return;
      playerScreen.hidden = true;
      document.body.classList.remove('no-scroll');
      tvState.activeFrame = null;
      body.replaceChildren();
      serverButtonsEl?.replaceChildren();
      showTrailer(item, false);
      $('#play')?.focus();
    }

    // Pemilih Season & Episode khusus Serial TV
    async function setupTvEpisodes() {
      if (!isTv || !sortedSeasons.length) return;

      const episodesSection = $('#episodes-section');
      const seasonSelect = $('#season-select');
      const episodeListEl = $('#episode-list');
      if (!episodesSection || !seasonSelect || !episodeListEl) return;

      const populateSeasonSelect = (selectEl) => {
        if (!selectEl) return;
        selectEl.replaceChildren();
        sortedSeasons.forEach((s) => {
          const opt = document.createElement('option');
          opt.value = String(s.season_number);
          const countLabel = s.episode_count ? ` (${s.episode_count} Ep)` : '';
          opt.textContent = s.name || `Season ${s.season_number}`;
          if (selectEl === seasonSelect && countLabel) {
            opt.textContent += countLabel;
          }
          selectEl.append(opt);
        });
        selectEl.value = String(tvState.season);
      };

      populateSeasonSelect(seasonSelect);
      populateSeasonSelect(playerSeasonSelect);
      episodesSection.hidden = false;

      function populatePlayerEpisodes(episodes) {
        if (!playerEpisodeSelect) return;
        playerEpisodeSelect.replaceChildren();
        episodes.forEach((ep) => {
          const opt = document.createElement('option');
          opt.value = String(ep.episode_number);
          opt.textContent = `E${ep.episode_number}: ${ep.name || `Episode ${ep.episode_number}`}`;
          playerEpisodeSelect.append(opt);
        });
        playerEpisodeSelect.value = String(tvState.episode);
      }

      async function loadSeason(seasonNumber, { autoRefreshPlayer = false } = {}) {
        tvState.season = Number(seasonNumber);
        seasonSelect.value = String(tvState.season);
        if (playerSeasonSelect) playerSeasonSelect.value = String(tvState.season);

        episodeListEl.replaceChildren();
        const loadingMsg = document.createElement('p');
        loadingMsg.className = 'episodes-status';
        loadingMsg.textContent = 'Memuat daftar episode...';
        episodeListEl.append(loadingMsg);

        try {
          let seasonData = tvState.cache.get(tvState.season);
          if (!seasonData) {
            seasonData = await fetchSeriesSeasonAPI(id, tvState.season);
            tvState.cache.set(tvState.season, seasonData);
          }

          const episodes = Array.isArray(seasonData?.episodes) ? seasonData.episodes : [];
          if (!episodes.length) {
            episodeListEl.replaceChildren();
            const emptyMsg = document.createElement('p');
            emptyMsg.className = 'episodes-status';
            emptyMsg.textContent = 'Daftar episode belum tersedia untuk season ini.';
            episodeListEl.append(emptyMsg);
            return;
          }

          const hasCurrentEp = episodes.some((ep) => ep.episode_number === tvState.episode);
          if (!hasCurrentEp) {
            tvState.episode = episodes[0].episode_number;
          }

          populatePlayerEpisodes(episodes);
          episodeListEl.replaceChildren();

          episodes.forEach((ep) => {
            const epNum = ep.episode_number;
            const epTitle = ep.name || `Episode ${epNum}`;
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'episode-card';
            card.dataset.episode = String(epNum);
            card.setAttribute('role', 'listitem');
            card.setAttribute('aria-pressed', String(epNum === tvState.episode));
            if (epNum === tvState.episode) card.classList.add('active');

            const thumb = document.createElement('div');
            thumb.className = 'episode-thumb';
            if (ep.still_path) {
              const img = document.createElement('img');
              img.src = `${TMDB_IMG_BASE}/w300${ep.still_path}`;
              img.alt = '';
              img.loading = 'lazy';
              img.onerror = () => {
                thumb.replaceChildren();
                const ph = document.createElement('span');
                ph.className = 'episode-thumb-placeholder';
                ph.textContent = `E${epNum}`;
                thumb.append(ph);
              };
              thumb.append(img);
            } else {
              const ph = document.createElement('span');
              ph.className = 'episode-thumb-placeholder';
              ph.textContent = `E${epNum}`;
              thumb.append(ph);
            }

            const epBadge = document.createElement('span');
            epBadge.className = 'episode-num';
            epBadge.textContent = `E${epNum}`;
            thumb.append(epBadge);

            const info = document.createElement('div');
            info.className = 'episode-info';

            const headRow = document.createElement('div');
            headRow.className = 'episode-title-row';

            const nameEl = document.createElement('span');
            nameEl.className = 'episode-title';
            nameEl.textContent = epTitle;
            headRow.append(nameEl);

            if (ep.runtime) {
              const dur = document.createElement('span');
              dur.className = 'episode-runtime';
              dur.textContent = `${ep.runtime} mnt`;
              headRow.append(dur);
            }

            info.append(headRow);

            if (ep.overview) {
              const desc = document.createElement('p');
              desc.className = 'episode-overview';
              desc.textContent = ep.overview;
              info.append(desc);
            }

            card.append(thumb, info);
            card.addEventListener('click', () => {
              tvState.episode = epNum;
              updateActiveEpisodeUI();
              openPlayer();
            });
            episodeListEl.append(card);
          });

          updateActiveEpisodeUI();
          if (autoRefreshPlayer && playerScreen && !playerScreen.hidden) {
            refreshPlayerSource();
          }
        } catch (err) {
          console.warn('Gagal memuat episode:', err);
          episodeListEl.replaceChildren();
          const errMsg = document.createElement('p');
          errMsg.className = 'episodes-status';
          errMsg.textContent = 'Gagal memuat daftar episode.';
          episodeListEl.append(errMsg);
        }
      }

      seasonSelect.addEventListener('change', () => {
        tvState.episode = 1;
        loadSeason(seasonSelect.value, { autoRefreshPlayer: true });
      });

      playerSeasonSelect?.addEventListener('change', () => {
        tvState.episode = 1;
        loadSeason(playerSeasonSelect.value, { autoRefreshPlayer: true });
      });

      playerEpisodeSelect?.addEventListener('change', () => {
        tvState.episode = Number(playerEpisodeSelect.value) || 1;
        updateActiveEpisodeUI();
        refreshPlayerSource();
      });

      await loadSeason(tvState.season);
    }

    if (playerScreen && body) {
      if (closeBtn) closeBtn.onclick = closePlayer;
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !playerScreen.hidden) closePlayer();
      });
      if (playBtn) {
        updatePlayButtonLabel();
        playBtn.disabled = false;
        playBtn.onclick = openPlayer;
      }
    }

    if (creditsResult.status === 'fulfilled' && creditsResult.value) {
      renderCredits(creditsResult.value, item);
    } else if (creditsResult.status === 'rejected') {
      console.warn('Gagal memuat data pemeran & kru:', creditsResult.reason);
    }

    await setupTvEpisodes();

    if (params.get('play') === '1') {
      openPlayer();
    } else {
      showTrailer(item);
    }

  } catch (err) {
    console.error(err);
    $('#title').textContent = isTv ? 'Detail serial gagal dimuat' : 'Detail film gagal dimuat';
    $('#overview').textContent = 'Kembali ke daftar atau muat ulang halaman.';
  }
}

document.addEventListener('DOMContentLoaded', loadDetail);
