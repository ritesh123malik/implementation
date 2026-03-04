import { z, ZodSchema } from 'zod';
import { Request, Response, NextFunction } from 'express';
import { sanitizeHtml, sanitizeText } from '../utils/sanitizer';

/**
 * validate(schema) — Express middleware factory
 * Validates req.body against a Zod schema.
 * Returns 422 with detailed field errors on failure.
 */
export function validate<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(422).json({
        error: 'Validation failed',
        details: result.error.flatten().fieldErrors,
      });
      return;
    }
    req.body = result.data;  // replace body with the coerced/typed version
    next();
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Coordinate preprocessor:
 * Coerces strings to numbers, handles empty strings as undefined for optionality.
 */
const coordinateSchema = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return undefined;
  const num = typeof val === 'string' ? parseFloat(val.trim()) : val;
  return isNaN(num as number) ? undefined : num;
}, z.number().optional());

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const reportSchema = z.object({
  action: z.string().optional(),             // accepted but ignored (GAS compat)
  type: z.enum(['Lost', 'Found']),
  item: z.string().trim()
    .min(2, 'Item name must be at least 2 characters')
    .max(200)
    .transform(val => sanitizeText(val)),
  desc: z.string().trim()
    .min(5, 'Description must be at least 5 characters')
    .max(2000)
    .transform(val => sanitizeHtml(val)),
  lat: coordinateSchema.refine(val => val === undefined || (val >= -90 && val <= 90), 'Invalid latitude'),
  lng: coordinateSchema.refine(val => val === undefined || (val >= -180 && val <= 180), 'Invalid longitude'),
  email: z.string().trim().email().optional(),
  reporter: z.string().trim().min(1).optional(),            // Firebase UID
  image: z.string().url().optional().or(z.literal('')).default(''),
});

// P2 FIX: removed vestigial adminEmail field — handler uses req.user.email (from verified token),
// never the body field. Keeping it created false sense of validated authorization.
export const resolveSchema = z.object({
  rowIndex: z.number().int().positive().optional(),
});

export const registerUserSchema = z.object({
  action: z.string().optional(),            // accepted but ignored (GAS compat)
  email: z.string().trim().email(),
});

export const broadcastSchema = z.object({
  action: z.string().optional(),            // accepted but ignored (GAS compat)
  subject: z.string().trim().min(1).max(300).transform(val => sanitizeText(val)),
  message: z.string().trim().min(1).max(10_000).transform(val => sanitizeHtml(val)),
  adminEmail: z.string().trim().email(),
});

export const aiChatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string().trim().min(1).max(5000).transform(val => sanitizeHtml(val)),
  })).min(1),
  response_format: z.object({
    type: z.literal('json_object'),
  }).optional(),
});

export const uploadSignSchema = z.object({
  filename: z.string().optional(),
  content_type: z.string().optional(),
});

export type ReportBody = z.infer<typeof reportSchema>;
export type ResolveBody = z.infer<typeof resolveSchema>;
export type RegisterUserBody = z.infer<typeof registerUserSchema>;
export type BroadcastBody = z.infer<typeof broadcastSchema>;
export type AiChatBody = z.infer<typeof aiChatSchema>;
export type UploadSignBody = z.infer<typeof uploadSignSchema>;
