import React from 'react';
import type { FeedItem, User } from '../types';

interface ItemCardProps {
    item: FeedItem;
    currentUser: User | null;
    onResolve: () => void;
}

export const ItemCard: React.FC<ItemCardProps> = ({ item, currentUser, onResolve }) => {
    const isLost = item.type === 'Lost';
    const isResolved = item.status === 'Resolved';

    // RBAC: Show resolve button if user is admin OR if user owns the item
    const canResolve = !isResolved && (
        currentUser?.is_admin ||
        (currentUser?.email === item.email && item.email !== undefined)
    );

    return (
        <div className={`glass-layer-2 rounded-[3rem] overflow-hidden group flex flex-col h-full hover:glass-layer-3 ${isResolved ? 'opacity-50 grayscale-[0.3]' : ''}`}>
            {/* Image Header with Elite Overlays */}
            <div className="relative h-64 overflow-hidden">
                <img
                    src={item.image || 'https://images.unsplash.com/photo-1544377193-33dcf4d68fb5?auto=format&fit=crop&q=80&w=800'}
                    alt={item.item}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />

                {/* Status Badges */}
                <div className="absolute inset-0 bg-linear-to-t from-[var(--bg-primary)]/90 via-transparent to-transparent"></div>

                <div className={`absolute top-6 left-6 px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.4em] backdrop-blur-xl border border-white/10 shadow-2xl ${isLost ? 'bg-red-500/20 text-red-400' : 'bg-[#10B981]/20 text-[#10B981]'
                    }`}>
                    {item.type}
                </div>

                <div className="absolute top-6 right-6 px-5 py-2.5 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/5 text-[9px] font-mono text-white/50 font-black tracking-widest">
                    ID_SIGNAL_{String(item.rowIndex || item.id).padStart(4, '0')}
                </div>

                {isResolved && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center backdrop-blur-[6px] animate-fade-slide-up">
                        <div className="px-10 py-4 bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] rounded-[2rem] font-black text-xs tracking-[0.5em] flex items-center gap-4 shadow-2xl">
                            <i className="fa-solid fa-cloud-check scale-125"></i> CLEAR
                        </div>
                    </div>
                )}
            </div>

            {/* Content Hub with Satoshi Typography */}
            <div className="p-10 flex-1 flex flex-col relative">
                <div className="flex justify-between items-start mb-6">
                    <h3 className="card-title text-primary group-hover:translate-x-1 transition-transform tracking-tight leading-tight">
                        {item.item}
                    </h3>
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-elite-primary group-hover:glass-layer-1 transition-all">
                        <i className={`fa-solid ${isLost ? 'fa-radar' : 'fa-hand-holding-box'} text-lg icon-tilt`}></i>
                    </div>
                </div>

                <p className="text-secondary text-sm leading-[1.7] line-clamp-2 mb-10 flex-1 font-medium opacity-60 group-hover:opacity-90 transition-opacity">
                    {item.desc || 'System protocol: No secure transmission description provided for this entity.'}
                </p>

                {/* Elite Metadata Layer */}
                <div className="space-y-8 pt-8 border-t border-white/5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-8">
                            <div className="flex items-center gap-3 text-micro font-black text-secondary uppercase tracking-[0.3em] group-hover:text-primary transition-colors">
                                <i className="fa-solid fa-clock opacity-30 group-hover:text-elite-primary transition-colors"></i>
                                {new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                            </div>
                            {item.location && (
                                <div className="flex items-center gap-3 text-micro font-black text-secondary uppercase tracking-[0.3em] group-hover:text-primary transition-colors">
                                    <i className="fa-solid fa-map-pin opacity-30 group-hover:text-elite-primary transition-colors"></i>
                                    {item.location}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex gap-4">
                        {canResolve && (
                            <button
                                onClick={onResolve}
                                className="elite-button w-full group/btn"
                            >
                                <span className="flex items-center justify-center gap-4 text-micro font-black uppercase tracking-[0.5em]">
                                    Execute Fix
                                    <i className="fa-solid fa-terminal text-[10px] opacity-60 group-hover/btn:rotate-12 transition-transform"></i>
                                </span>
                            </button>
                        )}
                        {!canResolve && !isResolved && (
                            <div className="w-full py-5 glass-layer-1 text-secondary rounded-[1.5rem] text-micro font-black uppercase tracking-[0.4em] border border-white/5 flex items-center justify-center gap-4 select-none group-hover:text-primary transition-colors">
                                <span className="w-1.5 h-1.5 rounded-full bg-elite-primary animate-pulse shadow-[0_0_10px_var(--color-primary)]"></span>
                                Signal Active
                            </div>
                        )}
                        {isResolved && (
                            <div className="w-full py-5 glass-layer-1 text-secondary/40 rounded-[1.5rem] text-micro font-black uppercase tracking-[0.4em] border border-white/5 flex items-center justify-center gap-4 select-none">
                                Node Archived
                            </div>
                        )}
                    </div>
                </div>

                {/* Shimmer Shard Effect */}
                <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-2000 pointer-events-none"></div>
            </div>
        </div>
    );
};
