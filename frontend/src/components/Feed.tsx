import React, { useState, useEffect, useCallback } from 'react';
import { ItemCard } from './ItemCard';
import { ContactHub } from './ContactHub';
import { apiService } from '../services/apiService';
import type { FeedItem, User } from '../types';


interface FeedProps {
    showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
    user: User | null;
}


export const Feed: React.FC<FeedProps> = ({ showToast, user }) => {
    const [items, setItems] = useState<FeedItem[]>([]);

    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('All');
    const [resolutionFilter, setResolutionFilter] = useState('All');
    const [search, setSearch] = useState('');
    const [nextCursor, setNextCursor] = useState<number | null>(null);
    const [hasMore, setHasMore] = useState(false);

    const fetchItems = useCallback(async (cursor: number | null = null, isLoadMore = false) => {
        try {
            setLoading(!isLoadMore);
            const response = await apiService.getItems(cursor);
            if (isLoadMore) {
                setItems(prev => [...prev, ...response.data]);
            } else {
                setItems(response.data);
            }
            setNextCursor(response.pagination?.next_cursor ?? null);
            setHasMore(response.pagination?.has_more ?? false);

        } catch (err) {
            console.error('[Feed] Fetch error:', err);
            showToast('Failed to fetch items. Please try again.', 'error');
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchItems();
    }, [fetchItems]);

    const handleResolve = async (id: string | number) => {
        try {
            await apiService.resolveItem(id);
            showToast('Item resolved successfully! 🌟', 'success');
            // Refresh local state to reflect resolution
            setItems(prev => prev.map(item =>
                (item.rowIndex === id || item.id === id) ? { ...item, status: 'Resolved' } : item
            ));
        } catch (err: unknown) {
            const error = err as Error;
            showToast(error.message || 'Failed to resolve item', 'error');
        }

    };

    const filteredItems = items.filter(item => {
        const matchesSearch = (item.item?.toLowerCase().includes(search.toLowerCase()) ||
            item.desc?.toLowerCase().includes(search.toLowerCase()));
        const matchesType = filter === 'All' || item.type === filter;
        const matchesStatus = resolutionFilter === 'All' || item.status === resolutionFilter;
        return matchesSearch && matchesType && matchesStatus;
    });

    if (loading && items.length === 0) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
                {[1, 2, 3, 4, 5, 6].map(i => (
                    <div key={i} className="h-96 glass-panel rounded-3xl opacity-50"></div>
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-24 animate-fade-slide-up">
            {/* Contact Hub Section */}
            <ContactHub />

            {/* Immersive Search & Filter Bar */}
            <div className="glass-layer-2 rounded-[3.5rem] p-4 flex flex-col lg:flex-row gap-8 items-center group relative overflow-hidden">
                {/* Spectral Glow Tracer */}
                <div className="absolute inset-0 bg-linear-to-r from-elite-primary/0 via-elite-primary/5 to-elite-primary/0 -translate-x-full group-hover:translate-x-full transition-transform duration-3000 pointer-events-none"></div>

                <div className="relative flex-1 w-full group/search">
                    <i className="fa-solid fa-compass-slashed absolute left-8 top-1/2 -translate-y-1/2 text-secondary group-focus-within/search:text-elite-primary group-focus-within/search:rotate-12 transition-all duration-350"></i>
                    <input
                        type="text"
                        placeholder="Scan for lost items, locations, signals..."
                        className="w-full pl-18 pr-8 py-6 bg-transparent text-primary placeholder:text-secondary/40 font-bold focus:outline-none transition-all placeholder:tracking-wide text-lg"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto pr-4">
                    <div className="flex items-center gap-2 glass-layer-1 p-2 rounded-[2rem] border-white/5">
                        {['All', 'Lost', 'Found'].map((t) => (
                            <button
                                key={t}
                                onClick={() => setFilter(t)}
                                className={`px-7 py-3 rounded-2xl text-micro font-black uppercase tracking-[0.3em] transition-all duration-350 ${filter === t
                                    ? 'bg-elite-primary text-white shadow-[0_0_20px_var(--color-primary)]'
                                    : 'text-secondary hover:text-primary hover:bg-white/5'
                                    }`}
                            >
                                {t}
                            </button>
                        ))}
                    </div>

                    <div className="h-10 w-px bg-white/10 mx-2 hidden lg:block"></div>

                    <div className="relative group/select w-full sm:w-auto">
                        <select
                            value={resolutionFilter}
                            onChange={(e) => setResolutionFilter(e.target.value)}
                            className="appearance-none bg-white/5 border border-white/5 text-micro font-black uppercase tracking-[0.4em] text-secondary px-10 py-4 rounded-[1.5rem] cursor-pointer focus:outline-none hover:border-elite-primary/30 hover:text-primary transition-all w-full"
                        >
                            <option value="All">All Entities</option>
                            <option value="Open">Active Signals</option>
                            <option value="Resolved">Archived Nodes</option>
                        </select>
                        <i className="fa-solid fa-chevron-down absolute right-6 top-1/2 -translate-y-1/2 text-[10px] text-secondary group-hover/select:text-elite-primary pointer-events-none transition-colors"></i>
                    </div>
                </div>
            </div>

            {/* Feed Grid with Premium Spacing */}
            {filteredItems.length === 0 ? (
                <div className="text-center py-32 glass-layer-1 rounded-[4rem] border-dashed border-white/10">
                    <div className="w-24 h-24 glass-layer-2 rounded-full flex items-center justify-center mx-auto mb-8 bg-white/5 border-white/5 group">
                        <i className="fa-solid fa-ghost text-4xl text-secondary group-hover:text-elite-primary group-hover:scale-110 transition-all duration-500"></i>
                    </div>
                    <h3 className="text-3xl font-display font-black text-primary mb-4 tracking-tight">Signal Lost</h3>
                    <p className="text-secondary max-w-md mx-auto leading-relaxed">No entities match your current filter parameters. Adjust your scan range for better results.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                    {filteredItems.map(item => (
                        <ItemCard
                            key={item.rowIndex || item.id}
                            item={item}
                            currentUser={user}
                            onResolve={() => handleResolve((item.rowIndex ?? item.id) as number | string)}
                        />
                    ))}
                </div>
            )}

            {hasMore && (
                <div className="flex justify-center pt-12">
                    <button
                        onClick={() => fetchItems(nextCursor, true)}
                        disabled={loading}
                        className="elite-button group"
                    >
                        <span className="flex items-center gap-4 text-micro font-black uppercase tracking-[0.5em]">
                            {loading ? <i className="fa-solid fa-circle-notch fa-spin"></i> : <i className="fa-solid fa-download group-hover:translate-y-1 transition-transform"></i>}
                            Sync More Nodes
                        </span>
                    </button>
                </div>
            )}
        </div>
    );
};
