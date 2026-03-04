import React, { useState } from 'react';
import { apiService } from '../services/apiService';

interface ClaimModalProps {
    itemId: string | number;
    itemName: string;
    onClose: () => void;
    onSuccess: () => void;
}

export const ClaimModal: React.FC<ClaimModalProps> = ({ itemId, itemName, onClose, onSuccess }) => {
    const [message, setMessage] = useState('');
    const [proof, setProof] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (message.length < 10) {
            setError('Message must be at least 10 characters long.');
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            await apiService.claimItem(itemId, {
                message,
                proof_description: proof || undefined
            });
            onSuccess();
        } catch (err: any) {
            setError(err.message || 'Failed to submit claim. You might have already claimed this item.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-4"
            style={{ background: 'rgba(5, 10, 15, 0.92)', backdropFilter: 'blur(8px)' }}
            onClick={onClose}
        >
            <div
                className="w-full max-w-[520px] rounded-[4px] overflow-hidden animate-modal-slide-up"
                style={{
                    background: 'rgba(15, 30, 50, 0.95)',
                    border: '1px solid rgba(0, 255, 178, 0.6)',
                    boxShadow: '0 0 40px rgba(0, 255, 178, 0.2), 0 40px 80px rgba(0, 0, 0, 0.8)'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Top Status Bar */}
                <div className="h-[3px] w-full" style={{ background: '#00FFB2', boxShadow: '0 0 15px #00FFB2' }}></div>

                <div className="p-8 sm:p-10">
                    {/* Header */}
                    <div className="flex justify-between items-start mb-8">
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <div className="w-2 h-2 rounded-full bg-[#00FFB2] animate-pulse" style={{ boxShadow: '0 0 8px #00FFB2' }}></div>
                                <span className="font-[Orbitron] text-[9px] font-bold tracking-[0.35em] text-[#3D5A6E] uppercase">Claim Protocol Active</span>
                            </div>
                            <h2 className="font-[Orbitron] text-xl font-black tracking-wide text-[#E8F4F8] uppercase">
                                Submit Ownership Claim
                            </h2>
                            <p className="font-['DM_Sans'] text-[12px] text-[#7A9BB5] mt-1">
                                Signal: <span className="text-[#00FFB2] font-bold">{itemName}</span>
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 flex items-center justify-center rounded-[2px] border border-[#3D5A6E]/30 text-[#3D5A6E] hover:text-[#FF3D6B] hover:border-[#FF3D6B]/40 transition-all"
                        >
                            <i className="fa-solid fa-xmark"></i>
                        </button>
                    </div>

                    {/* Error State */}
                    {error && (
                        <div className="mb-6 p-4 rounded-[2px] flex items-start gap-3"
                            style={{ background: 'rgba(255,61,107,0.05)', border: '1px solid rgba(255,61,107,0.3)' }}>
                            <i className="fa-solid fa-triangle-exclamation text-[#FF3D6B] mt-0.5 text-sm"></i>
                            <p className="font-['JetBrains_Mono'] text-[11px] text-[#FF3D6B] leading-relaxed">{error}</p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Message Field */}
                        <div className="space-y-2">
                            <label className="flex items-center gap-2 font-[Orbitron] text-[10px] font-bold tracking-[0.2em] text-[#3D5A6E] uppercase">
                                <span className="text-[#00FFB2]">▸</span> Ownership Statement
                                <span className="text-[#FF3D6B] text-[8px]">REQUIRED</span>
                            </label>
                            <textarea
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder="Describe why this item belongs to you. Be specific about identifying details..."
                                rows={4}
                                required
                                className="w-full rounded-[2px] p-4 font-['DM_Sans'] text-sm text-[#E8F4F8] resize-none transition-all duration-200 outline-none"
                                style={{
                                    background: 'rgba(5, 10, 15, 0.8)',
                                    border: '1px solid rgba(0, 255, 178, 0.12)',
                                }}
                                onFocus={(e) => {
                                    e.target.style.border = '1px solid rgba(0, 255, 178, 0.6)';
                                    e.target.style.boxShadow = '0 0 15px rgba(0, 255, 178, 0.1)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.border = '1px solid rgba(0, 255, 178, 0.12)';
                                    e.target.style.boxShadow = 'none';
                                }}
                            />
                        </div>

                        {/* Proof Field */}
                        <div className="space-y-2">
                            <label className="flex items-center gap-2 font-[Orbitron] text-[10px] font-bold tracking-[0.2em] text-[#3D5A6E] uppercase">
                                <span className="text-[#7B61FF]">▸</span> Proof of Ownership
                                <span className="text-[#3D5A6E] text-[8px]">OPTIONAL</span>
                            </label>
                            <textarea
                                value={proof}
                                onChange={(e) => setProof(e.target.value)}
                                placeholder="Specific marks, serial numbers, or contents only the real owner would know..."
                                rows={3}
                                className="w-full rounded-[2px] p-4 font-['DM_Sans'] text-sm text-[#E8F4F8] resize-none transition-all duration-200 outline-none"
                                style={{
                                    background: 'rgba(5, 10, 15, 0.8)',
                                    border: '1px solid rgba(0, 255, 178, 0.12)',
                                }}
                                onFocus={(e) => {
                                    e.target.style.border = '1px solid rgba(123, 97, 255, 0.6)';
                                    e.target.style.boxShadow = '0 0 15px rgba(123, 97, 255, 0.1)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.border = '1px solid rgba(0, 255, 178, 0.12)';
                                    e.target.style.boxShadow = 'none';
                                }}
                            />
                        </div>

                        {/* Protocol Notice */}
                        <div className="p-3 rounded-[2px] flex items-center gap-3"
                            style={{ background: 'rgba(255, 209, 102, 0.05)', border: '1px solid rgba(255, 209, 102, 0.15)' }}>
                            <i className="fa-solid fa-shield-halved text-[#FFD166] text-sm"></i>
                            <p className="font-[Orbitron] text-[8px] font-bold tracking-[0.15em] text-[#FFD166] uppercase">
                                False claims trigger a protocol violation and may restrict your access.
                            </p>
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="cyber-button-primary w-full h-14 !text-[12px] !tracking-[0.3em] gap-3 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                        >
                            {isSubmitting ? (
                                <>
                                    <i className="fa-solid fa-dna fa-spin text-sm"></i>
                                    TRANSMITTING...
                                </>
                            ) : (
                                <>
                                    <i className="fa-solid fa-paper-plane text-sm"></i>
                                    TRANSMIT CLAIM
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};
