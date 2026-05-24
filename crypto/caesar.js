function mod(n, m) {
  return ((n % m) + m) % m;
}

function shiftChar(ch, shift) {
  const code = ch.charCodeAt(0);
  if (code >= 65 && code <= 90) return String.fromCharCode(65 + mod(code - 65 + shift, 26));
  if (code >= 97 && code <= 122) return String.fromCharCode(97 + mod(code - 97 + shift, 26));
  return ch;
}

export function caesarTransform(text, shiftSigned) {
  const s = String(text ?? "");
  let out = "";
  for (const ch of s) out += shiftChar(ch, shiftSigned);
  return out;
}

