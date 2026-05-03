import { Kafka } from 'kafkajs';
import config from '../config/index.js';
import logger from './logger.js';

let kafka;
let producer;
let consumer;
let admin;

/**
 * Initialize Kafka connection
 */
export async function initializeKafka() {
  try {
    kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      connectionTimeout: config.kafka.connectionTimeout,
      requestTimeout: config.kafka.requestTimeout,
      ssl: config.kafka.ssl ? {} : false,
      sasl: config.kafka.sasl,
      retry: {
        maxRetryTime: 30000,
        initialRetryTime: 300,
        randomizationFactor: 0.2,
        multiplier: 1.5,
        randomization: (retryTime) => retryTime * (Math.random() - 0.5) * 0.2,
      },
    });

    admin = kafka.admin();
    await admin.connect();

    logger.info('Kafka connected successfully');

    // Ensure topics exist
    const topics = Object.values(config.topics);
    const existingTopics = await admin.listTopics();

    const topicsToCreate = topics
      .filter((topic) => !existingTopics.includes(topic))
      .map((topic) => ({
        topic,
        numPartitions: 3,
        replicationFactor: 1,
      }));

    if (topicsToCreate.length > 0) {
      await admin.createTopics({
        topics: topicsToCreate,
        validateOnly: false,
      });
      logger.info('Created topics', { topics: topicsToCreate });
    }
  } catch (error) {
    logger.error('Failed to initialize Kafka', error);
    throw error;
  }
}

/**
 * Get or create Kafka producer
 */
export async function getProducer() {
  if (!producer) {
    producer = kafka.producer({
      transactionTimeout: 30000,
    });
    await producer.connect();
    logger.info('Kafka producer connected');
  }
  return producer;
}

/**
 * Get or create Kafka consumer
 */
export async function getConsumer(groupId) {
  if (!consumer) {
    consumer = kafka.consumer({
      groupId,
      allowAutoTopicCreation: false,
      retry: {
        initialRetryTime: 300,
        maxRetryTime: 30000,
      },
    });
    await consumer.connect();
    logger.info('Kafka consumer connected', { groupId });
  }
  return consumer;
}

/**
 * Publish portfolio update event
 */
export async function publishPortfolioUpdate(event) {
  try {
    const prod = await getProducer();
    await prod.send({
      topic: config.topics.portfolioUpdates,
      messages: [
        {
          key: event.userId,
          value: JSON.stringify({
            ...event,
            timestamp: new Date().toISOString(),
          }),
        },
      ],
    });
    logger.debug('Published portfolio update', { userId: event.userId });
  } catch (error) {
    logger.error('Failed to publish portfolio update', error);
  }
}

/**
 * Publish risk alert
 */
export async function publishRiskAlert(alert) {
  try {
    const prod = await getProducer();
    await prod.send({
      topic: config.topics.riskAlerts,
      messages: [
        {
          key: alert.userId,
          value: JSON.stringify({
            ...alert,
            timestamp: new Date().toISOString(),
          }),
        },
      ],
    });
    logger.warn('Published risk alert', { userId: alert.userId, alertType: alert.alertType });
  } catch (error) {
    logger.error('Failed to publish risk alert', error);
  }
}

/**
 * Subscribe to trades topic
 */
export async function subscribeTrades(callback) {
  try {
    const cons = await getConsumer('portfolio-service');
    await cons.subscribe({
      topic: config.topics.trades,
      fromBeginning: false,
    });

    await cons.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const tradeEvent = JSON.parse(message.value.toString());
          logger.debug('Received trade event', { topic, partition, symbol: tradeEvent.symbol });
          await callback(tradeEvent);
        } catch (error) {
          logger.error('Error processing trade message', error);
        }
      },
    });

    logger.info('Subscribed to trades topic');
  } catch (error) {
    logger.error('Failed to subscribe to trades', error);
    throw error;
  }
}

/**
 * Disconnect Kafka
 */
export async function disconnectKafka() {
  try {
    if (producer) {
      await producer.disconnect();
      logger.info('Kafka producer disconnected');
    }
    if (consumer) {
      await consumer.disconnect();
      logger.info('Kafka consumer disconnected');
    }
    if (admin) {
      await admin.disconnect();
      logger.info('Kafka admin disconnected');
    }
  } catch (error) {
    logger.error('Error disconnecting Kafka', error);
  }
}

export default {
  initializeKafka,
  getProducer,
  getConsumer,
  publishPortfolioUpdate,
  publishRiskAlert,
  subscribeTrades,
  disconnectKafka,
};
