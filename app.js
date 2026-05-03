/* ============================================
   SHELF — app.js
   localStorage + Open Library API
   ============================================ */

// ==================
// STATE
// ==================
let books = { want: [], read: [] };
let currentTab = 'want';
let pendingReviewBookId = null;
let reviewRating = 0;
let searchTimeout = null;
let shareUrl = '';

const STORAGE_KEY = 'shelf_books_v1';
const SHARE_NAME_KEY = 'shelf_share_name';

// ==================
// STORAGE
// ==================
function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
}

function loadBooks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) books = JSON.parse(raw);
  } catch (e) {
    books = { want: [], read: [] };
  }
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ==================
// OPEN LIBRARY API
// ==================
async function searchOpenLibrary(query) {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=8&fields=key,title,author_name,first_publish_year,subject,cover_i,number_of_pages_median,isbn`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Search failed');
  const data = await res.json();
  return data.docs || [];
}

function getCoverUrl(coverId, size = 'M') {
  if (!coverId) return null;
  return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`;
}

function formatOpenLibraryBook(doc) {
  return {
    id: generateId(),
    title: doc.title || 'Unknown Title',
    author: doc.author_name ? doc.author_name.slice(0, 2).join(', ') : 'Unknown Author',
    year: doc.first_publish_year || null,
    genre: doc.subject ? doc.subject.slice(0, 3).join(', ') : null,
    pages: doc.number_of_pages_median || null,
    coverId: doc.cover_i || null,
    coverUrl: getCoverUrl(doc.cover_i, 'M'),
    olKey: doc.key || null,
    addedAt: new Date().toISOString(),
    review: null,
    rating: null,
  };
}

// ==================
// RENDER
// ==================
function renderAll() {
  renderList('want');
  renderList('read');
  updateCounts();
}

function updateCounts() {
  document.getElementById('want-count').textContent = books.want.length;
  document.getElementById('read-count').textContent = books.read.length;
}

function renderList(listName) {
  const grid = document.getElementById(`grid-${listName}`);
  const empty = document.getElementById(`empty-${listName}`);
  const list = books[listName];

  grid.innerHTML = '';

  if (list.length === 0) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  list.forEach(book => {
    const card = createBookCard(book, listName);
    grid.appendChild(card);
  });
}

