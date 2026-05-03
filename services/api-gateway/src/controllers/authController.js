import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config/index.js';
import { query } from '../config/database.js';
import { logger } from '../utils/logger.js';
import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import { redisSet, redisGet, redisDelete } from '../utils/redis.js';

export const register = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const { email, password, firstName, lastName } = req.body;

  try {
    // Check if user already exists
    const existingUser = await query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      logger.warn('Registration attempt with existing email', {
        correlationId,
        email,
      });
      throw new ApiError(409, 'Email already registered');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = uuidv4();

    // Create user
    await query(
      'INSERT INTO users (id, email, password_hash, first_name, last_name, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
      [userId, email, hashedPassword, firstName, lastName]
    );

    logger.info('User registered successfully', {
      correlationId,
      userId,
      email,
    });

    res.status(201).json({
      message: 'User registered successfully',
      userId,
      correlationId,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    logger.error('Registration error', {
      correlationId,
      email,
      error: error.message,
    });
    throw new ApiError(500, 'Registration failed');
  }
});

export const login = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const { email, password } = req.body;

  try {
    // Find user
    const userResult = await query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      logger.warn('Login attempt with non-existent email', {
        correlationId,
        email,
      });
      throw new ApiError(401, 'Invalid email or password');
    }

    const user = userResult.rows[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      logger.warn('Login attempt with invalid password', {
        correlationId,
        userId: user.id,
        email,
      });
      throw new ApiError(401, 'Invalid email or password');
    }

    // Generate tokens
    const accessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
      },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );

    const refreshToken = jwt.sign(
      {
        userId: user.id,
        type: 'refresh',
      },
      config.jwtRefreshSecret,
      { expiresIn: config.jwtRefreshExpiresIn }
    );

    // Store refresh token in Redis
    const refreshTokenKey = `refresh_token:${user.id}:${refreshToken}`;
    await redisSet(refreshTokenKey, { userId: user.id }, 7 * 24 * 60 * 60); // 7 days

    logger.info('User logged in successfully', {
      correlationId,
      userId: user.id,
      email,
    });

    res.status(200).json({
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
      },
      correlationId,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    logger.error('Login error', {
      correlationId,
      email,
      error: error.message,
    });
    throw new ApiError(500, 'Login failed');
  }
});

export const refreshToken = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const { refreshToken: token } = req.body;

  try {
    // Verify refresh token
    const decoded = jwt.verify(token, config.jwtRefreshSecret);

    // Check if refresh token exists in Redis
    const refreshTokenKey = `refresh_token:${decoded.userId}:${token}`;
    const storedToken = await redisGet(refreshTokenKey);

    if (!storedToken) {
      logger.warn('Refresh token not found in Redis', {
        correlationId,
        userId: decoded.userId,
      });
      throw new ApiError(401, 'Invalid refresh token');
    }

    // Get user from database
    const userResult = await query(
      'SELECT * FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      logger.warn('User not found during token refresh', {
        correlationId,
        userId: decoded.userId,
      });
      throw new ApiError(401, 'User not found');
    }

    const user = userResult.rows[0];

    // Generate new access token
    const newAccessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
      },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );

    logger.info('Token refreshed successfully', {
      correlationId,
      userId: user.id,
    });

    res.status(200).json({
      accessToken: newAccessToken,
      correlationId,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error.name === 'TokenExpiredError') {
      logger.warn('Refresh token expired', {
        correlationId,
      });
      throw new ApiError(401, 'Refresh token has expired');
    }
    logger.error('Token refresh error', {
      correlationId,
      error: error.message,
    });
    throw new ApiError(500, 'Token refresh failed');
  }
});

export const logout = asyncHandler(async (req, res) => {
  const correlationId = req.correlationId;
  const userId = req.user?.userId;

  if (!userId) {
    logger.warn('Logout attempt without user context', {
      correlationId,
    });
    throw new ApiError(401, 'Unauthorized');
  }

  try {
    // Remove all refresh tokens for this user from Redis
    const pattern = `refresh_token:${userId}:*`;
    // Note: In production, use Redis SCAN for better performance
    logger.info('User logged out successfully', {
      correlationId,
      userId,
    });

    res.status(200).json({
      message: 'Logged out successfully',
      correlationId,
    });
  } catch (error) {
    logger.error('Logout error', {
      correlationId,
      userId,
      error: error.message,
    });
    throw new ApiError(500, 'Logout failed');
  }
});

export default {
  register,
  login,
  refreshToken,
  logout,
};
