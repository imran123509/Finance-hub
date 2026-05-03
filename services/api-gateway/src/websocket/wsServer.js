import WebSocket from 'ws';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { redisSubscribe } from '../utils/redis.js';

class WebSocketServer {
  constructor(httpServer) {
    this.wss = new WebSocket.Server({ server: httpServer });
    this.clients = new Map();
    this.subscriptions = new Map();
    this.heartbeatInterval = null;

    this.setupEventHandlers();
    logger.info('WebSocket server initialized', { service: 'websocket' });
  }

  setupEventHandlers() {
    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req);
    });

    this.wss.on('error', (error) => {
      logger.error('WebSocket server error', {
        service: 'websocket',
        error: error.message,
      });
    });

    this.startHeartbeat();
  }

  handleConnection(ws, req) {
    const correlationId = req.headers['x-correlation-id'] || 'unknown';
    const url = new URL(req.url, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    // Authenticate WebSocket connection
    let user = null;
    if (token) {
      try {
        user = jwt.verify(token, config.jwtSecret);
        logger.debug('WebSocket client authenticated', {
          service: 'websocket',
          userId: user.userId,
          correlationId,
        });
      } catch (error) {
        logger.warn('WebSocket authentication failed', {
          service: 'websocket',
          error: error.message,
          correlationId,
        });
        ws.close(1008, 'Unauthorized');
        return;
      }
    } else {
      logger.warn('WebSocket connection without token', {
        service: 'websocket',
        correlationId,
      });
      ws.close(1008, 'Unauthorized');
      return;
    }

    // Store client connection
    const clientId = user.userId;
    const client = {
      ws,
      user,
      subscriptions: new Set(),
      lastHeartbeat: Date.now(),
      correlationId,
    };

    this.clients.set(clientId, client);

    logger.info('WebSocket client connected', {
      service: 'websocket',
      userId: clientId,
      totalConnections: this.clients.size,
      correlationId,
    });

    // Set up message handler
    ws.on('message', (data) => {
      this.handleMessage(clientId, data);
    });

    // Set up close handler
    ws.on('close', () => {
      this.handleDisconnect(clientId);
    });

    // Set up error handler
    ws.on('error', (error) => {
      logger.error('WebSocket client error', {
        service: 'websocket',
        userId: clientId,
        error: error.message,
        correlationId,
      });
    });

    // Send welcome message
    this.sendMessage(ws, {
      type: 'connection',
      status: 'connected',
      correlationId,
      message: 'WebSocket connection established',
    });
  }

  handleMessage(clientId, data) {
    const client = this.clients.get(clientId);
    if (!client) return;

    try {
      const message = JSON.parse(data.toString());
      const { type, channel } = message;

      if (type === 'subscribe') {
        this.handleSubscription(clientId, channel);
      } else if (type === 'unsubscribe') {
        this.handleUnsubscription(clientId, channel);
      } else if (type === 'ping') {
        client.lastHeartbeat = Date.now();
        this.sendMessage(client.ws, { type: 'pong' });
      } else {
        logger.warn('Unknown WebSocket message type', {
          service: 'websocket',
          userId: clientId,
          type,
          correlationId: client.correlationId,
        });
      }
    } catch (error) {
      logger.error('Error handling WebSocket message', {
        service: 'websocket',
        userId: clientId,
        error: error.message,
        correlationId: client.correlationId,
      });

      this.sendMessage(client.ws, {
        type: 'error',
        message: 'Invalid message format',
      });
    }
  }

  async handleSubscription(clientId, channel) {
    const client = this.clients.get(clientId);
    if (!client) return;

    // Validate channel name
    if (!this.isValidChannel(channel)) {
      logger.warn('Invalid channel subscription attempt', {
        service: 'websocket',
        userId: clientId,
        channel,
        correlationId: client.correlationId,
      });
      this.sendMessage(client.ws, {
        type: 'error',
        message: 'Invalid channel',
      });
      return;
    }

    if (client.subscriptions.has(channel)) {
      this.sendMessage(client.ws, {
        type: 'subscribed',
        channel,
        message: 'Already subscribed to this channel',
      });
      return;
    }

    try {
      // Subscribe to Redis channel
      const unsubscribe = await redisSubscribe(channel, (message) => {
        this.broadcastToSubscribers(channel, message);
      });

      if (unsubscribe) {
        client.subscriptions.add(channel);

        if (!this.subscriptions.has(channel)) {
          this.subscriptions.set(channel, new Set());
        }
        this.subscriptions.get(channel).add(clientId);

        logger.info('Client subscribed to channel', {
          service: 'websocket',
          userId: clientId,
          channel,
          correlationId: client.correlationId,
        });

        this.sendMessage(client.ws, {
          type: 'subscribed',
          channel,
          message: `Subscribed to ${channel}`,
        });
      } else {
        throw new Error('Failed to subscribe to Redis channel');
      }
    } catch (error) {
      logger.error('Error subscribing to channel', {
        service: 'websocket',
        userId: clientId,
        channel,
        error: error.message,
        correlationId: client.correlationId,
      });

      this.sendMessage(client.ws, {
        type: 'error',
        message: 'Failed to subscribe to channel',
      });
    }
  }

  handleUnsubscription(clientId, channel) {
    const client = this.clients.get(clientId);
    if (!client) return;

    if (!client.subscriptions.has(channel)) {
      this.sendMessage(client.ws, {
        type: 'error',
        message: 'Not subscribed to this channel',
      });
      return;
    }

    client.subscriptions.delete(channel);

    if (this.subscriptions.has(channel)) {
      this.subscriptions.get(channel).delete(clientId);
      if (this.subscriptions.get(channel).size === 0) {
        this.subscriptions.delete(channel);
      }
    }

    logger.info('Client unsubscribed from channel', {
      service: 'websocket',
      userId: clientId,
      channel,
      correlationId: client.correlationId,
    });

    this.sendMessage(client.ws, {
      type: 'unsubscribed',
      channel,
      message: `Unsubscribed from ${channel}`,
    });
  }

  handleDisconnect(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;

    // Clean up subscriptions
    for (const channel of client.subscriptions) {
      if (this.subscriptions.has(channel)) {
        this.subscriptions.get(channel).delete(clientId);
      }
    }

    this.clients.delete(clientId);

    logger.info('WebSocket client disconnected', {
      service: 'websocket',
      userId: clientId,
      totalConnections: this.clients.size,
      correlationId: client.correlationId,
    });
  }

  broadcastToSubscribers(channel, message) {
    const subscriberIds = this.subscriptions.get(channel);
    if (!subscriberIds) return;

    for (const clientId of subscriberIds) {
      const client = this.clients.get(clientId);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        this.sendMessage(client.ws, {
          type: 'message',
          channel,
          data: message,
        });
      }
    }
  }

  sendMessage(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      for (const [clientId, client] of this.clients) {
        if (Date.now() - client.lastHeartbeat > config.websocket.heartbeatInterval * 2) {
          logger.warn('WebSocket client heartbeat timeout', {
            service: 'websocket',
            userId: clientId,
            correlationId: client.correlationId,
          });
          client.ws.close(1000, 'Heartbeat timeout');
        } else if (client.ws.readyState === WebSocket.OPEN) {
          this.sendMessage(client.ws, { type: 'ping' });
        }
      }
    }, config.websocket.heartbeatInterval);
  }

  isValidChannel(channel) {
    const validChannels = [
      'market-data',
      'trades',
      'portfolio-updates',
      'alerts',
      'order-updates',
    ];

    return validChannels.some(
      (validChannel) => channel === validChannel || channel.startsWith(`${validChannel}:`)
    );
  }

  getConnectionStats() {
    return {
      totalConnections: this.clients.size,
      totalSubscriptions: this.subscriptions.size,
      subscriptionDetails: Array.from(this.subscriptions.entries()).map(
        ([channel, subscribers]) => ({
          channel,
          subscriberCount: subscribers.size,
        })
      ),
    };
  }

  async shutdown() {
    logger.info('Shutting down WebSocket server', { service: 'websocket' });

    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    for (const [clientId, client] of this.clients) {
      client.ws.close(1001, 'Server shutdown');
    }

    this.clients.clear();
    this.subscriptions.clear();

    return new Promise((resolve, reject) => {
      this.wss.close((error) => {
        if (error) {
          logger.error('Error closing WebSocket server', {
            service: 'websocket',
            error: error.message,
          });
          reject(error);
        } else {
          logger.info('WebSocket server closed', { service: 'websocket' });
          resolve();
        }
      });
    });
  }
}

export { WebSocketServer };
export default WebSocketServer;
