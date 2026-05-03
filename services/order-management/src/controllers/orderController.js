import * as orderService from '../services/orderService.js';
import * as orderModel from '../models/order.js';
import * as executionService from '../services/executionService.js';
import logger from '../utils/logger.js';

/**
 * POST / - Place new order
 */
export async function placeOrder(req, res) {
  try {
    const { userId, symbol, side, type, quantity, price, strategyId } = req.body;

    // Validate required fields
    if (!userId || !symbol || !side || !type || !quantity) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['userId', 'symbol', 'side', 'type', 'quantity'],
      });
    }

    const order = await orderService.placeOrder({
      userId,
      symbol,
      side,
      type,
      quantity: parseFloat(quantity),
      price: price ? parseFloat(price) : null,
      strategyId,
    });

    logger.info('Order placed via API', { orderId: order.id, userId });

    res.status(201).json({
      success: true,
      data: order,
    });
  } catch (error) {
    logger.error('Place order error', error);
    res.status(400).json({
      error: error.message,
    });
  }
}

/**
 * GET / - List orders with optional filters
 */
export async function listOrders(req, res) {
  try {
    const { userId, status, symbol, startDate, endDate, limit = 50, offset = 0 } = req.query;

    if (!userId) {
      return res.status(400).json({
        error: 'userId is required',
      });
    }

    const filters = {
      status,
      symbol,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      limit: Math.min(parseInt(limit) || 50, 200),
      offset: parseInt(offset) || 0,
      sortBy: req.query.sortBy || 'created_at',
      sortOrder: req.query.sortOrder || 'DESC',
    };

    const orders = await orderModel.getOrdersByUser(userId, filters);

    res.json({
      success: true,
      data: orders,
      pagination: {
        limit: filters.limit,
        offset: filters.offset,
        count: orders.length,
      },
    });
  } catch (error) {
    logger.error('List orders error', error);
    res.status(500).json({
      error: error.message,
    });
  }
}

/**
 * GET /:id - Get single order
 */
export async function getOrder(req, res) {
  try {
    const { id } = req.params;
    const order = await orderService.getOrderWithFills(id);

    if (!order) {
      return res.status(404).json({
        error: 'Order not found',
      });
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    logger.error(`Get order error: ${req.params.id}`, error);
    res.status(500).json({
      error: error.message,
    });
  }
}

/**
 * GET /active - Get user's active orders
 */
export async function getActiveOrders(req, res) {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({
        error: 'userId is required',
      });
    }

    const orders = await orderModel.getActiveOrdersByUser(userId);

    res.json({
      success: true,
      data: orders,
      count: orders.length,
    });
  } catch (error) {
    logger.error('Get active orders error', error);
    res.status(500).json({
      error: error.message,
    });
  }
}

/**
 * DELETE /:id - Cancel order
 */
export async function cancelOrderHandler(req, res) {
  try {
    const { id } = req.params;
    const { userId, reason } = req.body;

    if (!userId) {
      return res.status(400).json({
        error: 'userId is required',
      });
    }

    const order = await orderService.cancelOrder(id, userId, reason);

    if (!order) {
      return res.status(404).json({
        error: 'Order not found or cannot be cancelled in current state',
      });
    }

    logger.info('Order cancelled via API', { orderId: id, userId });

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    logger.error(`Cancel order error: ${req.params.id}`, error);
    res.status(400).json({
      error: error.message,
    });
  }
}

/**
 * GET /history - Order history with pagination
 */
export async function getOrderHistory(req, res) {
  try {
    const { userId, limit = 100, offset = 0 } = req.query;

    if (!userId) {
      return res.status(400).json({
        error: 'userId is required',
      });
    }

    const filters = {
      limit: Math.min(parseInt(limit) || 100, 500),
      offset: parseInt(offset) || 0,
      sortBy: 'created_at',
      sortOrder: 'DESC',
    };

    const orders = await orderModel.getOrdersByUser(userId, filters);

    res.json({
      success: true,
      data: orders,
      pagination: {
        limit: filters.limit,
        offset: filters.offset,
        count: orders.length,
      },
    });
  } catch (error) {
    logger.error('Get order history error', error);
    res.status(500).json({
      error: error.message,
    });
  }
}

/**
 * GET /stats - Get user order statistics
 */
export async function getOrderStats(req, res) {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({
        error: 'userId is required',
      });
    }

    const stats = await orderService.getUserOrderStats(userId);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    logger.error('Get order stats error', error);
    res.status(500).json({
      error: error.message,
    });
  }
}

/**
 * POST /execute-queue - Manually trigger order queue processing
 */
export async function executeQueueHandler(req, res) {
  try {
    const result = await executionService.processOrderQueue();

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error('Execute queue error', error);
    res.status(500).json({
      error: error.message,
    });
  }
}

/**
 * GET /market-data/:symbol - Get simulated market data
 */
export async function getMarketData(req, res) {
  try {
    const { symbol } = req.params;

    if (!symbol) {
      return res.status(400).json({
        error: 'symbol is required',
      });
    }

    const marketData = executionService.simulateMarketData(symbol);

    res.json({
      success: true,
      data: marketData,
    });
  } catch (error) {
    logger.error('Get market data error', error);
    res.status(500).json({
      error: error.message,
    });
  }
}

/**
 * POST /test/fill - Test endpoint to manually fill an order
 */
export async function testFillOrder(req, res) {
  try {
    const { orderId, quantity, price } = req.body;

    if (!orderId || !quantity || !price) {
      return res.status(400).json({
        error: 'orderId, quantity, and price are required',
      });
    }

    const order = await orderService.fillOrder(orderId, quantity, price);

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    logger.error('Test fill order error', error);
    res.status(400).json({
      error: error.message,
    });
  }
}

/**
 * Health check endpoint
 */
export async function healthCheck(req, res) {
  res.json({
    status: 'healthy',
    service: 'order-management',
    timestamp: new Date().toISOString(),
  });
}
