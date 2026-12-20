import { apiRequest } from './movies.js';

export async function searchSeriesAPI(query) {
  return apiRequest(`/series/search?q=${encodeURIComponent(query)}`);
}

export async function fetchTrendingSeriesAPI() {
  return apiRequest('/series/trending');
}

export async function fetchPopularSeriesAPI() {
  return apiRequest('/series/popular');
}

export async function fetchTopRatedSeriesAPI() {
  return apiRequest('/series/top_rated');
}

export async function fetchOnTheAirSeriesAPI() {
  return apiRequest('/series/on_the_air');
}

export async function fetchSeriesGenresAPI() {
  return apiRequest('/series/genres');
}

export async function fetchSeriesByGenreAPI(genreId) {
  return apiRequest(`/series/genre/${encodeURIComponent(genreId)}`);
}

export async function fetchSeriesDetailsAPI(id) {
  return apiRequest(`/series/${encodeURIComponent(id)}`);
}

export async function fetchSeriesCreditsAPI(id) {
  return apiRequest(`/series/${encodeURIComponent(id)}/credits`);
}

export async function fetchSeriesRecommendationsAPI(id) {
  return apiRequest(`/series/${encodeURIComponent(id)}/recommendations`);
}

export async function fetchSeriesSeasonAPI(id, seasonNumber) {
  return apiRequest(`/series/${encodeURIComponent(id)}/season/${encodeURIComponent(seasonNumber)}`);
}
