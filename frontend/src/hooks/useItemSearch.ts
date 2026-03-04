import { useState, useEffect, useCallback, useRef } from 'react';
import { apiService } from '../services/apiService';
import type { FeedItem } from '../types';

interface SearchParams {
    search?: string;
    category?: string;
    status?: string;
    page: number;
    limit: number;
}

export const useItemSearch = (initialParams: Partial<SearchParams> = {}) => {
    const [items, setItems] = useState<FeedItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [total, setTotal] = useState(0);

    const [params, setParams] = useState<SearchParams>({
        search: '',
        category: 'All',
        status: 'Open',
        page: 1,
        limit: 20,
        ...initialParams
    });

    const isFirstRender = useRef(true);

    const fetchItems = useCallback(async (isLoadMore = false) => {
        setLoading(true);
        setError(null);
        try {
            const currentParams = {
                ...params,
                status: params.status === 'All' ? 'Open,Resolved,Expired' : params.status,
                category: params.category === 'All' ? undefined : params.category,
                page: isLoadMore ? params.page + 1 : 1
            };

            const response = await apiService.getItems({
                search: currentParams.search || undefined,
                category: currentParams.category,
                status: currentParams.status,
                page: currentParams.page,
                limit: params.limit
            });

            if (isLoadMore) {
                setItems(prev => [...prev, ...response.data]);
                setParams(prev => ({ ...prev, page: currentParams.page }));
            } else {
                setItems(response.data);
                setParams(prev => ({ ...prev, page: 1 }));
            }

            setHasMore(response.pagination.has_more);
            setTotal(response.pagination.total);
        } catch (err: any) {
            setError(err.message || 'Failed to fetch items');
        } finally {
            setLoading(false);
        }
    }, [params]);

    // Handle initial fetch and param changes with debounce for search
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            fetchItems();
            return;
        }

        const handler = setTimeout(() => {
            fetchItems();
        }, 300);

        return () => clearTimeout(handler);
    }, [params.search, params.category, params.status]);

    const loadMore = () => {
        if (!loading && hasMore) {
            fetchItems(true);
        }
    };

    const updateParams = (newParams: Partial<SearchParams>) => {
        setParams(prev => ({ ...prev, ...newParams, page: 1 }));
    };

    return {
        items,
        loading,
        error,
        hasMore,
        total,
        params,
        updateParams,
        loadMore,
        refresh: () => fetchItems()
    };
};
