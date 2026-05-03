import { Kafka, logLevel, Partitioners } from 'kafkajs';
import { config } from '../config/index.js';
import { logger } from './logger.js';

let kafka = null;
let producer = null;
let consumer = null;

export const initializeKafka = async () => {
  try {
    kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      connectionTimeout: config.kafka.connectionTimeout,
      requestTimeout: config.kafka.requestTimeout,
      logLevel: config.nodeEnv === 'development' ? logLevel.DEBUG : logLevel.INFO,
    });

    logger.info('Kafka client initialized', {
      service: 'kafka',
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
    });

    return kafka;
  } catch (error) {
    logger.error('Failed to initialize Kafka', {
      service: 'kafka',
      error: error.message,
    });
    throw error;
  }
};

export const initializeProducer = async () => {
  try {
    if (!kafka) {
      await initializeKafka();
    }

    producer = kafka.producer({
      idempotent: true,
      maxInFlightRequests: 5,
      compression: 1, // GZIP compression
    });

    await producer.connect();
    logger.info('Kafka producer connected', { service: 'kafka' });

    producer.on('producer.network.request', ({ payload }) => {
      logger.debug('Kafka producer request', {
        service: 'kafka',
        topic: payload.topicName,
      });
    });

    producer.on('producer.network.request_timeout', ({ payload }) => {
      logger.warn('Kafka producer request timeout', {
        service: 'kafka',
        topic: payload.topicName,
      });
    });

    return producer;
  } catch (error) {
    logger.error('Failed to initialize Kafka producer', {
      service: 'kafka',
      error: error.message,
    });
    throw error;
  }
};

export const initializeConsumer = async (groupId) => {
  try {
    if (!kafka) {
      await initializeKafka();
    }

    consumer = kafka.consumer({
      groupId: groupId || `${config.kafka.clientId}-consumer-group`,
      sessionTimeout: 30000,
      heartbeatInterval: 10000,
    });

    await consumer.connect();
    logger.info('Kafka consumer connected', {
      service: 'kafka',
      groupId: groupId || `${config.kafka.clientId}-consumer-group`,
    });

    return consumer;
  } catch (error) {
    logger.error('Failed to initialize Kafka consumer', {
      service: 'kafka',
      error: error.message,
    });
    throw error;
  }
};

export const produceMessage = async (topic, messages) => {
  try {
    if (!producer) {
      await initializeProducer();
    }

    const result = await producer.send({
      topic,
      messages,
      timeout: 30000,
      compression: 1,
    });

    logger.info('Message produced to Kafka', {
      service: 'kafka',
      topic,
      messageCount: messages.length,
    });

    return result;
  } catch (error) {
    logger.error('Failed to produce message to Kafka', {
      service: 'kafka',
      topic,
      error: error.message,
    });
    throw error;
  }
};

export const subscribeToTopic = async (topic, callback) => {
  try {
    if (!consumer) {
      await initializeConsumer();
    }

    await consumer.subscribe({ topic, fromBeginning: false });
    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const value = JSON.parse(message.value.toString());
          await callback(value);
        } catch (error) {
          logger.error('Error processing Kafka message', {
            service: 'kafka',
            topic,
            partition,
            error: error.message,
          });
        }
      },
    });

    logger.info('Subscribed to Kafka topic', {
      service: 'kafka',
      topic,
    });
  } catch (error) {
    logger.error('Failed to subscribe to Kafka topic', {
      service: 'kafka',
      topic,
      error: error.message,
    });
    throw error;
  }
};

export const closeKafka = async () => {
  try {
    if (producer) {
      await producer.disconnect();
      logger.info('Kafka producer disconnected', { service: 'kafka' });
    }
    if (consumer) {
      await consumer.disconnect();
      logger.info('Kafka consumer disconnected', { service: 'kafka' });
    }
  } catch (error) {
    logger.error('Error closing Kafka connections', {
      service: 'kafka',
      error: error.message,
    });
  }
};

export { kafka, producer, consumer };
