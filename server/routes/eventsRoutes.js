const express = require("express");
const eventsController = require("../controllers/eventsController");
const { optionalAuth, requireAuth, requireAdmin } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimit");

const router = express.Router();

const publicEventsLimiter = createRateLimiter({
  name: "public_events",
  windowMs: 60 * 1000,
  max: 120,
});

router.get("/events", publicEventsLimiter, eventsController.listEvents);
router.get("/events/:slug", publicEventsLimiter, optionalAuth, eventsController.getEventDetail);
router.put("/events/:slug/stream", requireAuth, requireAdmin, eventsController.updateEventStream);
router.get("/search", publicEventsLimiter, eventsController.searchAll);

module.exports = router;
