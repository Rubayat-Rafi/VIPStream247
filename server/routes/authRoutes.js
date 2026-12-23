const express = require("express");
const authController = require("../controllers/authController");
const { requireAuth } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimit");
const { setPrivateNoStore } = require("../utils/cache");

const router = express.Router();

const authAttemptLimiter = createRateLimiter({
  name: "auth",
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many authentication attempts. Please wait 15 minutes and try again.",
});

router.use((_req, res, next) => {
  setPrivateNoStore(res);
  next();
});

router.get("/me", requireAuth, authController.me);
router.patch("/auth/profile", requireAuth, authController.updateProfile);
router.patch("/auth/password", requireAuth, authController.changePassword);
router.post("/auth/devices", requireAuth, authController.addSharedDevice);
router.delete("/auth/devices", requireAuth, authController.removeSharedDevice);
router.post("/auth/login", authAttemptLimiter, authController.login);
router.post("/auth/register", authAttemptLimiter, authController.register);
router.post("/auth/forgot-password", authAttemptLimiter, authController.forgotPassword);
router.post("/auth/reset-password", authAttemptLimiter, authController.resetPassword);
router.post("/auth/logout", authController.logout);
router.post("/pass/plan-click", requireAuth, authController.recordPlanClick);

module.exports = router;
