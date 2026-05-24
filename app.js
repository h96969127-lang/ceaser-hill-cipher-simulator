(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const clampText = (text, maxChars = 12000) => {
    const s = String(text ?? "");
    if (s.length <= maxChars) return { text: s, truncated: false };
    return { text: s.slice(0, maxChars) + `\n… (truncated, showing first ${maxChars} chars)`, truncated: true };
  };

  const statusEl = $("status");
  function setStatus(message, kind = "ok") {
    if (!statusEl) return;
    statusEl.textContent = message || "";
    statusEl.classList.remove("is-ok", "is-error");
    if (message) statusEl.classList.add(kind === "error" ? "is-error" : "is-ok");
  }

  async function postJson(url, body) {
    try {
      await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
    } catch {
      // Backend is optional; ignore failures (e.g., file:// opened frontend).
    }
  }

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  // ---------- Theme ----------
  const THEMES = ["light", "dark"];
  function applyTheme(theme) {
    const t = THEMES.includes(theme) ? theme : "light";
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem("theme", t);
    } catch {
      // ignore
    }
  }

  function initTheme() {
    const select = $("theme-select");
    let stored = null;
    try {
      stored = localStorage.getItem("theme");
    } catch {
      stored = null;
    }
    // migrate old theme names
    if (stored === "paper") stored = "light";
    if (stored === "midnight" || stored === "cyber") stored = "dark";
    const initial = THEMES.includes(stored) ? stored : "light";
    applyTheme(initial);
    if (select) {
      select.value = initial;
      select.addEventListener("change", () => applyTheme(select.value));
    }
  }

  // ---------- Tabs ----------
  function initTabs() {
    const tabButtons = Array.from(document.querySelectorAll("[data-tab]"));
    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        tabButtons.forEach((b) => {
          const isActive = b === btn;
          b.classList.toggle("is-active", isActive);
          b.setAttribute("aria-selected", isActive ? "true" : "false");
        });
        const panels = Array.from(document.querySelectorAll(".panel"));
        panels.forEach((p) => p.classList.remove("is-active"));
        $("panel-" + tab).classList.add("is-active");
        setStatus("");
      });
    });
  }

  // ---------- Caesar ----------
  function shiftChar(ch, shift) {
    const code = ch.charCodeAt(0);
    // A-Z
    if (code >= 65 && code <= 90) {
      const base = 65;
      return String.fromCharCode(base + mod(code - base + shift, 26));
    }
    // a-z
    if (code >= 97 && code <= 122) {
      const base = 97;
      return String.fromCharCode(base + mod(code - base + shift, 26));
    }
    return ch;
  }

  function caesarTransform(text, shift) {
    let out = "";
    for (const ch of text) out += shiftChar(ch, shift);
    return out;
  }

  function caesarExplain(text, shift) {
    const lines = [];
    lines.push(`Shift: ${shift >= 0 ? "+" : ""}${shift} (mod 26)`);
    lines.push("");
    const maxItems = 800;
    let shown = 0;
    for (let i = 0; i < text.length; i++) {
      if (shown >= maxItems) {
        lines.push(`… (truncated, showing first ${maxItems} characters)`);
        break;
      }
      const ch = text[i];
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        const from = code - 65;
        const to = mod(from + shift, 26);
        lines.push(`${String(i + 1).padStart(4, " ")}. ${ch} (${from}) → ${String.fromCharCode(65 + to)} (${to})`);
      } else if (code >= 97 && code <= 122) {
        const from = code - 97;
        const to = mod(from + shift, 26);
        lines.push(`${String(i + 1).padStart(4, " ")}. ${ch} (${from}) → ${String.fromCharCode(97 + to)} (${to})`);
      } else {
        const printable = ch === "\n" ? "\\n" : ch === "\r" ? "\\r" : ch === "\t" ? "\\t" : ch;
        lines.push(`${String(i + 1).padStart(4, " ")}. ${printable} (unchanged)`);
      }
      shown++;
    }
    return lines.join("\n");
  }

  function initCaesar() {
    const modeEl = $("caesar-mode");
    const shiftEl = $("caesar-shift");
    const inputEl = $("caesar-input");
    const outputEl = $("caesar-output");
    const calcBodyEl = $("caesar-calc-body");

    function getShift() {
      const raw = Number(shiftEl.value);
      if (!Number.isFinite(raw)) throw new Error("Shift must be a number.");
      if (raw < 0 || raw > 25) throw new Error("Shift must be between 0 and 25.");
      return raw;
    }

    function run() {
      try {
        const shift = getShift();
        const mode = modeEl.value;
        const signedShift = mode === "decrypt" ? -shift : shift;
        outputEl.value = caesarTransform(inputEl.value, signedShift);
        if (calcBodyEl) {
          const expl = caesarExplain(inputEl.value, signedShift);
          calcBodyEl.textContent = clampText(expl, 14000).text;
        }
        // Fire-and-forget log to backend (if running).
        postJson("/api/caesar", { mode, shift, text: inputEl.value });
        setStatus("Caesar " + mode + " done.", "ok");
      } catch (e) {
        if (calcBodyEl) calcBodyEl.textContent = "";
        setStatus(e?.message || "Caesar failed.", "error");
      }
    }

    $("caesar-run").addEventListener("click", run);
    inputEl.addEventListener("input", () => {
      // live preview for nicer UX
      run();
    });

    $("caesar-clear").addEventListener("click", () => {
      inputEl.value = "";
      outputEl.value = "";
      if (calcBodyEl) calcBodyEl.textContent = "";
      setStatus("");
    });

    $("caesar-copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(outputEl.value || "");
        setStatus("Copied Caesar output to clipboard.", "ok");
      } catch {
        setStatus("Copy failed (browser blocked clipboard).", "error");
      }
    });

    $("caesar-swap").addEventListener("click", () => {
      const tmp = inputEl.value;
      inputEl.value = outputEl.value;
      outputEl.value = tmp;
      setStatus("Swapped Caesar input/output.", "ok");
    });

    // Initial run
    run();
  }

  // ---------- Hill ----------
  function sanitizeAZ(text) {
    return (text || "").toUpperCase().replace(/[^A-Z]/g, "");
  }

  function charToNum(ch) {
    return ch.charCodeAt(0) - 65;
  }

  function numToChar(n) {
    return String.fromCharCode(65 + mod(n, 26));
  }

  function egcd(a, b) {
    let oldR = a, r = b;
    let oldS = 1, s = 0;
    let oldT = 0, t = 1;
    while (r !== 0) {
      const q = Math.trunc(oldR / r);
      [oldR, r] = [r, oldR - q * r];
      [oldS, s] = [s, oldS - q * s];
      [oldT, t] = [t, oldT - q * t];
    }
    return { g: oldR, x: oldS, y: oldT };
  }

  function modInv(a, m) {
    const aa = mod(a, m);
    const { g, x } = egcd(aa, m);
    if (g !== 1 && g !== -1) return null;
    return mod(x, m);
  }

  function matMul(A, B, m) {
    const n = A.length;
    const k = B.length;
    const p = B[0].length;
    const out = Array.from({ length: n }, () => Array.from({ length: p }, () => 0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < p; j++) {
        let sum = 0;
        for (let t = 0; t < k; t++) sum += A[i][t] * B[t][j];
        out[i][j] = mod(sum, m);
      }
    }
    return out;
  }

  function det2(M) {
    return M[0][0] * M[1][1] - M[0][1] * M[1][0];
  }

  function inv2(M, m) {
    const d = mod(det2(M), m);
    const invD = modInv(d, m);
    if (invD == null) return null;
    const adj = [
      [M[1][1], -M[0][1]],
      [-M[1][0], M[0][0]],
    ];
    return adj.map((row) => row.map((v) => mod(v * invD, m)));
  }

  function det3(M) {
    const a = M[0][0], b = M[0][1], c = M[0][2];
    const d = M[1][0], e = M[1][1], f = M[1][2];
    const g = M[2][0], h = M[2][1], i = M[2][2];
    return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  }

  function inv3(M, m) {
    const d = mod(det3(M), m);
    const invD = modInv(d, m);
    if (invD == null) return null;

    // Cofactor matrix
    const C = [
      [
        (M[1][1] * M[2][2] - M[1][2] * M[2][1]),
        -(M[1][0] * M[2][2] - M[1][2] * M[2][0]),
        (M[1][0] * M[2][1] - M[1][1] * M[2][0]),
      ],
      [
        -(M[0][1] * M[2][2] - M[0][2] * M[2][1]),
        (M[0][0] * M[2][2] - M[0][2] * M[2][0]),
        -(M[0][0] * M[2][1] - M[0][1] * M[2][0]),
      ],
      [
        (M[0][1] * M[1][2] - M[0][2] * M[1][1]),
        -(M[0][0] * M[1][2] - M[0][2] * M[1][0]),
        (M[0][0] * M[1][1] - M[0][1] * M[1][0]),
      ],
    ];

    // Adjugate is transpose of cofactor matrix
    const adj = [
      [C[0][0], C[1][0], C[2][0]],
      [C[0][1], C[1][1], C[2][1]],
      [C[0][2], C[1][2], C[2][2]],
    ];
    return adj.map((row) => row.map((v) => mod(v * invD, m)));
  }

  function hillTransform(text, key, mode, padCh) {
    const n = key.length;
    const clean = sanitizeAZ(text);
    const pad = sanitizeAZ(padCh || "X")[0] || "X";

    let material = clean;
    const rem = material.length % n;
    if (rem !== 0) material += pad.repeat(n - rem);

    const keyMat =
      mode === "decrypt"
        ? (n === 2 ? inv2(key, 26) : inv3(key, 26))
        : key;
    if (keyMat == null) throw new Error("Key matrix is not invertible mod 26 (can’t decrypt).");

    let out = "";
    for (let idx = 0; idx < material.length; idx += n) {
      const block = material.slice(idx, idx + n);
      const vec = block.split("").map((ch) => [charToNum(ch)]);
      const enc = matMul(keyMat, vec, 26); // n x 1
      for (let r = 0; r < n; r++) out += numToChar(enc[r][0]);
    }
    return out;
  }

  function formatMatrix(M) {
    return M.map((row) => `[ ${row.join(", ")} ]`).join("\n");
  }

  function dotExplainRow(row, vec) {
    const parts = row.map((coef, i) => `${coef}*${vec[i]}`);
    const sum = row.reduce((acc, coef, i) => acc + coef * vec[i], 0);
    const modded = mod(sum, 26);
    return `${parts.join(" + ")} = ${sum} → ${modded} (mod 26)`;
  }

  function hillTransformWithSteps(text, key, mode, padCh) {
    const n = key.length;
    const clean = sanitizeAZ(text);
    const pad = sanitizeAZ(padCh || "X")[0] || "X";

    let material = clean;
    const rem = material.length % n;
    if (rem !== 0) material += pad.repeat(n - rem);

    const keyMat =
      mode === "decrypt"
        ? (n === 2 ? inv2(key, 26) : inv3(key, 26))
        : key;
    if (keyMat == null) throw new Error("Key matrix is not invertible mod 26 (can’t decrypt).");

    const lines = [];
    lines.push(`Mode: ${mode}`);
    lines.push(`Alphabet: A=0 … Z=25`);
    lines.push("");
    lines.push("Key matrix (input, mod 26):");
    lines.push(formatMatrix(key));
    if (mode === "decrypt") {
      lines.push("");
      lines.push("Inverse key matrix used for decryption (mod 26):");
      lines.push(formatMatrix(keyMat));
    }
    lines.push("");
    lines.push(`Sanitized input (A–Z only): ${clean || "(empty)"}`);
    lines.push(`Block size: ${n}`);
    lines.push(`Padding letter: ${pad}`);
    lines.push(`Padded material: ${material || "(empty)"}`);
    lines.push("");

    let out = "";
    const maxBlocks = 200;
    let blocksShown = 0;
    for (let idx = 0; idx < material.length; idx += n) {
      if (blocksShown >= maxBlocks) {
        lines.push(`… (truncated, showing first ${maxBlocks} blocks)`);
        break;
      }
      const block = material.slice(idx, idx + n);
      const vecNums = block.split("").map((ch) => charToNum(ch));
      const vecCol = vecNums.map((v) => [v]);
      const enc = matMul(keyMat, vecCol, 26); // n x 1
      const outNums = enc.map((r) => r[0]);
      const outBlock = outNums.map((v) => numToChar(v)).join("");
      out += outBlock;

      lines.push(`Block ${String(blocksShown + 1)}: "${block}" → [${vecNums.join(", ")}]^T`);
      lines.push(`Compute: result = K * v (mod 26)`);
      for (let r = 0; r < n; r++) lines.push(`  row ${r + 1}: ${dotExplainRow(keyMat[r], vecNums)}`);
      lines.push(`Result: [${outNums.join(", ")}]^T → "${outBlock}"`);
      lines.push("");
      blocksShown++;
    }

    return { out, steps: lines.join("\n") };
  }

  function initHillMatrixUI() {
    const sizeEl = $("hill-size");
    const matrixWrap = $("hill-matrix");

    function makeCell(value) {
      const input = document.createElement("input");
      input.type = "number";
      input.step = "1";
      input.value = String(value);
      input.setAttribute("inputmode", "numeric");
      return input;
    }

    function defaultMatrix(n) {
      if (n === 2) return [[3, 3], [2, 5]];
      // A common invertible 3x3 example (det=441 => 25 mod 26, invertible)
      return [
        [6, 24, 1],
        [13, 16, 10],
        [20, 17, 15],
      ];
    }

    function render() {
      const n = Number(sizeEl.value);
      const def = defaultMatrix(n);
      matrixWrap.innerHTML = "";
      matrixWrap.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          matrixWrap.appendChild(makeCell(def[r][c]));
        }
      }
    }

    sizeEl.addEventListener("change", () => {
      render();
      setStatus("Hill key size updated.", "ok");
    });

    render();
  }

  function readHillKey() {
    const sizeEl = $("hill-size");
    const n = Number(sizeEl.value);
    const cells = Array.from($("hill-matrix").querySelectorAll("input"));
    if (cells.length !== n * n) throw new Error("Matrix UI mismatch.");

    const key = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) {
        const v = Number(cells[r * n + c].value);
        if (!Number.isFinite(v) || !Number.isInteger(v)) throw new Error("Matrix values must be integers.");
        row.push(mod(v, 26));
      }
      key.push(row);
    }
    return key;
  }

  function initHill() {
    initHillMatrixUI();

    const modeEl = $("hill-mode");
    const inputEl = $("hill-input");
    const outputEl = $("hill-output");
    const padEl = $("hill-padding");
    const calcBodyEl = $("hill-calc-body");

    function run() {
      try {
        const key = readHillKey();
        const mode = modeEl.value;
        const { out, steps } = hillTransformWithSteps(inputEl.value, key, mode, padEl.value);
        outputEl.value = out;
        if (calcBodyEl) calcBodyEl.textContent = clampText(steps, 20000).text;
        // Fire-and-forget log to backend (if running).
        postJson("/api/hill", { mode, size: key.length, key, padding: padEl.value, text: inputEl.value });
        setStatus("Hill " + mode + " done.", "ok");
      } catch (e) {
        outputEl.value = "";
        if (calcBodyEl) calcBodyEl.textContent = "";
        setStatus(e?.message || "Hill failed.", "error");
      }
    }

    $("hill-run").addEventListener("click", run);
    inputEl.addEventListener("input", () => run());
    padEl.addEventListener("input", () => run());
    $("hill-matrix").addEventListener("input", () => run());
    modeEl.addEventListener("change", () => run());

    $("hill-clear").addEventListener("click", () => {
      inputEl.value = "";
      outputEl.value = "";
      if (calcBodyEl) calcBodyEl.textContent = "";
      setStatus("");
    });

    $("hill-copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(outputEl.value || "");
        setStatus("Copied Hill output to clipboard.", "ok");
      } catch {
        setStatus("Copy failed (browser blocked clipboard).", "error");
      }
    });

    run();
  }

  // ---------- Boot ----------
  document.addEventListener("DOMContentLoaded", () => {
    // Guard: require login before using the simulator UI.
    if (window.Auth?.requireAuth) {
      const ok = window.Auth.requireAuth({ redirectTo: "login.html", next: "index.html" });
      if (!ok?.ok) return;
    }
    initTheme();
    window.Auth?.renderHeader?.(document.getElementById("auth-actions"));
    initTabs();
    initCaesar();
    initHill();
    setStatus("Ready.", "ok");
  });
})();
