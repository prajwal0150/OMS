import type { NextFunction, Request, Response } from 'express';

/**
 * Strips MongoDB operator keys from client input.
 *
 * Express's query parser turns `?status[$ne]=x` into `{ status: { $ne: 'x' } }`,
 * and several list filters pass query values straight into a Mongo filter, so
 * an operator smuggled in that way would change what a query matches. No
 * legitimate request field starts with `$` or contains a `.`, so such keys
 * are removed from body, query and params before any route sees them.
 */
const isOperatorKey = (key: string): boolean => key.startsWith('$') || key.includes('.');

const MAX_DEPTH = 20;

export const stripOperators = (value: unknown, depth = 0): unknown => {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripOperators(item, depth + 1));
  // Leave binary and date values (multer files, parsed dates) untouched.
  if (Buffer.isBuffer(value) || value instanceof Date) return value;

  const clean: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (isOperatorKey(key)) continue;
    clean[key] = stripOperators(child, depth + 1);
  }
  return clean;
};

/** Mutates in place: Express 4 exposes `req.query` as a getter-backed object. */
const sanitizeInPlace = (target: Record<string, unknown> | undefined): void => {
  if (!target || typeof target !== 'object') return;
  for (const key of Object.keys(target)) {
    if (isOperatorKey(key)) {
      delete target[key];
    } else {
      target[key] = stripOperators(target[key]);
    }
  }
};

export const sanitizeInput = (req: Request, _res: Response, next: NextFunction): void => {
  sanitizeInPlace(req.body as Record<string, unknown>);
  sanitizeInPlace(req.query as Record<string, unknown>);
  sanitizeInPlace(req.params as Record<string, unknown>);
  next();
};
