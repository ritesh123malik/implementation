import pino from 'pino';

/**
 * Pino Logger
 * 
 * Provides high-performance structured JSON logging.
 * At 20k concurrent users, logging is a significant overhead; Pino is chosen 
 * for its low cost and standard JSON output for Loki/Elasticsearch ingestion.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    // Standardize level as string for easier filtering in Grafana/Datadog
    level: (label) => ({ level: label.toUpperCase() }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  // Redact PII to ensure compliance (GDPR/privacy)
  redact: {
    paths: ['req.headers.authorization', 'password', 'token'],
    remove: true,
  },
});

// For development, you can use pino-pretty by running:
// node your-app.js | pino-pretty
