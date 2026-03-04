export interface User {
    uid: string;
    email: string;
    name: string;
    photoURL?: string | null;
    is_admin: boolean;
    role?: 'admin' | 'student';
    karma?: number;
    stats?: {
        reported: number;
        resolved: number;
    };
}

export interface FeedItem {
    rowIndex: number;
    id?: number | string;
    type: 'Lost' | 'Found';
    item: string;
    desc: string;
    email: string;
    image: string;
    lat: string;
    lng: string;
    location?: string;
    date: string;
    status: 'Open' | 'Resolved';
}


export interface Pagination {
    next_cursor: number | null;
    has_more: boolean;
}

export interface ListResponse {
    status: 'success';
    data: FeedItem[];
    pagination: Pagination;
}

export interface ApiResponse<T = unknown> {
    status: 'success' | 'error';
    result?: 'success' | 'error';
    data?: T;
    error?: string;
    message?: string;
    meta?: {
        warnings?: Array<{
            code: string;
            message: string;
        }>;
    };
}

export interface AnalyticsSummary {
    open_count: number;
    resolved_count: number;
    lost_count: number;
    found_count: number;
    total_items?: number;
    total_users?: number;
}

export interface LeaderboardEntry {
    email: string;
    reported_count: number;
    resolved_count: number;
}

