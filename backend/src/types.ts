import { Request } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';

// ─── Database Row Types ───────────────────────────────────────────────────────

export interface UserRow {
    id: string;
    email: string;
    firebase_uid: string | null;
    display_name: string | null;
    is_admin: boolean;
    is_banned: boolean;
    karma: number;
    email_notifications_enabled: boolean;
    created_at: Date;
    last_seen_at: Date | null;
    deleted_at: Date | null;
}

export interface ItemRow {
    id: string;
    row_seq: number;              // stable integer → frontend rowIndex
    type: 'Lost' | 'Found';
    item: string;
    description: string;          // WITHOUT phone suffix (phone is separate column)
    phone: string | null;         // extracted from legacy desc; digits only
    reporter_email: string;       // FK to users.email
    reporter_uid: string;         // Firebase UID (sentinel 'migrated' for ETL rows)
    image_url: string | null;
    lat: number | null;
    lng: number | null;
    status: 'Open' | 'Resolved' | 'Expired';
    resolved_by_email: string | null;
    resolved_at: Date | null;
    created_at: Date;
    is_anonymous: boolean;
    deleted_at: Date | null;
}

export interface BroadcastRow {
    id: string;
    subject: string;
    message: string;
    sent_by: string;
    recipient_count: number | null;
    sent_at: Date;
}

export interface ClaimRow {
    id: string;
    item_id: string;
    claimant_email: string;
    claimant_uid: string;
    message: string;
    proof_description: string | null;
    status: 'pending' | 'approved' | 'rejected';
    created_at: Date;
    resolved_at: Date | null;
}

// ─── Frontend-Compatible Response Shapes ─────────────────────────────────────
// These shapes EXACTLY match what the existing index.html frontend expects.

export interface FeedItem {
    rowIndex: number;         // maps to row_seq
    type: 'Lost' | 'Found';
    item: string;
    desc: string;             // description + optional " Phone: {phone}" suffix (compat)
    email: string;
    image: string;            // always a string (empty string if none)
    lat: string;
    lng: string;
    date: string;             // ISO string (maps to happened_at)
    status: 'Open' | 'Resolved';
    is_anonymous: boolean;
    created_at: string;
    happened_at: string;
}

export interface Claim {
    id: string;
    item_id: string;
    claimant_email: string;
    claimant_uid: string;
    message: string;
    proof_description?: string;
    status: 'pending' | 'approved' | 'rejected';
    created_at: string;
    resolved_at?: string;
}

export interface SuccessResponse {
    result: 'success';
    message?: string;
}

export interface ListResponse {
    status: 'success';
    data: FeedItem[];
    pagination: {
        next_cursor?: number | null;
        has_more: boolean;
        total: number;
        page: number;
        limit: number;
    };
}

// ─── Request Extensions ───────────────────────────────────────────────────────

export interface AuthenticatedRequest extends Request {
    /**
     * Attached by verifyToken (Stage 1).
     * Raw decoded Firebase ID token — do NOT use for authz decisions.
     * Use req.user (populated by mapRole from the DB) instead.
     */
    firebaseToken?: DecodedIdToken;

    /**
     * Attached by mapRole (Stage 2).
     * Fully resolved from PostgreSQL — the only safe source for authz.
     * Optional here so AuthenticatedRequest is compatible with RequestHandler.
     * All routes that access req.user run AFTER the auth middleware chain.
     */
    user?: {
        uid: string;
        email: string;
        is_admin: boolean;           // from users.is_admin in PostgreSQL
        role: 'admin' | 'student';   // derived from is_admin
    };
}

// ─── API Payload Schemas (Zod types inferred from validators.ts) ───────────────
// See src/middleware/validate.ts for the actual Zod schemas.

export interface ReportPayload {
    action?: string;
    type: 'Lost' | 'Found';
    item: string;
    desc: string;
    lat?: string;
    lng?: string;
    email: string;
    reporter: string;
    image?: string;
}

export interface ResolvePayload {
    rowIndex?: number;
    adminEmail: string;
}

export interface RegisterUserPayload {
    email: string;
}

export interface BroadcastPayload {
    subject: string;
    message: string;
    adminEmail: string;
}
