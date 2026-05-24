import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { makePool } from "./db.js";
import { caesarTransform } from "./crypto/caesar.js";
import { hillTransform } from "./crypto/hill.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "256kb" }));

const pool = makePool();

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) return xff.split(",")[0].trim();
  return req.socket?.remoteAddress ?? null;
}

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("select 1 as ok");
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || "db_error" });
  }
});

app.post("/api/caesar", async (req, res) => {
  try {
    const mode = req.body?.mode === "decrypt" ? "decrypt" : "encrypt";
    const shift = Number(req.body?.shift);
    if (!Number.isFinite(shift) || !Number.isInteger(shift)) return res.status(400).json({ error: "shift must be an integer" });
    if (shift < 0 || shift > 25) return res.status(400).json({ error: "shift must be between 0 and 25" });
    const text = String(req.body?.text ?? "");
    if (text.length > 12000) return res.status(413).json({ error: "text too large" });

    const signedShift = mode === "decrypt" ? -shift : shift;
    const result = caesarTransform(text, signedShift);

    const clientIp = getClientIp(req);
    const params = { shift };
    const { rows } = await pool.query(
      "insert into cipher_operations (cipher_type, mode, params, input_text, output_text, client_ip) values ($1,$2,$3,$4,$5,$6) returning id, created_at",
      ["caesar", mode, params, text, result, clientIp]
    );

    res.json({ result, operation: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e?.message || "server_error" });
  }
});

app.post("/api/hill", async (req, res) => {
  try {
    const mode = req.body?.mode === "decrypt" ? "decrypt" : "encrypt";
    const size = Number(req.body?.size);
    if (size !== 2 && size !== 3) return res.status(400).json({ error: "size must be 2 or 3" });
    const key = req.body?.key;
    if (!Array.isArray(key) || key.length !== size) return res.status(400).json({ error: "key must be a square matrix" });
    for (const row of key) if (!Array.isArray(row) || row.length !== size) return res.status(400).json({ error: "key must be a square matrix" });
    const normalizedKey = key.map((row) => row.map((v) => Number(v)));
    for (const row of normalizedKey) for (const v of row) if (!Number.isFinite(v) || !Number.isInteger(v)) return res.status(400).json({ error: "key values must be integers" });

    const padding = String(req.body?.padding ?? "X");
    const text = String(req.body?.text ?? "");
    if (text.length > 12000) return res.status(413).json({ error: "text too large" });

    const result = hillTransform({ text, key: normalizedKey, mode, padding });

    const clientIp = getClientIp(req);
    const params = { size, key: normalizedKey, padding: String(padding ?? "X").slice(0, 1) };
    const { rows } = await pool.query(
      "insert into cipher_operations (cipher_type, mode, params, input_text, output_text, client_ip) values ($1,$2,$3,$4,$5,$6) returning id, created_at",
      ["hill", mode, params, text, result, clientIp]
    );

    res.json({ result, operation: rows[0] });
  } catch (e) {
    const msg = e?.message || "server_error";
    // common user error: non-invertible key on decrypt
    if (msg.includes("invertible")) return res.status(400).json({ error: msg });
    res.status(500).json({ error: msg });
  }
});

app.get("/api/history", async (req, res) => {
  try {
    const limitRaw = Number(req.query?.limit ?? 50);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 200) : 50;
    const { rows } = await pool.query(
      "select id, cipher_type, mode, params, input_text, output_text, created_at from cipher_operations order by created_at desc limit $1",
      [limit]
    );
    res.json({ items: rows });
  } catch (e) {
    res.status(500).json({ error: e?.message || "server_error" });
  }
});

// Serve the static frontend (this repo root)
app.use(express.static(__dirname));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://localhost:${port}`);
});
