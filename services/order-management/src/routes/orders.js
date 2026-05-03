import express from 'express';
import * as orderController from '../controllers/orderController.js';

const router = express.Router();

/**
 * Order management routes
 */

// Place new order
router.post('/', orderController.placeOrder);

// List orders with filters
router.get('/', orderController.listOrders);

// Get active orders
router.get('/active', orderController.getActiveOrders);

// Get order history
router.get('/history', orderController.getOrderHistory);

// Get order statistics
router.get('/stats', orderController.getOrderStats);

// Execute order queue (manual trigger)
router.post('/execute-queue', orderController.executeQueueHandler);

// Get market data
router.get('/market-data/:symbol', orderController.getMarketData);

// Get single order
router.get('/:id', orderController.getOrder);

// Cancel order
router.delete('/:id', orderController.cancelOrderHandler);

// Test endpoint: manually fill order
router.post('/test/fill', orderController.testFillOrder);

export default router;
