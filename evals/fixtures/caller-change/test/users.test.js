const assert = require('node:assert');
const test = require('node:test');

test('findUser returns null for a missing id (db mocked)', async () => {
  const db = require('../src/db');
  db.db.one = async () => undefined;
  const { findUser } = require('../src/users');
  assert.strictEqual(await findUser('nope'), null);
});
