# Caesar + Hill Cipher Simulator (Frontend)

Static frontend simulator built with **HTML + CSS + JavaScript**.

## Backend (Neon Postgres + Express)

This repo also includes an optional backend that:
- Serves the static frontend
- Exposes APIs: `POST /api/caesar`, `POST /api/hill`, `GET /api/history`
- Logs each operation into Postgres (Neon)

### Setup

1. Create `.env` (or set env vars):
   - `DATABASE_URL=...` (your Neon connection string)
   - `PORT=3000` (optional)
2. In Neon, run the schema in `sql/schema.sql`.
3. Install and start:
   - `npm install`
   - `npm run dev`
4. Open `http://localhost:3000`

## Run

Option A (quickest):
- Open `index.html` in a browser.

Option B (recommended, avoids some browser file/clipboard restrictions):
- In this folder, run:
  - `python -m http.server 8000`
- Then open `http://localhost:8000` in your browser.

## Notes

- **Caesar**: preserves punctuation/spaces and letter casing.
- **Hill**: uses **A–Z only** (non-letters removed), works in **mod 26** with **A=0 … Z=25**.
- For Hill **decryption**, the key matrix must be **invertible mod 26**.
