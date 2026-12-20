// Simple LocalStorage Database untuk FilmUrang (tanpa perlu login)
const KEYS = {
  FAVORITES: 'moviefinder_favorites',
  HISTORY: 'moviefinder_history',
  WATCHLATER: 'moviefinder_watchlater',
  PROGRESS: 'moviefinder_progress'
};

const get = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
};

const set = (key, val) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (err) {
    console.error(`Gagal menyimpan ke localStorage [${key}]:`, err);
  }
};

const normalizeType = (type) => (type === 'tv' ? 'tv' : 'movie');

const resolveMediaType = (item, explicitType) => {
  if (explicitType) return normalizeType(explicitType);
  if (item?.media_type === 'tv' || item?.media_type === 'movie') return item.media_type;
  if (item?.first_air_date && !item?.release_date) return 'tv';
  if (item?.name && !item?.title) return 'tv';
  return 'movie';
};

const isSameItem = (entry, id, mediaType = 'movie') =>
  String(entry?.id) === String(id) &&
  normalizeType(entry?.media_type) === normalizeType(mediaType);

// 1. FAVORIT
export const getFavorites = () => get(KEYS.FAVORITES);

export const isFavorite = (id, mediaType = 'movie') =>
  getFavorites().some((m) => isSameItem(m, id, mediaType));

export const toggleFavorite = (movie, mediaType) => {
  if (!movie?.id) return false;
  const type = resolveMediaType(movie, mediaType);
  let list = getFavorites();
  const exists = list.some((m) => isSameItem(m, movie.id, type));

  if (exists) {
    list = list.filter((m) => !isSameItem(m, movie.id, type));
    set(KEYS.FAVORITES, list);
    return false;
  }

  list.unshift({
    id: movie.id,
    media_type: type,
    title: movie.title || movie.name,
    poster_path: movie.poster_path,
    backdrop_path: movie.backdrop_path,
    year: (movie.release_date || movie.first_air_date || '').slice(0, 4),
    added_at: new Date().toISOString()
  });
  set(KEYS.FAVORITES, list);
  return true;
};

// 2. WATCH LATER
export const getWatchLater = () => get(KEYS.WATCHLATER);

export const isWatchLater = (id, mediaType = 'movie') =>
  getWatchLater().some((m) => isSameItem(m, id, mediaType));

export const toggleWatchLater = (movie, mediaType) => {
  if (!movie?.id) return false;
  const type = resolveMediaType(movie, mediaType);
  let list = getWatchLater();
  const exists = list.some((m) => isSameItem(m, movie.id, type));

  if (exists) {
    list = list.filter((m) => !isSameItem(m, movie.id, type));
    set(KEYS.WATCHLATER, list);
    return false;
  }

  list.unshift({
    id: movie.id,
    media_type: type,
    title: movie.title || movie.name,
    poster_path: movie.poster_path,
    backdrop_path: movie.backdrop_path,
    year: (movie.release_date || movie.first_air_date || '').slice(0, 4),
    added_at: new Date().toISOString()
  });
  set(KEYS.WATCHLATER, list);
  return true;
};

// 3. RIWAYAT TONTONAN
export const getHistory = () => get(KEYS.HISTORY);

export const addToHistory = (movie, mediaType) => {
  if (!movie?.id) return;
  const type = resolveMediaType(movie, mediaType);
  let list = getHistory().filter((m) => !isSameItem(m, movie.id, type));
  list.unshift({
    id: movie.id,
    media_type: type,
    title: movie.title || movie.name,
    poster_path: movie.poster_path,
    backdrop_path: movie.backdrop_path,
    year: (movie.release_date || movie.first_air_date || '').slice(0, 4),
    watched_at: new Date().toISOString()
  });
  if (list.length > 50) list.pop();
  set(KEYS.HISTORY, list);
};

export const removeFromHistory = (id, mediaType = 'movie') => {
  set(KEYS.HISTORY, getHistory().filter((m) => !isSameItem(m, id, mediaType)));
};

export const clearHistory = () => {
  set(KEYS.HISTORY, []);
};

// 4. PROGRESS TONTONAN
export const getProgress = (id) => {
  try {
    const map = JSON.parse(localStorage.getItem(KEYS.PROGRESS)) || {};
    return map[id] || null;
  } catch {
    return null;
  }
};

export const saveProgress = (id, currentTime, duration) => {
  if (!id) return;
  try {
    const map = JSON.parse(localStorage.getItem(KEYS.PROGRESS)) || {};
    map[id] = { currentTime, duration, updated_at: new Date().toISOString() };
    localStorage.setItem(KEYS.PROGRESS, JSON.stringify(map));
  } catch {}
};
