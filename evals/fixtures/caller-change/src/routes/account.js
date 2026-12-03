const express = require('express');
const { findUser } = require('../users');

const router = express.Router();

router.get('/accounts/:id', async (req, res, next) => {
  try {
    const user = await findUser(req.params.id);
    res.json({ id: user.id, email: user.email, name: user.name });
  } catch (err) {
    next(err);
  }
});

router.get('/accounts/:id/greeting', async (req, res, next) => {
  try {
    const user = await findUser(req.params.id);
    res.json({ text: `Hello, ${user.name.split(' ')[0]}!` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
