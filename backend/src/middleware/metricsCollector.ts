/**
 * metricsCollector.ts
 *
 * Lightweight in-process metrics collector.
 * Tracks the last 1,000 request latencies in a circular buffer,
 * and counts errors vs total requests within a rolling 1-hour window.
 *
 * Usage:
 *   1. Register metricsMiddleware globally in index.ts (before routes).
 *   2. Call getMetrics() in any route handler to read the current snapshot.
 *
 * No external dependencies. Falls back to zeros if no requests recorded yet.
 */

import { Request, Response, NextFunction } from 'express';

// ─── State ────────────────────────────────────────────────────────────────────

const MAX_BUCKET = 1_000;
const latencyBucket: number[] = [];

let totalRequests = 0;
let errorRequests = 0;
let windowStart = Date.now();

// ─── Middleware ───────────────────────────────────────────────────────────────

export function metricsMiddleware(_req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();

  res.on('finish', () => {
    const ms = Date.now() - start;

    // Circular buffer — evict oldest sample when full
    latencyBucket.push(ms);
    if (latencyBucket.length > MAX_BUCKET) latencyBucket.shift();

    totalRequests++;
    if (res.statusCode >= 500) errorRequests++;

    // Reset error/request counters every hour (simple rolling window)
    if (Date.now() - windowStart > 60 * 60 * 1_000) {
      totalRequests = 0;
      errorRequests = 0;
      windowStart = Date.now();
    }
  });

  next();
}

// ─── Reader ───────────────────────────────────────────────────────────────────

export interface MetricsSnapshot {
    p50_ms: number;
    p95_ms: number;
    p99_ms: number;
    error_rate: number;   // fraction 0–1 over current 1-hr window
    sample_size: number;   // number of latency samples in buffer
    uptime_s: number;   // process uptime in seconds
}

export function getMetrics(): MetricsSnapshot {
  const sorted = [...latencyBucket].sort((a, b) => a - b);
  const p = (pct: number): number => sorted[Math.floor(sorted.length * pct)] ?? 0;

  return {
    p50_ms: p(0.50),
    p95_ms: p(0.95),
    p99_ms: p(0.99),
    error_rate: totalRequests > 0
      ? +(errorRequests / totalRequests).toFixed(4)
      : 0,
    sample_size: latencyBucket.length,
    uptime_s: Math.floor(process.uptime()),
  };
}