function createBookCard(book, listName) {
  const card = document.createElement('div');
  card.className = 'book-card';
  card.dataset.id = book.id;

  const coverHtml = book.coverUrl
    ? `<img class="book-cover" src="${book.coverUrl}" alt="${escHtml(book.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
    + `<div class="book-cover-placeholder" style="display:none">📚<span class="book-cover-placeholder-text">${escHtml(book.title)}</span></div>`
    : `<div class="book-cover-placeholder">📚<span class="book-cover-placeholder-text">${escHtml(book.title)}</span></div>`;

  const badge = listName === 'want'
    ? `<span class="book-badge badge-want">To Read</span>`
    : `<span class="book-badge badge-read">✓ Read</span>`;

  const metaTags = [];
  if (book.year) metaTags.push(`<span class="book-tag">${book.year}</span>`);
  if (book.pages) metaTags.push(`<span class="book-tag">${book.pages} pp</span>`);
  if (book.genre) {
    const firstGenre = book.genre.split(',')[0].trim();
    if (firstGenre.length < 25) metaTags.push(`<span class="book-tag">${escHtml(firstGenre)}</span>`);
  }

  const reviewHtml = listName === 'read' && book.rating
    ? `<div class="book-review">
        <div class="book-stars">${'★'.repeat(book.rating)}${'☆'.repeat(5 - book.rating)}</div>
        ${book.review ? `<div class="book-review-text">${escHtml(book.review)}</div>` : ''}
       </div>` : '';

  const actionsHtml = listName === 'want'
    ? `<div class="book-actions">
        <button class="btn-mark-read" data-id="${book.id}">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Mark Read
        </button>
        <button class="btn-remove-book" data-id="${book.id}" title="Remove">✕</button>
       </div>`
    : `<div class="book-actions">
        <button class="btn-mark-unread" data-id="${book.id}">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
          Move to List
        </button>
        <button class="btn-edit-review" data-id="${book.id}" title="Edit review">✎</button>
        <button class="btn-remove-book" data-id="${book.id}" title="Remove">✕</button>
       </div>`;

  card.innerHTML = `
    <div class="book-cover-wrap" data-id="${book.id}">
      ${coverHtml}
      ${badge}
    </div>
    <div class="book-info">
      <div class="book-title" data-id="${book.id}">${escHtml(book.title)}</div>
      <div class="book-author">${escHtml(book.author)}</div>
      ${metaTags.length ? `<div class="book-meta-row">${metaTags.join('')}</div>` : ''}
      ${reviewHtml}
    </div>
    ${actionsHtml}
  `;

  // Events
  card.querySelector('.book-cover-wrap').addEventListener('click', () => openDetailModal(book));
  card.querySelector('.book-title').addEventListener('click', () => openDetailModal(book));

  if (listName === 'want') {
    card.querySelector('.btn-mark-read').addEventListener('click', () => markAsRead(book.id));
  } else {
    card.querySelector('.btn-mark-unread').addEventListener('click', () => moveToWant(book.id));
    card.querySelector('.btn-edit-review').addEventListener('click', () => openReviewModal(book.id));
  }

  card.querySelector('.btn-remove-book').addEventListener('click', (e) => {
    e.stopPropagation();
    removeBook(book.id, listName);
  });

  return card;
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ==================
// BOOK ACTIONS
// ==================
function addBook(book, listName) {
  // Check for duplicates by title+author
  const allBooks = [...books.want, ...books.read];
  const dupe = allBooks.find(b =>
    b.title.toLowerCase() === book.title.toLowerCase() &&
    b.author.toLowerCase() === (book.author || '').toLowerCase()
  );
  if (dupe) {
    showToast('That book is already on your shelf.', 'error');
    return false;
  }
  books[listName].push(book);
  saveBooks();
  renderList(listName);
  updateCounts();
  showToast(`"${book.title}" added to ${listName === 'want' ? 'Want to Read' : 'Read'}!`, 'success');
  return true;
}

function markAsRead(id) {
  const idx = books.want.findIndex(b => b.id === id);
  if (idx === -1) return;
  const book = books.want.splice(idx, 1)[0];
  books.read.unshift(book);
  saveBooks();
  renderAll();
  openReviewModal(id);
}

function moveToWant(id) {
  const idx = books.read.findIndex(b => b.id === id);
  if (idx === -1) return;
  const book = books.read.splice(idx, 1)[0];
  book.review = null;
  book.rating = null;
  books.want.unshift(book);
  saveBooks();
  renderAll();
  showToast(`Moved "${book.title}" back to Want to Read.`);
}

function removeBook(id, listName) {
  books[listName] = books[listName].filter(b => b.id !== id);
  saveBooks();
  renderList(listName);
  updateCounts();
  showToast('Book removed.');
}

function findBookById(id) {
  return books.want.find(b => b.id === id) || books.read.find(b => b.id === id);
}

// ==================
// SEARCH
// ==================
const searchInput = document.getElementById('book-search-input');
const searchResults = document.getElementById('search-results');
const searchClear = document.getElementById('search-clear');

searchInput.addEventListener('input', () => {
  const q = searchInput.value.trim();
  searchClear.classList.toggle('hidden', !q);
  if (!q) { searchResults.classList.add('hidden'); return; }
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => doSearch(q), 350);
});

searchClear.addEventListener('click', () => {
  searchInput.value = '';
  searchClear.classList.add('hidden');
  searchResults.classList.add('hidden');
  searchInput.focus();
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-wrap')) {
    searchResults.classList.add('hidden');
  }
});

async function doSearch(query) {
  searchResults.innerHTML = '<div class="search-loading">Searching...</div>';
  searchResults.classList.remove('hidden');
  try {
    const docs = await searchOpenLibrary(query);
    if (!docs.length) {
      searchResults.innerHTML = '<div class="search-no-results">No results found. Try adding manually.</div>';
      return;
    }
    searchResults.innerHTML = '';
    docs.forEach(doc => {
      const book = formatOpenLibraryBook(doc);
      const item = document.createElement('div');
      item.className = 'search-result-item';
      const coverHtml = book.coverUrl
        ? `<img class="result-cover" src="${book.coverUrl}" alt="" loading="lazy" onerror="this.style.display='none'">`
        : `<div class="result-cover-placeholder">📚</div>`;
      const meta = [book.year, book.pages ? `${book.pages} pp` : null].filter(Boolean).join(' · ');
      item.innerHTML = `
        ${coverHtml}
        <div class="result-info">
          <div class="result-title">${escHtml(book.title)}</div>
          <div class="result-author">${escHtml(book.author)}</div>
          ${meta ? `<div class="result-meta">${meta}</div>` : ''}
        </div>
        <div class="result-add-btns">
          <button class="btn-result-add btn-result-want">+ Want</button>
          <button class="btn-result-add btn-result-read">✓ Read</button>
        </div>
      `;
      item.querySelector('.btn-result-want').addEventListener('click', (e) => {
        e.stopPropagation();
        const newBook = { ...book, id: generateId() };
        if (addBook(newBook, 'want')) clearSearch();
      });
      item.querySelector('.btn-result-read').addEventListener('click', (e) => {
        e.stopPropagation();
        const newBook = { ...book, id: generateId() };
        if (addBook(newBook, 'read')) {
          clearSearch();
          openReviewModal(newBook.id);
        }
      });
      item.addEventListener('click', () => openDetailModal(book));
      searchResults.appendChild(item);
    });
  } catch (err) {
    searchResults.innerHTML = '<div class="search-no-results">Search failed. Check your connection.</div>';
  }
}

function clearSearch() {
  searchInput.value = '';
  searchClear.classList.add('hidden');
  searchResults.classList.add('hidden');
}

// ==================
// TABS
// ==================
document.querySelectorAll('.list-tab[data-list]').forEach(tab => {
  tab.addEventListener('click', () => {
    const listName = tab.dataset.list;
    currentTab = listName;
    document.querySelectorAll('.list-tab[data-list]').forEach(t => t.classList.toggle('active', t.dataset.list === listName));
    document.querySelectorAll('.book-list').forEach(l => l.classList.remove('active'));
    document.getElementById(`list-${listName}`).classList.add('active');
  });
});

// Shared view tabs
document.querySelectorAll('.list-tab[data-shared-list]').forEach(tab => {
  tab.addEventListener('click', () => {
    const listName = tab.dataset.sharedList;
    document.querySelectorAll('.list-tab[data-shared-list]').forEach(t => t.classList.toggle('active', t.dataset.sharedList === listName));
    document.getElementById('shared-list-want').classList.toggle('active', listName === 'want');
    document.getElementById('shared-list-read').classList.toggle('active', listName === 'read');
  });
});

// ==================
// MANUAL ADD MODAL
// ==================
const manualModal = document.getElementById('manual-modal');

document.getElementById('btn-add-manual').addEventListener('click', () => {
  manualModal.classList.remove('hidden');
});
document.getElementById('manual-modal-close').addEventListener('click', closeManualModal);
document.getElementById('btn-cancel-manual').addEventListener('click', closeManualModal);
manualModal.addEventListener('click', (e) => { if (e.target === manualModal) closeManualModal(); });

function closeManualModal() {
  manualModal.classList.add('hidden');
  ['manual-title','manual-author','manual-year','manual-genre','manual-pages','manual-cover'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.querySelector('input[name="manual-list"][value="want"]').checked = true;
}

document.getElementById('btn-save-manual').addEventListener('click', () => {
  const title = document.getElementById('manual-title').value.trim();
  if (!title) { showToast('Title is required.', 'error'); return; }
  const listVal = document.querySelector('input[name="manual-list"]:checked').value;
  const book = {
    id: generateId(),
    title,
    author: document.getElementById('manual-author').value.trim() || 'Unknown Author',
    year: parseInt(document.getElementById('manual-year').value) || null,
    genre: document.getElementById('manual-genre').value.trim() || null,
    pages: parseInt(document.getElementById('manual-pages').value) || null,
    coverUrl: document.getElementById('manual-cover').value.trim() || null,
    coverId: null,
    olKey: null,
    addedAt: new Date().toISOString(),
    review: null,
    rating: null,
  };
  if (addBook(book, listVal)) {
    closeManualModal();
    if (listVal === 'read') openReviewModal(book.id);
    // Switch to appropriate tab
    document.querySelector(`.list-tab[data-list="${listVal}"]`).click();
  }
});

// ==================
// REVIEW MODAL
// ==================
const reviewModal = document.getElementById('review-modal');
const starEls = document.querySelectorAll('#star-rating .star');
const ratingHint = document.getElementById('rating-hint');
const ratingLabels = ['', 'Terrible', 'Not great', 'Pretty good', 'Really good', 'Amazing!'];

function openReviewModal(bookId) {
  pendingReviewBookId = bookId;
  reviewRating = 0;
  document.getElementById('review-text').value = '';

  const book = findBookById(bookId);
  if (book && book.rating) {
    reviewRating = book.rating;
    document.getElementById('review-text').value = book.review || '';
  }

  // Preview
  if (book) {
    const coverHtml = book.coverUrl
      ? `<img class="preview-cover" src="${book.coverUrl}" alt="" onerror="this.style.display='none'">`
      : `<div class="preview-cover-placeholder">📚</div>`;
    document.getElementById('review-book-preview').innerHTML = `
      ${coverHtml}
      <div>
        <div class="preview-title">${escHtml(book.title)}</div>
        <div class="preview-author">${escHtml(book.author)}</div>
      </div>
    `;
  }

  updateStars(reviewRating);
  reviewModal.classList.remove('hidden');
}

function updateStars(val) {
  starEls.forEach(s => {
    const sv = parseInt(s.dataset.val);
    s.classList.toggle('active', sv <= val);
  });
  ratingHint.textContent = val > 0 ? ratingLabels[val] : 'Click a star to rate';
}

starEls.forEach(star => {
  star.addEventListener('click', () => {
    reviewRating = parseInt(star.dataset.val);
    updateStars(reviewRating);
  });
  star.addEventListener('mouseenter', () => updateStars(parseInt(star.dataset.val)));
  star.addEventListener('mouseleave', () => updateStars(reviewRating));
});

document.getElementById('review-modal-close').addEventListener('click', closeReviewModal);
reviewModal.addEventListener('click', (e) => { if (e.target === reviewModal) closeReviewModal(); });

document.getElementById('btn-skip-review').addEventListener('click', () => {
  closeReviewModal();
  switchTab('read');
});

document.getElementById('btn-save-review').addEventListener('click', saveReview);

function saveReview() {
  if (!pendingReviewBookId) return;
  const book = findBookById(pendingReviewBookId);
  if (!book) return;

  book.rating = reviewRating || null;
  book.review = document.getElementById('review-text').value.trim() || null;
  saveBooks();
  renderList('read');
  closeReviewModal();
  switchTab('read');
  showToast('Review saved!', 'success');
}

function closeReviewModal() {
  reviewModal.classList.add('hidden');
  pendingReviewBookId = null;
  reviewRating = 0;
  updateStars(0);
}

function switchTab(listName) {
  document.querySelector(`.list-tab[data-list="${listName}"]`).click();
}

// ==================
// DETAIL MODAL
// ==================
const detailModal = document.getElementById('detail-modal');
document.getElementById('detail-modal-close').addEventListener('click', () => detailModal.classList.add('hidden'));
detailModal.addEventListener('click', (e) => { if (e.target === detailModal) detailModal.classList.add('hidden'); });

function openDetailModal(book) {
  const coverHtml = book.coverUrl
    ? `<img class="detail-cover" src="${book.coverUrl}" alt="${escHtml(book.title)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
    + `<div class="detail-cover-placeholder" style="display:none">📚</div>`
    : `<div class="detail-cover-placeholder">📚</div>`;

  const tags = [];
  if (book.year) tags.push(book.year);
  if (book.pages) tags.push(`${book.pages} pages`);
  if (book.genre) book.genre.split(',').slice(0,3).forEach(g => tags.push(g.trim()));

  const isRead = books.read.some(b => b.id === book.id);
  const reviewHtml = isRead && book.rating
    ? `<div class="detail-review">
        <div class="detail-review-stars">${'★'.repeat(book.rating)}${'☆'.repeat(5 - book.rating)}</div>
        ${book.review ? `<div class="detail-review-text">"${escHtml(book.review)}"</div>` : ''}
       </div>` : '';

  const olLink = book.olKey
    ? `<a href="https://openlibrary.org${book.olKey}" target="_blank" rel="noopener" style="font-size:0.8rem;color:var(--amber);">View on Open Library →</a>`
    : '';

  document.getElementById('detail-content').innerHTML = `
    <div class="detail-cover-wrap">${coverHtml}</div>
    <div class="detail-info">
      <div class="detail-title">${escHtml(book.title)}</div>
      <div class="detail-author">by ${escHtml(book.author)}</div>
      ${tags.length ? `<div class="detail-tags">${tags.map(t => `<span class="detail-tag">${escHtml(t)}</span>`).join('')}</div>` : ''}
      ${reviewHtml}
      ${olLink}
    </div>
  `;
  detailModal.classList.remove('hidden');
}

