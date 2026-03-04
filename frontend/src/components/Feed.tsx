import React, { useEffect, useState } from 'react';
import { ItemCard } from './ItemCard';
import { ContactHub } from './ContactHub';
import { apiService } from '../services/apiService';
import { useItemSearch } from '../hooks/useItemSearch';
import type { User } from '../types';

interface FeedProps {
    showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
    user: User | null;
    resetKey?: number;
}

export const Feed: React.FC<FeedProps> = ({ showToast, user, resetKey }) => {
    const {
        items,
        loading,
        error,
        hasMore,
        params,
        updateParams,
        loadMore,
        refresh
    } = useItemSearch({
        status: 'Open',
        limit: 20
    });

    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            setMousePos({ x: e.clientX, y: e.clientY });
        };
        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    useEffect(() => {
        if (error) {
            showToast(error, 'error');
        }
    }, [error, showToast]);

    useEffect(() => {
        if (resetKey && resetKey > 0) {
            updateParams({ search: '', category: 'All', status: 'Open' });
        }
    }, [resetKey]);

    const handleResolve = async (id: string | number) => {
        try {
            await apiService.resolveItem(id);
            showToast('SIGNAL RESOLVED. ACCESS REVOKED.', 'success');
            refresh();
        } catch (err: any) {
            showToast(err.message || 'FAILED TO RESOLVE SIGNAL', 'error');
        }
    };

    return (
        <div className="relative min-h-screen pt-12 pb-24 space-y-16">
            {/* Contact Hub / Welcome Banner */}
            <ContactHub />

            {/* Spectral Mouse Tracer (Ground Effect) */}
            <div
                className="fixed inset-0 pointer-events-none z-[-1] opacity-30"
                style={{
                    background: `radial-gradient(600px circle at ${mousePos.x}px ${mousePos.y}px, rgba(0, 255, 178, 0.05), transparent 80%)`
                }}
            ></div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
                {/* Search & Filter Header */}
                <div className="flex flex-col gap-8">
                    <div className="flex flex-col md:flex-row justify-between items-end gap-6">
                        <div className="space-y-1">
                            <h2 className="font-[Orbitron] text-lg text-[#E8F4F8] tracking-widest">
                                {items.length} SIGNALS DETECTED
                            </h2>
                            <p className="font-['JetBrains_Mono'] text-[10px] text-[#3D5A6E] uppercase">
                                Filter: {params.category?.toUpperCase() || 'ALL'} / {params.status?.toUpperCase() || 'ACTIVE'}
                            </p>
                        </div>

                        {/* Frequency Tabs (Filters) */}
                        <div className="flex bg-[#0A1423]/50 border border-[#00FFB2]/10 p-1 rounded-[2px] backdrop-blur-md">
                            {['All', 'Lost', 'Found'].map((t) => (
                                <button
                                    key={t}
                                    onClick={() => updateParams({ category: t as any })}
                                    className={`px-6 py-2 font-[Orbitron] text-[10px] font-bold tracking-[0.15em] transition-all rounded-[1px] ${(params.category || 'All') === t
                                            ? t === 'Lost'
                                                ? 'bg-[#FF3D6B]/10 text-[#FF3D6B] border border-[#FF3D6B]/30'
                                                : 'bg-[#00FFB2]/10 text-[#00FFB2] border border-[#00FFB2]/30'
                                            : 'text-[#3D5A6E] hover:text-[#7A9BB5]'
                                        }`}
                                >
                                    {t.toUpperCase()}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Search Bar Overhaul */}
                    <div className="relative group/search">
                        <div className="absolute left-6 top-1/2 -translate-y-1/2 text-[#00FFB2] text-xl opacity-60">
                            ⊕
                        </div>
                        <input
                            type="text"
                            placeholder="SCAN SIGNALS..."
                            className="w-full h-16 bg-[#0A1423]/80 border border-[#00FFB2]/20 rounded-[4px] pl-16 pr-12 font-['DM_Sans'] text-[#E8F4F8] text-lg focus:outline-none focus:border-[#00FFB2]/60 focus:shadow-[0_0_20px_rgba(0,255,178,0.2)] transition-all placeholder:font-[Orbitron] placeholder:text-[12px] placeholder:tracking-[0.1em] placeholder:text-[#3D5A6E]"
                            value={params.search}
                            onChange={(e) => updateParams({ search: e.target.value })}
                        />
                        {/* Scanning Beam Animation */}
                        <div className="absolute bottom-0 left-0 h-[1px] bg-[#00FFB2] shadow-[0_0_10px_#00FFB2] opacity-0 group-focus-within/search:opacity-100 animate-scanning-beam"></div>

                        {loading && (
                            <div className="absolute right-6 top-1/2 -translate-y-1/2">
                                <i className="fa-solid fa-dna fa-spin text-[#00FFB2]"></i>
                            </div>
                        )}
                    </div>
                </div>

                {/* Signals Grid */}
                {items.length === 0 && !loading ? (
                    <div className="flex flex-col items-center justify-center py-32 space-y-6">
                        <div className="relative">
                            {[...Array(3)].map((_, i) => (
                                <div
                                    key={i}
                                    className="absolute inset-0 border border-[#FF3D6B]/20 rounded-full animate-pulse-ring"
                                    style={{ animationDelay: `${i * 0.5}s` }}
                                ></div>
                            ))}
                            <div className="w-20 h-20 rounded-full bg-[#FF3D6B]/5 border border-[#FF3D6B]/20 flex items-center justify-center">
                                <i className="fa-solid fa-satellite-dish text-3xl text-[#FF3D6B] opacity-60"></i>
                            </div>
                        </div>
                        <div className="text-center">
                            <h3 className="font-[Orbitron] text-2xl text-[#E8F4F8] mb-2">NO SIGNALS DETECTED</h3>
                            <p className="font-['DM_Sans'] text-[#7A9BB5]">Adjust your filters or broadcast a new signal to the network.</p>
                        </div>
                        <button
                            onClick={() => (window as any).scrollTo({ top: 0, behavior: 'smooth' })}
                            className="font-[Orbitron] text-[11px] font-bold tracking-[0.2em] border border-[#00FFB2] text-[#00FFB2] px-8 py-3 rounded-[2px] mt-4"
                        >
                            RESET SCANNER
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                        {items.map((item) => (
                            <ItemCard
                                key={item.rowIndex || item.id}
                                item={item}
                                currentUser={user}
                                onResolve={() => handleResolve(item.rowIndex || item.id || '')}
                            />
                        ))}
                        {loading && [...Array(4)].map((_, i) => (
                            <div key={i} className="h-[380px] bg-[#0A1423]/50 border border-[#00FFB2]/5 rounded-[4px] animate-pulse"></div>
                        ))}
                    </div>
                )}

                {/* Load More */}
                {hasMore && (
                    <div className="flex justify-center pt-8">
                        <button
                            onClick={loadMore}
                            disabled={loading}
                            className="font-[Orbitron] text-[11px] font-bold tracking-[0.3em] bg-[#0A1423] border border-[#00FFB2]/30 text-[#00FFB2] px-12 py-4 rounded-[2px] hover:bg-[#00FFB2]/5 hover:border-[#00FFB2] transition-all"
                        >
                            {loading ? 'SYNCING...' : 'SYNC MORE NODES'}
                        </button>
                    </div>
                )}
            </div>

        </div>
    );
};
