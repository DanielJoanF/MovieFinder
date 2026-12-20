import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  searchMovies,
  getTrendingMovies,
  getMovieDetails,
  getGenreList,
  getMovieByGenre,
  getMovieCredits,
  getMovieRecommendations,
  getPopularMovies,
  getTopRatedMovies,
  getLatestMovie,
  searchSeries,
  getTrendingSeries,
  getPopularSeries,
  getTopRatedSeries,
  getOnTheAirSeries,
  getSeriesGenreList,
  getSeriesByGenre,
  getSeriesDetails,
  getSeriesCredits,
  getSeriesRecommendations,
  getSeriesSeason
} from './tmdb.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// 1. Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Movie Finder API server is running!' });
});

// 2. Search movies
app.get('/api/movies/search', async (req, res) => {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ error: 'Query parameter "q" is required.' });
  }

  try {
    const data = await searchMovies(query);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Trending movies
app.get('/api/movies/trending', async (req, res) => {
  try {
    const data = await getTrendingMovies();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3b. Popular movies (route statis sebelum /api/movies/:id)
app.get('/api/movies/popular', async (req, res) => {
  const page = req.query.page || 1;
  try {
    const data = await getPopularMovies(page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3c. Top rated movies (route statis sebelum /api/movies/:id)
app.get('/api/movies/top_rated', async (req, res) => {
  const page = req.query.page || 1;
  try {
    const data = await getTopRatedMovies(page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3d. Latest movie (route statis sebelum /api/movies/:id)
app.get('/api/movies/latest', async (req, res) => {
  try {
    const data = await getLatestMovie();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4a. Movie credits
app.get('/api/movies/:id/credits', async (req, res) => {
  const { id } = req.params;
  try {
    const data = await getMovieCredits(id);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4b. Movie recommendations
app.get('/api/movies/:id/recommendations', async (req, res) => {
  const { id } = req.params;
  const page = req.query.page || 1;
  try {
    const data = await getMovieRecommendations(id, page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Movie details
app.get('/api/movies/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const data = await getMovieDetails(id);
    const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p';

    // Sertakan helper URL gambar lengkap langsung di respons
    const responseWithImages = {
      ...data,
      poster_url: data.poster_path ? `${TMDB_IMG_BASE}/w500${data.poster_path}` : null,
      backdrop_url: data.backdrop_path ? `${TMDB_IMG_BASE}/original${data.backdrop_path}` : null,
      posters: (data.images?.posters || []).slice(0, 10).map(img => ({
        ...img,
        url: `${TMDB_IMG_BASE}/w500${img.file_path}`
      })),
      backdrops: (data.images?.backdrops || []).slice(0, 10).map(img => ({
        ...img,
        url: `${TMDB_IMG_BASE}/original${img.file_path}`
      }))
    };

    res.json(responseWithImages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Daftar Genre resmi TMDB
app.get('/api/genres', async (req, res) => {
  try {
    const data = await getGenreList();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Ambil Film berdasarkan Genre (Discover Movie)
// Mendukung endpoint /api/genres/:genreId/movies maupun /api/movies/genre/:genreId
async function handleMoviesByGenre(req, res) {
  const genreId = req.params.genreId || req.params.id;
  const page = req.query.page || 1;
  try {
    const data = await getMovieByGenre(genreId, page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

app.get('/api/genres/:genreId/movies', handleMoviesByGenre);
app.get('/api/movies/genre/:genreId', handleMoviesByGenre);

// ===== 7. Series (Serial TV) Endpoints =====
// Route statis didaftarkan SEBELUM /api/series/:id

app.get('/api/series/search', async (req, res) => {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ error: 'Query parameter "q" is required.' });
  }
  try {
    const data = await searchSeries(query);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/trending', async (req, res) => {
  try {
    const data = await getTrendingSeries();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/popular', async (req, res) => {
  const page = req.query.page || 1;
  try {
    const data = await getPopularSeries(page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/top_rated', async (req, res) => {
  const page = req.query.page || 1;
  try {
    const data = await getTopRatedSeries(page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/on_the_air', async (req, res) => {
  const page = req.query.page || 1;
  try {
    const data = await getOnTheAirSeries(page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/genres', async (req, res) => {
  try {
    const data = await getSeriesGenreList();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/genre/:genreId', async (req, res) => {
  const { genreId } = req.params;
  const page = req.query.page || 1;
  try {
    const data = await getSeriesByGenre(genreId, page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/:id/credits', async (req, res) => {
  const { id } = req.params;
  try {
    const data = await getSeriesCredits(id);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/:id/recommendations', async (req, res) => {
  const { id } = req.params;
  const page = req.query.page || 1;
  try {
    const data = await getSeriesRecommendations(id, page);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/:id/season/:seasonNumber', async (req, res) => {
  const { id, seasonNumber } = req.params;
  try {
    const data = await getSeriesSeason(id, seasonNumber);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/series/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const data = await getSeriesDetails(id);
    const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p';

    const responseWithImages = {
      ...data,
      poster_url: data.poster_path ? `${TMDB_IMG_BASE}/w500${data.poster_path}` : null,
      backdrop_url: data.backdrop_path ? `${TMDB_IMG_BASE}/original${data.backdrop_path}` : null,
      posters: (data.images?.posters || []).slice(0, 10).map(img => ({
        ...img,
        url: `${TMDB_IMG_BASE}/w500${img.file_path}`
      })),
      backdrops: (data.images?.backdrops || []).slice(0, 10).map(img => ({
        ...img,
        url: `${TMDB_IMG_BASE}/original${img.file_path}`
      }))
    };

    res.json(responseWithImages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve hasil build frontend (dist) untuk mode production / Docker
app.use(express.static(distDir));

app.listen(PORT, () => {
  console.log(`Movie Finder API listening on http://localhost:${PORT}`);
});