// ==================
// SHARE MODAL
// ==================
const shareModal = document.getElementById('share-modal');
document.getElementById('btn-share-list').addEventListener('click', openShareModal);
document.getElementById('share-modal-close').addEventListener('click', () => shareModal.classList.add('hidden'));
shareModal.addEventListener('click', (e) => { if (e.target === shareModal) shareModal.classList.add('hidden'); });

function openShareModal() {
  shareUrl = '';
  document.getElementById('share-url-output').value = '';
  document.getElementById('share-actions').style.display = 'none';
  const savedName = localStorage.getItem(SHARE_NAME_KEY) || '';
  document.getElementById('share-name-input').value = savedName;
  shareModal.classList.remove('hidden');
}

document.getElementById('btn-generate-url').addEventListener('click', generateShareUrl);

function generateShareUrl() {
  const name = document.getElementById('share-name-input').value.trim() || 'A Reading List';
  localStorage.setItem(SHARE_NAME_KEY, name);

  const payload = {
    name,
    date: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    want: books.want.map(b => ({
      id: b.id, title: b.title, author: b.author,
      year: b.year, genre: b.genre, pages: b.pages,
      coverUrl: b.coverUrl, olKey: b.olKey,
    })),
    read: books.read.map(b => ({
      id: b.id, title: b.title, author: b.author,
      year: b.year, genre: b.genre, pages: b.pages,
      coverUrl: b.coverUrl, olKey: b.olKey,
      rating: b.rating, review: b.review,
    })),
  };

  let encoded;
  try {
    const json = JSON.stringify(payload);
    encoded = btoa(unescape(encodeURIComponent(json)));
  } catch (e) {
    showToast('List too large to share as a URL.', 'error');
    return;
  }

  const base = window.location.href.split('?')[0].replace('index.html', '');
  shareUrl = `${base}?shelf=${encoded}`;

  if (shareUrl.length > 8000) {
    showToast('List is too large for a URL share. Try sharing a smaller list.', 'error');
    return;
  }

  document.getElementById('share-url-output').value = shareUrl;
  document.getElementById('share-actions').style.display = 'flex';
}

