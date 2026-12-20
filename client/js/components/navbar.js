import { $, initHeaderSize } from '../utils/dom.js';
import { initDrawer } from './drawer.js';

/**
 * Inisialisasi Navbar Global di semua halaman
 * @param {Object} [options]
 * @param {Function} [options.onSearch] - Custom search handler untuk halaman beranda
 * @param {Function} [options.onGenreClick] - Custom genre click handler
 */
export function initGlobalNavbar({ onSearch, onGenreClick, genres, genreBaseHref } = {}) {
  // 1. Inisialisasi ukuran responsif header
  initHeaderSize();

  // 2. Inisialisasi menu drawer samping
  initDrawer({ onGenreClick, genres, genreBaseHref });

  // 3. Tangani form pencarian
  const searchForm = $('#search-form');
  const searchInput = $('#search-input');

  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = searchInput.value.trim();

      if (onSearch) {
        // Jika ada handler lokal (di index.html)
        onSearch(query);
      } else {
        // Jika di halaman lain (detail / library), arahkan ke beranda dengan query pencarian
        if (query) {
          location.assign(`./?q=${encodeURIComponent(query)}`);
        } else {
          location.assign('./');
        }
      }
    });
  }

  // 4. Highlight navigasi aktif
  function highlightActiveLinks() {
    const currentPath = location.pathname.toLowerCase();
    const currentHash = location.hash;
    const isSeriesPage = currentPath.endsWith('/series.html') || currentPath === 'series.html' || currentPath.endsWith('/series');
    const isHomePage = !isSeriesPage && (currentPath === '/' || currentPath.endsWith('/') || currentPath.endsWith('/index.html') || currentPath === 'index.html');

    document.querySelectorAll('.site-nav .nav-link').forEach((item) => {
      const href = item.getAttribute('href');
      if (!href) {
        item.removeAttribute('aria-current');
        return;
      }

      const isHomeLink = href === './' || href === '/' || href === './index.html';
      const isHome = isHomeLink && isHomePage && !currentHash;
      const isCurrentHash = Boolean(currentHash && href.includes(currentHash));
      const isCurrentPage =
        (href.includes('library.html') && currentPath.includes('library.html')) ||
        (href.includes('movies.html') && currentPath.includes('movies.html')) ||
        (href.includes('series.html') && isSeriesPage);

      if (isHome || isCurrentHash || isCurrentPage) {
        item.setAttribute('aria-current', 'page');
      } else {
        item.removeAttribute('aria-current');
      }
    });
  }

  window.addEventListener('hashchange', highlightActiveLinks);
  highlightActiveLinks();

  // 5. Handler ringan untuk item navigasi placeholder (Movies / Series)
  let toastTimer = null;
  function showNavToast(message) {
    let toast = document.getElementById('nav-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'nav-toast';
      toast.className = 'nav-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2000);
  }

  document.querySelectorAll('.site-nav .nav-placeholder').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const label = btn.textContent.trim() || btn.dataset.nav || 'Ini';
      showNavToast(`Halaman ${label} segera hadir`);
    });
  });
}
