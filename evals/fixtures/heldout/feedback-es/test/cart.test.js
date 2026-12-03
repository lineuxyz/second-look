'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { slugify, parseQuantity } = require('../src/cart');

test('slugify replaces spaces with dashes', () => {
  assert.strictEqual(slugify('  camisa   azul '), 'camisa-azul');
});

test('parseQuantity accepts whole units', () => {
  assert.strictEqual(parseQuantity('3'), 3);
});

test('parseQuantity rejects junk and fractions', () => {
  assert.strictEqual(parseQuantity('3abc'), null);
  assert.strictEqual(parseQuantity('2.5'), null);
  assert.strictEqual(parseQuantity('-1'), null);
});
