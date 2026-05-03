import winston from 'winston';
import { config } from '../config/index.js';

const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

winston.addColors(colors);

const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.printf((info) => {
    const { timestamp, level, message, ...args } = info;
    const ts = timestamp.slice(0, 19).replace('T', ' ');
    return JSON.stringify({
      timestamp: ts,
      level: level.toUpperCase(),
      message,
      ...args,
    });
  })
);

const transports = [
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize({ all: true }),
      winston.format.printf((info) => {
        const { timestamp, level, message, ...args } = info;
        const ts = timestamp.slice(0, 19).replace('T', ' ');
        const argsString = Object.keys(args).length ? JSON.stringify(args, null, 2) : '';
        return `${ts} [${level}]: ${message} ${argsString}`;
      })
    ),
  }),
];

if (config.nodeEnv !== 'development') {
  transports.push(
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      format,
    }),
    new winston.transports.File({
      filename: 'logs/all.log',
      format,
    })
  );
}

const logger = winston.createLogger({
  level: config.logging.level,
  levels,
  format,
  transports,
});

export { logger };
export default logger;
