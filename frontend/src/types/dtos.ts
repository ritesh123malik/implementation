// ─── Shared Frontend/Backend DTOs ─────────────────────────────────────────────
// These structures match backend/src/types.ts outputs from the server.

export interface FeedItem {
    rowIndex: number;         // maps to row_seq
    id?: number | string;
    type: 'Lost' | 'Found';
    item: string;
    desc: string;             // description + optional " Phone: {phone}" suffix (compat)
    email: string;
    image: string;            // always a string (empty string if none)
    lat: string;
    lng: string;
    date: string;             // ISO string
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

export interface UserProfile {
    // Expected frontend user profile shape mapping to users row in DB
    id: string;
    email: string;
    is_admin: boolean;
    created_at: string;
}

export interface AnalyticsData {
    // Assuming matching existing analytics payloads
    totalItems: number;
    resolvedItems: number;
    activeUsers: number;
    // ... Any other reporting fields
    [key: string]: unknown;
}

export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}
