function mod(n, m) {
  return ((n % m) + m) % m;
}

function charToNum(ch) {
  return ch.charCodeAt(0) - 65;
}

function numToChar(n) {
  return String.fromCharCode(65 + mod(n, 26));
}

function sanitizeAZ(s) {
  return String(s ?? "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

function det2(m) {
  return mod(m[0][0] * m[1][1] - m[0][1] * m[1][0], 26);
}

function det3(m) {
  const a = m[0][0],
    b = m[0][1],
    c = m[0][2];
  const d = m[1][0],
    e = m[1][1],
    f = m[1][2];
  const g = m[2][0],
    h = m[2][1],
    i = m[2][2];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return mod(det, 26);
}

function egcd(a, b) {
  if (b === 0) return { g: a, x: 1, y: 0 };
  const { g, x: x1, y: y1 } = egcd(b, a % b);
  return { g, x: y1, y: x1 - Math.floor(a / b) * y1 };
}

function modInv(a, m) {
  const { g, x } = egcd(mod(a, m), m);
  if (g !== 1) return null;
  return mod(x, m);
}

function adjugate2(m) {
  return [
    [m[1][1], -m[0][1]],
    [-m[1][0], m[0][0]],
  ].map((row) => row.map((v) => mod(v, 26)));
}

function minor2(m, r, c) {
  const rows = [0, 1, 2].filter((x) => x !== r);
  const cols = [0, 1, 2].filter((x) => x !== c);
  return [
    [m[rows[0]][cols[0]], m[rows[0]][cols[1]]],
    [m[rows[1]][cols[0]], m[rows[1]][cols[1]]],
  ];
}

function detAny(m) {
  if (m.length === 2) return det2(m);
  if (m.length === 3) return det3(m);
  throw new Error("Only 2x2 or 3x3 supported.");
}

function invKey(m) {
  const n = m.length;
  const det = detAny(m);
  const invDet = modInv(det, 26);
  if (invDet == null) throw new Error("Key matrix is not invertible mod 26.");

  let adj;
  if (n === 2) {
    adj = adjugate2(m);
  } else {
    const cof = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => 0));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const sign = (r + c) % 2 === 0 ? 1 : -1;
        const minor = minor2(m, r, c);
        cof[r][c] = mod(sign * det2(minor), 26);
      }
    }
    adj = [
      [cof[0][0], cof[1][0], cof[2][0]],
      [cof[0][1], cof[1][1], cof[2][1]],
      [cof[0][2], cof[1][2], cof[2][2]],
    ].map((row) => row.map((v) => mod(v, 26)));
  }

  return adj.map((row) => row.map((v) => mod(v * invDet, 26)));
}

function matMul(a, b) {
  const n = a.length;
  const out = Array.from({ length: n }, () => [0]);
  for (let r = 0; r < n; r++) {
    let sum = 0;
    for (let k = 0; k < n; k++) sum += a[r][k] * b[k][0];
    out[r][0] = mod(sum, 26);
  }
  return out;
}

export function hillTransform({ text, key, mode, padding }) {
  const n = Array.isArray(key) ? key.length : 0;
  if (n !== 2 && n !== 3) throw new Error("Key must be a 2x2 or 3x3 matrix.");
  for (const row of key) {
    if (!Array.isArray(row) || row.length !== n) throw new Error("Key must be a square matrix.");
    for (const v of row) {
      if (!Number.isInteger(v)) throw new Error("Key values must be integers.");
    }
  }

  const padChar = String(padding ?? "X").toUpperCase().replace(/[^A-Z]/g, "")[0] || "X";
  const clean = sanitizeAZ(text);
  let material = clean;
  while (material.length % n !== 0) material += padChar;

  const keyMat = mode === "decrypt" ? invKey(key) : key.map((r) => r.map((v) => mod(v, 26)));

  let out = "";
  for (let i = 0; i < material.length; i += n) {
    const block = material.slice(i, i + n);
    const vec = block.split("").map((ch) => [charToNum(ch)]);
    const enc = matMul(keyMat, vec);
    out += enc.map((r) => numToChar(r[0])).join("");
  }
  return out;
}

