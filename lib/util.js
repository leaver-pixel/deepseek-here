'use strict';

function log(...args) {
  const ts = new Date().toISOString();
  console.log(`[${ts}]`, ...args);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripFormatting(text) {
  return String(text)
    .replace(/\u00a7./g, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeChat(text, maxChars = 230) {
  let out = stripFormatting(text);
  if (out.length > maxChars) {
    out = out.slice(0, Math.max(1, maxChars - 1)).trimEnd() + '…';
  }
  return out;
}

function isArabic(text) {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function formatPos(pos) {
  if (!pos) return 'unknown';
  return `(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)})`;
}

module.exports = { log, sleep, stripFormatting, sanitizeChat, isArabic, randomInt, formatPos };
