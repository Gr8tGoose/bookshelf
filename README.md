# 📚 Shelf — Book Tracker

A clean, modern reading list app. Track books you want to read, mark them as finished, write reviews, and share your list with anyone.

## Features

- **Search** for books using Open Library (free, no API key needed) — pulls cover art, author, year, genre, page count automatically
- **Add manually** if a book isn't in the database
- **Want to Read** list with one-click "Mark as Read"
- **Read** list with 1–5 star ratings + optional review comments
- **Share** your list via a unique URL (snapshot, read-only for recipients)
- Works entirely in the browser — no backend, no accounts, no costs
- Data lives in your browser's localStorage

## Setup (GitHub Pages)

### 1. Create a new repository

```
Repository name: shelf  (or whatever you want — the URL will be gr8tgoose.github.io/shelf)
Visibility: Public
```

### 2. Upload the files

Upload these three files to the root of your repo:
- `index.html`
- `style.css`
- `app.js`

Or clone locally and push:

```bash
git clone https://github.com/Gr8tGoose/shelf.git
cd shelf
# copy index.html, style.css, app.js into this folder
git add .
git commit -m "Initial commit"
git push origin main
```

### 3. Enable GitHub Pages

1. Go to your repo → **Settings** → **Pages**
2. Under **Source**, select `Deploy from a branch`
3. Choose `main` branch, `/ (root)` folder
4. Click **Save**

Your app will be live at:
`https://gr8tgoose.github.io/shelf/`

(GitHub Pages can take 1–2 minutes to deploy on the first push.)

## How Sharing Works

- Click **Share List** in the top-right
- Enter your name (shows on the shared page)
- Click **Generate** — creates a URL with your list encoded in it
- Copy the link, text it, or email it
- Recipients see a read-only snapshot of your list at that moment
- They can click **Build My List** to start their own

> **Note:** The share URL encodes your entire list as a compressed string. If you have a very large list (100+ books with covers), the URL may get too long. For most normal use, it works perfectly.

## Tech Stack

- Vanilla HTML/CSS/JS — no framework, no build step
- [Open Library API](https://openlibrary.org/developers/api) for book metadata
- [Open Library Covers](https://covers.openlibrary.org/) for book cover images
- `localStorage` for data persistence
- `btoa/atob` + URL params for shareable links

## Notes

- Your list is saved in your browser. Clearing browser data will wipe it.
- Lists don't sync across devices — it's one browser, one list.
- The share link is a point-in-time snapshot. Updates to your list won't update old share links.
