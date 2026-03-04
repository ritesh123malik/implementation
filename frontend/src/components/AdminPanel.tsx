import React, { useState, useEffect } from 'react';
import { apiService } from '../services/apiService';
import type { AnalyticsSummary } from '../types';
import { useCallback } from 'react';
import { AdminItemTable } from './AdminItemTable';

interface AdminPanelProps {
    showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ showToast }) => {
    const [stats, setStats] = useState<AnalyticsSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [broadcastSubject, setBroadcastSubject] = useState('');
    const [broadcastMessage, setBroadcastMessage] = useState('');
    const [sendingBroadcast, setSendingBroadcast] = useState(false);

    const fetchStats = useCallback(async () => {
        try {
            setLoading(true);
            const response = await apiService.getAnalytics();
            if (response.data) {
                setStats(response.data);
            }
        } catch (err) {
            showToast('FAILED TO SYNC SYSTEM ANALYTICS', 'error');
            setStats({
                total_items: 0,
                resolved_count: 0,
                open_count: 0,
                total_users: 0,
                lost_count: 0,
                found_count: 0
            });
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    const handleBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!broadcastSubject || !broadcastMessage) return;

        setSendingBroadcast(true);
        try {
            await apiService.sendBroadcast(broadcastSubject, broadcastMessage);
            showToast('BROADCAST ENQUEUED SUCCESSFULLY', 'success');
            setBroadcastSubject('');
            setBroadcastMessage('');
        } catch (err: any) {
            showToast(err.message || 'FAILED TO INJECT BROADCAST', 'error');
        } finally {
            setSendingBroadcast(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto px-4 py-12 space-y-12">
            {/* Header Authority Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
                <div className="space-y-2">
                    <h2 className="font-[Orbitron] text-4xl font-black text-[#E8F4F8] tracking-widest flex items-center gap-4">
                        <i className="fa-solid fa-shredder text-[#00FFB2] animate-pulse"></i>
                        SYSTEM <span className="text-[#00FFB2]">AUTHORITY</span>
                    </h2>
                    <p className="font-['JetBrains_Mono'] text-[10px] text-[#3D5A6E] tracking-[0.4em] uppercase">
                        OPERATIONS & NEURAL NETWORK ADMINISTRATION // ACCESS GRANTED
                    </p>
                </div>

                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-3 bg-[#00FFB2]/5 border border-[#00FFB2]/20 px-4 py-2 rounded-[2px]">
                        <div className="w-2 h-2 rounded-full bg-[#00FFB2] animate-ping"></div>
                        <span className="font-[Orbitron] text-[10px] font-bold text-[#00FFB2] tracking-widest">ENCRYPTED UPLINK ACTIVE</span>
                    </div>
                    <button
                        onClick={fetchStats}
                        className="w-12 h-12 flex items-center justify-center border border-[#3D5A6E]/30 text-[#E8F4F8] hover:border-[#00FFB2] hover:text-[#00FFB2] transition-all"
                    >
                        <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`}></i>
                    </button>
                </div>
            </div>

            {/* Analytics Matrix */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                    { label: 'NETWORK NODES', value: stats?.total_items ?? 0, icon: 'fa-server', color: '#00FFB2' },
                    { label: 'RESOLVED CHAINS', value: stats?.resolved_count ?? 0, icon: 'fa-link-slash', color: '#7B61FF' },
                    { label: 'OPEN PINGS', value: stats?.open_count ?? 0, icon: 'fa-waveform-path', color: '#FF3D6B' },
                    { label: 'AUTH USERS', value: stats?.total_users ?? 0, icon: 'fa-id-badge', color: '#FFD166' }
                ].map((s, i) => (
                    <div key={i} className="bg-[#0A1423]/50 border border-[#3D5A6E]/20 p-8 rounded-[2px] transition-all hover:border-[#00FFB2]/40 group relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity">
                            <i className={`fa-solid ${s.icon} text-4xl`}></i>
                        </div>
                        <p className="font-[Orbitron] text-[9px] font-bold text-[#3D5A6E] tracking-widest mb-4">{s.label}</p>
                        <div className="font-['JetBrains_Mono'] text-4xl font-extrabold text-[#E8F4F8] tracking-tighter">
                            {loading ? <span className="opacity-20 animate-pulse">***</span> : s.value.toLocaleString()}
                        </div>
                        <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-[#3D5A6E]/30 to-transparent mt-6"></div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Global Broadcast Injector */}
                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <i className="fa-solid fa-tower-broadcast text-[#00FFB2]"></i>
                        <h3 className="font-[Orbitron] text-[12px] font-bold text-[#E8F4F8] tracking-[0.3em]">GLOBAL BROADCAST</h3>
                    </div>

                    <form onSubmit={handleBroadcast} className="bg-[#0A1423]/50 border border-[#3D5A6E]/20 p-10 rounded-[2px] space-y-6">
                        <input
                            type="text"
                            required
                            placeholder="TRANSMISSION SUBJECT"
                            className="w-full bg-[#050A0F] border border-[#3D5A6E]/30 p-4 font-['DM_Sans'] text-[#E8F4F8] text-sm focus:outline-none focus:border-[#00FFB2]/50 transition-all placeholder:font-[Orbitron] placeholder:text-[10px] placeholder:tracking-widest"
                            value={broadcastSubject}
                            onChange={(e) => setBroadcastSubject(e.target.value)}
                        />
                        <textarea
                            required
                            rows={6}
                            placeholder="PRIMARY ADVISORY PAYLOAD..."
                            className="w-full bg-[#050A0F] border border-[#3D5A6E]/30 p-6 font-['DM_Sans'] text-[#E8F4F8] text-sm focus:outline-none focus:border-[#00FFB2]/50 transition-all placeholder:font-[Orbitron] placeholder:text-[10px] placeholder:tracking-widest resize-none"
                            value={broadcastMessage}
                            onChange={(e) => setBroadcastMessage(e.target.value)}
                        />
                        <button
                            type="submit"
                            disabled={sendingBroadcast}
                            className="w-full h-16 bg-[#00FFB2] text-[#050A0F] font-[Orbitron] font-black tracking-[0.5em] text-[11px] rounded-[2px] hover:shadow-[0_0_30px_rgba(0,255,178,0.3)] transition-all active:scale-[0.98]"
                        >
                            {sendingBroadcast ? <i className="fa-solid fa-sync fa-spin"></i> : 'INITIATE UNICAST'}
                        </button>
                    </form>
                </div>

                {/* Neural Traffic Visualization */}
                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <i className="fa-solid fa-brain text-[#7B61FF]"></i>
                        <h3 className="font-[Orbitron] text-[12px] font-bold text-[#E8F4F8] tracking-[0.3em]">NEURAL ANALYTICS</h3>
                    </div>

                    <div className="bg-[#0A1423]/50 border border-[#3D5A6E]/20 p-10 rounded-[2px] h-[400px] flex flex-col items-center justify-center text-center relative overflow-hidden group">
                        <div className="cyber-grid opacity-20"></div>

                        <div className="relative z-10 space-y-6">
                            <div className="w-24 h-24 border border-[#00FFB2]/30 rounded-full flex items-center justify-center mx-auto mb-4 animate-spin-slow">
                                <i className="fa-solid fa-microchip text-4xl text-[#00FFB2] opacity-60"></i>
                            </div>
                            <p className="font-['JetBrains_Mono'] text-[10px] text-[#7A9BB5] uppercase tracking-[0.2em] max-w-[280px]">
                                METADATA SYNERGY IN PROGRESS. TRACKING CREDENTIAL FLOW CYCLES...
                            </p>
                            <div className="flex justify-center gap-2">
                                {[1, 2, 3, 4].map(i => (
                                    <div key={i} className="w-1.5 h-1.5 bg-[#00FFB2] rounded-full animate-pulse" style={{ animationDelay: `${i * 0.2}s` }}></div>
                                ))}
                            </div>
                        </div>

                        <div className="animate-scanner opacity-40"></div>
                    </div>
                </div>
            </div>

            {/* Operations Management Table */}
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <i className="fa-solid fa-rectangle-list text-[#00FFB2]"></i>
                    <h3 className="font-[Orbitron] text-[12px] font-bold text-[#E8F4F8] tracking-[0.3em]">OPERATION LOGS</h3>
                </div>
                <AdminItemTable showToast={showToast} />
            </div>

        </div>
    );
};
