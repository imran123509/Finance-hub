import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import {
  validateLoginRequest,
  validateRegisterRequest,
  validateRefreshTokenRequest,
} from '../middleware/validator.js';
import {
  login,
  register,
  refreshToken,
  logout,
} from '../controllers/authController.js';

const router = express.Router();

router.post('/register', authLimiter, validateRegisterRequest, register);
router.post('/login', authLimiter, validateLoginRequest, login);
router.post('/refresh-token', validateRefreshTokenRequest, refreshToken);
router.post('/logout', authMiddleware, logout);

export default router;
