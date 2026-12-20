import dotenv from 'dotenv';
dotenv.config();

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

function getHeaders() {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) {
    throw new Error('TMDB_READ_ACCESS_TOKEN is not configured in .env file');
  }

  return {
    method: 'GET',
    headers: {
      accept: 'application/json',
      Authorization: `Bearer ${token}`
    }
  };
}

export async function searchMovies(query) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/search/movie?query=${encodeURIComponent(query)}&language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getTrendingMovies() {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/trending/movie/week?language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getMovieDetails(id) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/movie/${id}?language=id-ID&append_to_response=videos,credits,images&include_image_language=en,null`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getGenreList() {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/genre/movie/list?language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getMovieByGenre(genreId, page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&language=id-ID&sort_by=popularity.desc&page=${page}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getMovieCredits(id) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/movie/${encodeURIComponent(id)}/credits?language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getMovieRecommendations(id, page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/movie/${encodeURIComponent(id)}/recommendations?language=id-ID&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getPopularMovies(page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/movie/popular?language=id-ID&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getTopRatedMovies(page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/movie/top_rated?language=id-ID&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getLatestMovie() {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/movie/latest`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

// ===== TMDB TV / Series API v3 =====

export async function searchSeries(query) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/search/tv?query=${encodeURIComponent(query)}&language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getTrendingSeries() {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/trending/tv/week?language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getPopularSeries(page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/tv/popular?language=id-ID&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getTopRatedSeries(page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/tv/top_rated?language=id-ID&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getOnTheAirSeries(page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/tv/on_the_air?language=id-ID&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getSeriesGenreList() {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/genre/tv/list?language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getSeriesByGenre(genreId, page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/discover/tv?with_genres=${encodeURIComponent(genreId)}&language=id-ID&sort_by=popularity.desc&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getSeriesDetails(id) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/tv/${encodeURIComponent(id)}?language=id-ID&append_to_response=videos,credits,images&include_image_language=en,null`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getSeriesCredits(id) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/tv/${encodeURIComponent(id)}/credits?language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getSeriesRecommendations(id, page = 1) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/tv/${encodeURIComponent(id)}/recommendations?language=id-ID&page=${encodeURIComponent(page)}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}

export async function getSeriesSeason(id, seasonNumber) {
  const options = getHeaders();
  const url = `${TMDB_BASE_URL}/tv/${encodeURIComponent(id)}/season/${encodeURIComponent(seasonNumber)}?language=id-ID`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
  return res.json();
}
