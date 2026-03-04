import React, { useEffect, useState } from 'react';
import { apiService } from '../services/apiService';
import type { Claim } from '../types';

interface ClaimsManagerProps {
    itemId: string | number;
    onResolution: () => void;
}

export const ClaimsManager: React.FC<ClaimsManagerProps> = ({ itemId, onResolution }) => {
    const [claims, setClaims] = useState<Claim[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [processingId, setProcessingId] = useState<string | null>(null);

    useEffect(() => {
        fetchClaims();
    }, [itemId]);

    const fetchClaims = async () => {
        try {
            const res = await apiService.getClaimsForItem(itemId);
            if (res.status === 'success' && res.data) {
                setClaims(res.data);
            }
        } catch (err) {
            setError('Failed to load claims for this item.');
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (claimId: string, status: 'approved' | 'rejected') => {
        setProcessingId(claimId);
        try {
            await apiService.updateClaim(claimId, status);
            await fetchClaims();
            if (status === 'approved') {
                onResolution();
            }
        } catch (err: any) {
            alert(err.message || 'Action failed');
        } finally {
            setProcessingId(null);
        }
    };

    if (loading) return (
        <div className="py-6 text-center animate-pulse">
            <span className="font-[Orbitron] text-[9px] font-bold uppercase tracking-[0.4em] text-[#3D5A6E]">Scanning for Claim Signals...</span>
        </div>
    );

    if (error) return (
        <div className="py-4 text-center rounded-[2px] border border-[#FF3D6B]/20"
            style={{ background: 'rgba(255,61,107,0.05)' }}>
            <p className="font-['JetBrains_Mono'] text-[10px] text-[#FF3D6B] tracking-[0.3em] uppercase">{error}</p>
        </div>
    );

    if (claims.length === 0) return (
        <div className="py-6 text-center rounded-[2px] border border-[#3D5A6E]/20"
            style={{ background: 'rgba(5,10,15,0.5)' }}>
            <p className="font-[Orbitron] text-[9px] font-bold uppercase tracking-[0.3em] text-[#3D5A6E]">No active claims detected</p>
        </div>
    );

    return (
        <div className="space-y-4 mt-4">
            {/* Section Header */}
            <div className="flex items-center gap-3">
                <div className="h-px flex-1" style={{ background: 'rgba(0,255,178,0.1)' }}></div>
                <span className="font-[Orbitron] text-[9px] font-bold uppercase tracking-[0.35em] text-[#3D5A6E]">
                    Incoming Claims ({claims.length})
                </span>
                <div className="h-px flex-1" style={{ background: 'rgba(0,255,178,0.1)' }}></div>
            </div>

            <div className="space-y-3">
                {claims.map((claim) => {
                    const isApproved = claim.status === 'approved';
                    const isRejected = claim.status === 'rejected';
                    const isPending = claim.status === 'pending';

                    return (
                        <div
                            key={claim.id}
                            className="rounded-[2px] p-5 relative overflow-hidden transition-all"
                            style={{
                                background: isApproved
                                    ? 'rgba(0, 255, 178, 0.04)'
                                    : isRejected
                                        ? 'rgba(5, 10, 15, 0.5)'
                                        : 'rgba(10, 20, 35, 0.7)',
                                border: isApproved
                                    ? '1px solid rgba(0, 255, 178, 0.25)'
                                    : isRejected
                                        ? '1px solid rgba(61, 90, 110, 0.2)'
                                        : '1px solid rgba(0, 255, 178, 0.08)',
                                opacity: isRejected ? 0.45 : 1,
                            }}
                        >
                            {/* DENIED watermark for rejected */}
                            {isRejected && (
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <span className="font-[Orbitron] text-5xl font-black tracking-[0.3em] text-[#FF3D6B]/10 select-none rotate-[-15deg]">
                                        DENIED
                                    </span>
                                </div>
                            )}

                            {/* Left accent bar */}
                            <div
                                className="absolute left-0 top-0 w-[3px] h-full"
                                style={{ background: isApproved ? '#00FFB2' : isRejected ? '#FF3D6B' : '#3D5A6E' }}
                            ></div>

                            <div className="pl-4">
                                {/* Claim Header */}
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <span className="font-[Orbitron] text-[8px] font-bold uppercase tracking-[0.3em] text-[#3D5A6E] block mb-1">Claimant</span>
                                        <span className="font-['JetBrains_Mono'] text-[12px] font-bold text-[#E8F4F8]">
                                            {claim.claimant_email}
                                        </span>
                                    </div>
                                    {/* Status Badge */}
                                    <div
                                        className="px-3 py-1 rounded-[2px] font-[Orbitron] text-[8px] font-bold tracking-[0.2em] uppercase border"
                                        style={isApproved ? {
                                            background: 'rgba(0,255,178,0.1)',
                                            borderColor: 'rgba(0,255,178,0.3)',
                                            color: '#00FFB2',
                                        } : isRejected ? {
                                            background: 'rgba(255,61,107,0.1)',
                                            borderColor: 'rgba(255,61,107,0.3)',
                                            color: '#FF3D6B',
                                        } : {
                                            background: 'rgba(123,97,255,0.1)',
                                            borderColor: 'rgba(123,97,255,0.3)',
                                            color: '#7B61FF',
                                        }}
                                    >
                                        {claim.status}
                                    </div>
                                </div>

                                {/* Message */}
                                <p className="font-['DM_Sans'] text-[12px] text-[#7A9BB5] leading-relaxed italic mb-3">
                                    "{claim.message}"
                                </p>

                                {/* Proof Block */}
                                {claim.proof_description && (
                                    <div className="p-3 rounded-[2px] mb-4"
                                        style={{ background: 'rgba(123, 97, 255, 0.06)', border: '1px solid rgba(123,97,255,0.15)' }}>
                                        <span className="font-[Orbitron] text-[8px] font-bold uppercase tracking-[0.3em] text-[#7B61FF] block mb-1">
                                            ▸ Proof Details
                                        </span>
                                        <p className="font-['DM_Sans'] text-[11px] text-[#7A9BB5] leading-relaxed">{claim.proof_description}</p>
                                    </div>
                                )}

                                {/* Action Buttons */}
                                {isPending && (
                                    <div className="flex gap-3 pt-2">
                                        <button
                                            onClick={() => handleAction(claim.id, 'approved')}
                                            disabled={processingId !== null}
                                            className="cyber-button-primary flex-1 h-10 !text-[10px] !tracking-[0.2em] disabled:opacity-50"
                                        >
                                            {processingId === claim.id ? (
                                                <i className="fa-solid fa-sync fa-spin text-xs"></i>
                                            ) : (
                                                <>
                                                    <i className="fa-solid fa-check text-xs"></i>
                                                    CONFIRM MATCH
                                                </>
                                            )}
                                        </button>
                                        <button
                                            onClick={() => handleAction(claim.id, 'rejected')}
                                            disabled={processingId !== null}
                                            className="cyber-button-outline flex-1 h-10 !text-[10px] !tracking-[0.2em] !border-[#FF3D6B] !text-[#FF3D6B] disabled:opacity-50"
                                            style={{ '--hover-shadow': '0 0 15px rgba(255,61,107,0.2)' } as React.CSSProperties}
                                        >
                                            <i className="fa-solid fa-xmark text-xs"></i>
                                            DENY CLAIM
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
