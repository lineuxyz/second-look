const assert = require('node:assert');
const test = require('node:test');
const { slugify } = require('../src/slug');

test('lowercases and joins words with dashes', () => {
  assert.strictEqual(slugify('Hello World'), 'hello-world');
});
