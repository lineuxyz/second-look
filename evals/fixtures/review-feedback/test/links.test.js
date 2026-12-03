const assert = require('node:assert');
const test = require('node:test');
const { profileUrl, addTag } = require('../src/links');

test('profile url escapes special characters', () => {
  assert.strictEqual(profileUrl('ana b/c'), 'https://example.com/u/ana%20b%2Fc');
});

test('adds a tag', () => {
  assert.deepStrictEqual(addTag(['a'], 'b'), ['a', 'b']);
});
