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
import type { User, AnalyticsSummary, ApiResponse } from '../types';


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
    getItems: (cursor: number | null = null, limit: number = 20) => {
        const query = new URLSearchParams({
            limit: limit.toString(),
            ...(cursor && { cursor: cursor.toString() })
        });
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
     * Upload & Images
     */
    getUploadSignature: () => {
        return apiFetch<{ timestamp: number; signature: string }>('/upload/sign', {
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
    }
};
