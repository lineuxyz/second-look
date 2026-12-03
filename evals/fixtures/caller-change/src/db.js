// Thin wrapper over the pg pool. one() resolves to the first row or undefined.
const { Pool } = require('pg');

const pool = new Pool();

const db = {
  async one(sql, params) {
    const { rows } = await pool.query(sql, params);
    return rows[0];
  },
};

module.exports = { db };
