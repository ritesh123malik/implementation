import { validate, reportSchema, aiChatSchema } from '../src/middleware/validate';
import { Request, Response, NextFunction } from 'express';

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function mockRes() {
    const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
    } as unknown as Response;
    return res;
}

// ─── Zod Validation Middleware Tests ──────────────────────────────────────────

describe('validate() middleware — reportSchema', () => {
    const middleware = validate(reportSchema);
    const next: NextFunction = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('passes valid report payload', () => {
        const req = {
            body: {
                type: 'Lost',
                item: 'Blue Hydroflask',
                desc: 'Left in AB1',
                email: 'test@lnmiit.ac.in',
                reporter: 'uid_abc123',
            },
        } as Request;
        const res = mockRes();

        middleware(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
    });

    it('normalizes lat/lng from strings to numbers', () => {
        const req = {
            body: {
                type: 'Lost',
                item: 'Wallet',
                desc: 'Near AB1',
                email: 'test@lnmiit.ac.in',
                reporter: 'uid123',
                lat: ' 26.9363 ',
                lng: ' 75.9235 ',
            },
        } as Request;
        const res = mockRes();

        middleware(req, res, next);

        expect(req.body.lat).toBe(26.9363);
        expect(req.body.lng).toBe(75.9235);
        expect(next).toHaveBeenCalled();
    });

    it('directly trims via schema.parse', () => {
        const data = {
            type: 'Lost',
            item: '  Wallet  ',
            desc: '  Found near gym  ',
            email: ' test@lnmiit.ac.in ',
            reporter: 'uid123',
        };
        const result = reportSchema.safeParse(data);
        if (!result.success) {
            console.log('Zod Error:', JSON.stringify(result.error.flatten(), null, 2));
        }
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.item).toBe('Wallet');
            expect(result.data.desc).toBe('Found near gym');
            expect(result.data.email).toBe('test@lnmiit.ac.in');
        }
    });

    it('trims string inputs in middleware', () => {
        const req = {
            body: {
                type: 'Lost',
                item: '  Wallet  ',
                desc: '  Found near gym  ',
                email: ' test@lnmiit.ac.in ',
                reporter: 'uid123',
            },
        } as Request;
        const res = mockRes();

        middleware(req, res, next);

        // Access the updated body
        expect(req.body.item).toBe('Wallet');
        expect(req.body.desc).toBe('Found near gym');
        expect(req.body.email).toBe('test@lnmiit.ac.in');
    });

    it('rejects out-of-range latitude', () => {
        const req = {
            body: {
                type: 'Lost',
                item: 'Wallet',
                desc: 'Near AB1',
                email: 'test@lnmiit.ac.in',
                reporter: 'uid123',
                lat: 95,
            },
        } as Request;
        const res = mockRes();

        middleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(422);
    });

    it('rejects missing required fields', () => {
        const req = { body: { type: 'Lost' } } as Request;
        const res = mockRes();

        middleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(422);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ error: 'Validation failed' })
        );
    });
});

describe('validate() middleware — aiChatSchema', () => {
    const middleware = validate(aiChatSchema);
    const next: NextFunction = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('passes valid AI chat payload', () => {
        const req = {
            body: {
                messages: [{ role: 'user', content: 'hello' }],
            },
        } as Request;
        const res = mockRes();

        middleware(req, res, next);

        expect(next).toHaveBeenCalled();
    });

    it('rejects invalid role', () => {
        const req = {
            body: {
                messages: [{ role: 'hacker', content: 'hack' }],
            },
        } as Request;
        const res = mockRes();

        middleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(422);
    });

    it('rejects empty messages array', () => {
        const req = {
            body: {
                messages: [],
            },
        } as Request;
        const res = mockRes();

        middleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(422);
    });
});

// ─── Admin Guard Tests ─────────────────────────────────────────────────────────

import { requireAdmin } from '../src/middleware/adminGuard';
import { AuthenticatedRequest } from '../src/types';

describe('requireAdmin middleware', () => {
    it('calls next() for admin users', () => {
        const req = { user: { email: 'admin@lnmiit.ac.in', uid: 'uid1', is_admin: true } } as AuthenticatedRequest;
        const res = mockRes();
        const localNext = jest.fn();

        requireAdmin(req, res, localNext);

        expect(localNext).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
    });

    it('returns 403 for non-admin users', () => {
        const req = { user: { email: 'student@lnmiit.ac.in', uid: 'uid2', is_admin: false } } as AuthenticatedRequest;
        const res = mockRes();
        const localNext = jest.fn();

        requireAdmin(req, res, localNext);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(localNext).not.toHaveBeenCalled();
    });

    it('returns 403 when user is undefined', () => {
        const req = {} as AuthenticatedRequest;
        const res = mockRes();
        const localNext = jest.fn();

        requireAdmin(req, res, localNext);

        expect(res.status).toHaveBeenCalledWith(403);
    });
});

// ─── toFeedItem compat shape test (unit) ──────────────────────────────────────

describe('FeedItem shape compatibility', () => {
    it('reconstructs desc with Phone suffix for frontend compat', () => {
        // Simulate what items.ts toFeedItem() does
        const row = {
            row_seq: 42,
            type: 'Lost' as const,
            item: 'Keys',
            description: 'Lost near gym',
            phone: '9876543210',
            email: 'test@lnmiit.ac.in',
            reporter_uid: 'uid_abc',
            image_url: null,
            lat: '26.9363',
            lng: '75.9235',
            status: 'Open' as const,
            resolved_by: null,
            resolved_at: null,
            created_at: new Date('2026-03-01T10:00:00Z'),
        };

        const desc = row.phone ? `${row.description} Phone: ${row.phone}` : row.description;

        // Frontend splits on "Phone:" — verify the reconstructed format works
        expect(desc).toContain('Phone: 9876543210');
        const parts = desc.split('Phone:');
        expect(parts.length).toBe(2);
        expect(parts[1].trim()).toBe('9876543210');
    });
});