document.getElementById('btn-copy-url').addEventListener('click', () => {
  if (!shareUrl) return;
  navigator.clipboard.writeText(shareUrl).then(() => showToast('Link copied!', 'success'));
});

document.getElementById('btn-share-text').addEventListener('click', () => {
  if (!shareUrl) return;
  const name = document.getElementById('share-name-input').value.trim() || 'My Reading List';
  if (navigator.share) {
    navigator.share({ title: name, url: shareUrl });
  } else {
    window.open(`sms:?body=${encodeURIComponent(name + ': ' + shareUrl)}`);
  }
});

document.getElementById('btn-share-email').addEventListener('click', () => {
  if (!shareUrl) return;
  const name = document.getElementById('share-name-input').value.trim() || 'My Reading List';
  window.location.href = `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(`Check out my reading list: ${shareUrl}`)}`;
});

// ==================
// SHARED VIEW
// ==================
function checkSharedView() {
  const params = new URLSearchParams(window.location.search);
  const encoded = params.get('shelf');
  if (!encoded) return false;

  try {
    const json = decodeURIComponent(escape(atob(encoded)));
    const data = JSON.parse(json);

    document.getElementById('app-screen').style.display = 'none';
    document.getElementById('shared-screen').classList.remove('screen-hidden');
    document.title = `${data.name} — Shelf`;

    document.getElementById('shared-owner-name').textContent = data.name || 'A Reading List';
    document.getElementById('shared-date').textContent = `Shared on ${data.date || ''}`;
    document.getElementById('shared-want-count').textContent = (data.want || []).length;
    document.getElementById('shared-read-count').textContent = (data.read || []).length;

    renderSharedGrid('shared-grid-want', data.want || [], 'want');
    renderSharedGrid('shared-grid-read', data.read || [], 'read');
    return true;
  } catch (e) {
    showToast('Could not load shared list.', 'error');
    return false;
  }
}

