const express = require('express');
const { findUser } = require('../users');

const router = express.Router();

router.delete('/admin/accounts/:id', async (req, res, next) => {
  try {
    const user = await findUser(req.params.id);
    if (!user) return res.status(404).json({ error: 'no such user' });
    // ... deletion elided in this excerpt
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
