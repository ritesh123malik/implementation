import React, { useState } from 'react';
import type { FeedItem, User } from '../types';
import { ClaimModal } from './ClaimModal';
import { ClaimsManager } from './ClaimsManager';
import { ImagePlaceholder } from './ImagePlaceholder';

interface ItemCardProps {
    item: FeedItem;
    currentUser: User | null;
    onResolve: () => void;
}

function timeAgo(dateStr: string) {
    try {
        const date = new Date(dateStr);
        const now = new Date();
        const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
        if (seconds < 60) return 'JUST NOW';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}M AGO`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}H AGO`;
        const days = Math.floor(hours / 24);
        if (days < 7) return `${days}D AGO`;
        return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase();
    } catch {
        return 'RECENTLY';
    }
}

export const ItemCard: React.FC<ItemCardProps> = ({ item, currentUser, onResolve }) => {
    const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
    const [hasImageError, setHasImageError] = useState(false);

    const isLost = item.type === 'Lost';
    const isResolved = item.status === 'Resolved';
    const isOwner = currentUser?.email === item.email;
    const isAdmin = currentUser?.is_admin;

    const accentColor = isResolved ? '#7B61FF' : isLost ? '#FF3D6B' : '#00FFB2';

    return (
        <div className={`relative group transition-all duration-300 ${isResolved ? 'opacity-70' : ''}`}>
            {/* Signature Hover Border (Circuit Trace) */}
            <div className="absolute -inset-[1px] rounded-[5px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-0">
                <div className="absolute inset-0 rounded-[5px] bg-[#00FFB2] animate-circuit-trace"></div>
            </div>

            {/* Main Card Container */}
            <div className="relative z-10 h-full flex flex-col bg-[#0A1423]/85 backdrop-blur-xl border border-[#00FFB2]/10 rounded-[4px] overflow-hidden group-hover:-translate-y-1 group-hover:bg-[#00FFB2]/5 group-hover:shadow-[0_0_30px_rgba(0,255,178,0.15)] transition-all duration-300">

                {/* Top Status Bar */}
                <div
                    className="h-[3px] w-full shadow-[0_0_10px_rgba(0,0,0,0.5)]"
                    style={{ backgroundColor: accentColor, boxShadow: `0 0 10px ${accentColor}` }}
                ></div>

                {/* Image Section */}
                <div className="relative h-[200px] w-full overflow-hidden bg-[#050A0F]">
                    {!hasImageError && item.image ? (
                        <img
                            src={item.image}
                            alt={item.item}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                            onError={() => setHasImageError(true)}
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center border-b border-[#00FFB2]/5">
                            <ImagePlaceholder />
                        </div>
                    )}

                    {/* Image Overlay Gradient */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050A0F] to-transparent opacity-80"></div>

                    {/* Status Badge */}
                    <div className="absolute top-3 right-3 flex flex-col items-end gap-1">
                        <div
                            className="px-2 py-0.5 font-[Orbitron] text-[8px] font-bold tracking-[0.2em] rounded-[2px] border"
                            style={{
                                backgroundColor: `${accentColor}26`,
                                borderColor: `${accentColor}66`,
                                color: accentColor,
                                boxShadow: `0 0 8px ${accentColor}4D`
                            }}
                        >
                            {isResolved ? 'RESOLVED' : isLost ? 'LOST SIGNAL' : 'FOUND SIGNAL'}
                        </div>
                    </div>

                    {/* Category Chip */}
                    <div className="absolute bottom-3 left-3 px-2 py-0.5 font-[Orbitron] text-[8px] font-bold tracking-[0.1em] text-[#7A9BB5] bg-[#050A0F]/80 border border-[#3D5A6E]/30 rounded-[2px] backdrop-blur-md">
                        {item.type?.toUpperCase() || 'GENERAL'}
                    </div>
                </div>

                {/* Card Content */}
                <div className="p-4 flex-grow flex flex-col">
                    <div className="flex justify-between items-start mb-2">
                        <h3 className="font-[Orbitron] text-[13px] font-bold text-[#E8F4F8] leading-tight line-clamp-2 uppercase tracking-wide">
                            {item.item}
                        </h3>
                    </div>

                    <p className="font-['DM_Sans'] text-[12px] text-[#7A9BB5] leading-relaxed line-clamp-2 mb-4">
                        {item.desc || 'No signal data available for this entity.'}
                    </p>

                    <div className="mt-auto space-y-2">
                        <div className="flex items-center gap-3 font-['JetBrains_Mono'] text-[10px] text-[#3D5A6E]">
                            <span className="flex items-center gap-1">
                                <i className="fa-solid fa-location-dot text-[8px] opacity-60"></i>
                                {item.location || 'CAMPUS'}
                            </span>
                            <span className="opacity-30">|</span>
                            <span className="flex items-center gap-1">
                                <i className="fa-solid fa-clock text-[8px] opacity-60"></i>
                                {(item as any).happened_at || item.date ? timeAgo((item as any).happened_at || item.date) : 'RECENTLY'}
                            </span>
                        </div>

                        {/* Footer Section */}
                        <div className="pt-3 border-t border-[#00FFB2]/5 flex justify-between items-center">
                            <span className="font-['JetBrains_Mono'] text-[10px] text-[#3D5A6E] tracking-tighter">
                                ID: #{String(item.rowIndex || item.id).padStart(4, '0')}
                            </span>

                            {!isResolved ? (
                                isOwner || isAdmin ? (
                                    <button
                                        onClick={onResolve}
                                        className="font-[Orbitron] text-[10px] font-bold text-[#00FFB2] hover:text-[#00FFB2] flex items-center gap-1 transition-all group/btn"
                                    >
                                        RESOLVE <span className="group-hover:translate-x-1 transition-transform">→</span>
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => setIsClaimModalOpen(true)}
                                        className="font-[Orbitron] text-[10px] font-bold text-[#00FFB2] hover:text-[#00FFB2] flex items-center gap-1 transition-all group/btn"
                                    >
                                        CLAIM <span className="group-hover:translate-x-1 transition-transform">→</span>
                                    </button>
                                )
                            ) : (
                                <span className="font-[Orbitron] text-[10px] font-bold text-[#7B61FF] opacity-60">
                                    ARCHIVED
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Claim Management for Owner */}
            {isOwner && !isResolved && (
                <div className="mt-2 px-1">
                    <ClaimsManager
                        itemId={item.id || item.rowIndex}
                        onResolution={() => { }} // Handle locally if needed
                    />
                </div>
            )}

            {isClaimModalOpen && (
                <ClaimModal
                    itemId={item.id || item.rowIndex}
                    itemName={item.item}
                    onClose={() => setIsClaimModalOpen(false)}
                    onSuccess={() => {
                        setIsClaimModalOpen(false);
                        // Success logic...
                    }}
                />
            )}

        </div>
    );
};
