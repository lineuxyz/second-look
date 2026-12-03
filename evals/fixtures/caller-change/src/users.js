const { db } = require('./db');

// Returns the user, or null when there is no user with that id.
async function findUser(id) {
  const row = await db.one('SELECT id, email, name FROM users WHERE id = $1', [id]);
  return row ?? null;
}

module.exports = { findUser };
