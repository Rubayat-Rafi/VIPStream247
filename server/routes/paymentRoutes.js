const express = require("express");
const paymentController = require("../controllers/paymentController");
const { createRateLimiter } = require("../middleware/rateLimit");

const router = express.Router();

const webhookLimiter = createRateLimiter({
  name: "webhook",
  windowMs: 60 * 1000,
  max: 30,
  message: "Webhook rate limit exceeded.",
});

router.post("/payment/offer-webhook", webhookLimiter, paymentController.offerWebhook);

module.exports = router;
