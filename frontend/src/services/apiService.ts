/**
 * apiService.ts
 * 
 * Centralized API communication layer.
 * All requests to the backend MUST go through this service to ensure:
 * 1. Consistent error handling
 * 2. Automatic Firebase ID Token injection
 * 3. Centralized URL management
 */

const API_BASE_URL = '/api';

import type {
    ListResponse,
    SuccessResponse,
} from '../types/dtos';
import type { User, AnalyticsSummary, ApiResponse, FeedItem, Claim } from '../types';


interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}


// ─── Token Management ────────────────────────────────────────────────────────

/**
 * Gets the current Firebase ID Token.
 * This is called before every authenticated request.
 * If the user isn't logged in, returns null.
 */
async function getAuthToken(): Promise<string | null> {
    try {
        const user = window.firebaseAuth?.currentUser;
        if (!user) return null;

        return await user.getIdToken();
    } catch (err) {
        console.error('[ApiService] Token retrieval failed:', err);
        return null;
    }
}

// ─── Core Fetch Wrapper ──────────────────────────────────────────────────────

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = await getAuthToken();

    const headers = new Headers(options.headers);
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }
    if (!(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Request failed with status ${response.status}`);
    }

    return response.json();
}

// ─── Public API ───────────────────────────────────────────────────────────────

export const apiService = {
    /**
     * Items
     */
    getItems: (params: {
        search?: string;
        category?: string;
        status?: string;
        location?: string;
        date_from?: string;
        date_to?: string;
        page?: number;
        limit?: number;
    } = {}) => {
        const query = new URLSearchParams();
        if (params.search) query.append('search', params.search);
        if (params.category) query.append('category', params.category);
        if (params.status) query.append('status', params.status);
        if (params.location) query.append('location', params.location);
        if (params.date_from) query.append('date_from', params.date_from);
        if (params.date_to) query.append('date_to', params.date_to);
        if (params.page) query.append('page', params.page.toString());
        if (params.limit) query.append('limit', (params.limit || 20).toString());

        return apiFetch<ListResponse>(`/items?${query.toString()}`);
    },

    createReport: (data: Record<string, unknown>) => {
        return apiFetch<SuccessResponse>('/items', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    resolveItem: (id: string | number) => {
        return apiFetch<SuccessResponse>(`/items/${id}/resolve`, {
            method: 'POST',
        });
    },

    /**
     * Claims
     */
    claimItem: (itemId: string | number, data: { message: string; proof_description?: string }) => {
        return apiFetch<ApiResponse>(`/items/${itemId}/claims`, {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    getClaimsForItem: (itemId: string | number) => {
        return apiFetch<ApiResponse<Claim[]>>(`/items/${itemId}/claims`);
    },

    updateClaim: (claimId: string, status: 'approved' | 'rejected') => {
        return apiFetch<ApiResponse<Claim>>(`/claims/${claimId}`, {
            method: 'PATCH',
            body: JSON.stringify({ status }),
        });
    },

    getMyClaims: () => {
        return apiFetch<ApiResponse<Claim[]>>('/claims/me');
    },

    /**
     * Upload & Images
     */
    getUploadSignature: () => {
        return apiFetch<{
            timestamp: number;
            signature: string;
            cloudName: string;
            apiKey: string;
            folder: string;
            publicId: string;
            allowedFormats: string;
            maxBytes: number;
            transformation: string;
        }>('/upload/sign', {
            method: 'POST',
        });
    },

    /**
     * User & Admin
     */
    registerUser: (email: string) => {
        return apiFetch<SuccessResponse>('/users', {
            method: 'POST',
            body: JSON.stringify({ email }),
        });
    },

    getUserProfile: () => {
        return apiFetch<ApiResponse<User>>('/users/me');
    },

    getAnalytics: () => {
        return apiFetch<ApiResponse<AnalyticsSummary>>('/analytics/dashboard');
    },


    sendBroadcast: (subject: string, message: string) => {
        return apiFetch<SuccessResponse>('/broadcast', {
            method: 'POST',
            body: JSON.stringify({ subject, message }),
        });
    },

    /**
     * AI Chat
     */
    chat: (messages: ChatMessage[]) => {
        return apiFetch<{ status: string; data: string }>('/ai/chat', {
            method: 'POST',
            body: JSON.stringify({ messages }),
        });
    },

    /**
     * Admin Management
     */
    adminGetItems: (params: { page?: number; limit?: number; search?: string; type?: string; status?: string }) => {
        const query = new URLSearchParams();
        if (params.page) query.append('page', params.page.toString());
        if (params.limit) query.append('limit', params.limit.toString());
        if (params.search) query.append('search', params.search);
        if (params.type) query.append('type', params.type);
        if (params.status) query.append('status', params.status);

        return apiFetch<ApiResponse<{ items: FeedItem[], total: number }>>(`/admin/items?${query.toString()}`);
    },

    adminUpdateItem: (id: string | number, data: Partial<FeedItem>) => {
        return apiFetch<ApiResponse>(`/admin/items/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    },

    adminDeleteItem: (id: string | number) => {
        return apiFetch<ApiResponse>(`/admin/items/${id}`, {
            method: 'DELETE',
        });
    },

    getUserProfileDetails: () => {
        return apiFetch<ApiResponse<{
            profile: {
                email: string;
                member_since: string;
                karma: number;
                email_notifications_enabled: boolean;
                stats: { reported: number; resolved: number };
            };
            items: {
                reported: FeedItem[];
                resolved: FeedItem[];
            };
        }>>('/users/profile');
    },

    updateUserProfile: (data: { email_notifications_enabled: boolean }) => {
        return apiFetch<ApiResponse>(`/users/me`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }
};
