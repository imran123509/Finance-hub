import { Kafka } from 'kafkajs';
import config from '../config/index.js';
import logger from './logger.js';

const kafka = new Kafka({
  clientId: config.KAFKA.clientId,
  brokers: config.KAFKA.brokers,
  connectionTimeout: config.KAFKA.connectionTimeout,
  requestTimeout: config.KAFKA.requestTimeout,
  retry: {
    initialRetryTime: 100,
    retries: 8,
    multiplier: 2,
    randomizationFactor: 0.2,
  },
});

let producer = null;
let consumer = null;

/**
 * Initialize Kafka producer
 */
export async function initializeProducer() {
  try {
    producer = kafka.producer({
      idempotent: true,
      maxInFlightRequests: 5,
      compression: 1, // Gzip
    });
    await producer.connect();
    logger.info('Kafka producer connected');
  } catch (error) {
    logger.error('Failed to initialize Kafka producer', error);
    throw error;
  }
}

/**
 * Initialize Kafka consumer
 */
export async function initializeConsumer(groupId, topics, messageHandler) {
  try {
    consumer = kafka.consumer({
      groupId,
      sessionTimeout: 30000,
      rebalanceTimeout: 60000,
    });

    await consumer.connect();
    logger.info(`Kafka consumer connected with group: ${groupId}`);

    await consumer.subscribe({ topics, fromBeginning: false });
    logger.info(`Kafka consumer subscribed to topics: ${topics.join(', ')}`);

    await consumer.run({
      autoCommit: true,
      autoCommitInterval: 5000,
      autoCommitThreshold: 10,
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const value = JSON.parse(message.value.toString());
          logger.debug(`Received message from topic ${topic}`, { value });
          await messageHandler(topic, value, message);
        } catch (error) {
          logger.error(`Error processing message from topic ${topic}`, error);
        }
      },
    });
  } catch (error) {
    logger.error('Failed to initialize Kafka consumer', error);
    throw error;
  }
}

/**
 * Send message to Kafka topic
 */
export async function sendMessage(topic, messages) {
  if (!producer) {
    throw new Error('Kafka producer not initialized');
  }

  try {
    const formattedMessages = messages.map((message) => ({
      key: message.key || null,
      value: JSON.stringify(message),
      headers: message.headers || {},
      timestamp: Date.now(),
    }));

    const result = await producer.send({
      topic,
      messages: formattedMessages,
      timeout: 30000,
      acks: -1, // All replicas must acknowledge
      retries: 3,
    });

    logger.debug(`Message sent to topic ${topic}`, { result });
    return result;
  } catch (error) {
    logger.error(`Failed to send message to topic ${topic}`, error);
    throw error;
  }
}

/**
 * Disconnect Kafka producer
 */
export async function disconnectProducer() {
  if (producer) {
    await producer.disconnect();
    logger.info('Kafka producer disconnected');
  }
}

/**
 * Disconnect Kafka consumer
 */
export async function disconnectConsumer() {
  if (consumer) {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
  }
}

export { kafka };