function renderSharedGrid(gridId, bookList, listType) {
  const grid = document.getElementById(gridId);
  grid.innerHTML = '';
  bookList.forEach(book => {
    const card = document.createElement('div');
    card.className = 'book-card';

    const coverHtml = book.coverUrl
      ? `<img class="book-cover" src="${book.coverUrl}" alt="${escHtml(book.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
      + `<div class="book-cover-placeholder" style="display:none">📚</div>`
      : `<div class="book-cover-placeholder">📚<span class="book-cover-placeholder-text">${escHtml(book.title)}</span></div>`;

    const badge = listType === 'want'
      ? `<span class="book-badge badge-want">To Read</span>`
      : `<span class="book-badge badge-read">✓ Read</span>`;

    const metaTags = [];
    if (book.year) metaTags.push(`<span class="book-tag">${book.year}</span>`);
    if (book.pages) metaTags.push(`<span class="book-tag">${book.pages} pp</span>`);

    const reviewHtml = listType === 'read' && book.rating
      ? `<div class="book-review">
          <div class="book-stars">${'★'.repeat(book.rating)}${'☆'.repeat(5 - book.rating)}</div>
          ${book.review ? `<div class="book-review-text">${escHtml(book.review)}</div>` : ''}
         </div>` : '';

    card.innerHTML = `
      <div class="book-cover-wrap">${coverHtml}${badge}</div>
      <div class="book-info">
        <div class="book-title">${escHtml(book.title)}</div>
        <div class="book-author">${escHtml(book.author)}</div>
        ${metaTags.length ? `<div class="book-meta-row">${metaTags.join('')}</div>` : ''}
        ${reviewHtml}
      </div>
    `;
    grid.appendChild(card);
  });
}

// ==================
// TOAST
// ==================
let toastTimeout;
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast${type ? ' ' + type : ''}`;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.add('hidden'), 3000);
}

// ==================
// KEYBOARD
// ==================
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    [reviewModal, manualModal, shareModal, detailModal].forEach(m => m.classList.add('hidden'));
  }
});

// ==================
// INIT
// ==================
loadBooks();
if (!checkSharedView()) {
  renderAll();
}
