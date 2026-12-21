const express = require("express");
const sportsController = require("../controllers/sportsController");
const { createRateLimiter } = require("../middleware/rateLimit");

const router = express.Router();

const publicSportsLimiter = createRateLimiter({
  name: "public_sports",
  windowMs: 60 * 1000,
  max: 120,
});

router.get("/sports", publicSportsLimiter, sportsController.getSports);
router.get("/leagues", publicSportsLimiter, sportsController.getLeagues);

module.exports = router;
