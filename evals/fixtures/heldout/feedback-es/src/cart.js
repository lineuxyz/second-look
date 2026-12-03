'use strict';

function slugify(name) {
  return name.trim().replace(/\s+/g, '-');
}

function parseQuantity(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

module.exports = { slugify, parseQuantity };
