import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../types';

const router = Router();

/**
 * POST /api/auth/register
 * Lightweight endpoint for registration rate limiting.
 * The actual user UPSERT happens in POST /api/users.
 * This route is used to track and throttle registration attempts per IP.
 */
router.post('/register', (_req: AuthenticatedRequest, res: Response) => {
    res.json({ status: 'success', message: 'Registration attempt logged' });
});

/**
 * POST /api/auth/login
 * Lightweight endpoint for login rate limiting.
 * Successful login is actually handled client-side by Firebase.
 * This route is used to track and throttle login attempts per IP.
 */
router.post('/login', (_req: AuthenticatedRequest, res: Response) => {
    res.json({ status: 'success', message: 'Login attempt logged' });
});

export default router;
