import React, { useState, useEffect } from 'react';
import { apiService } from '../services/apiService';
import type { AnalyticsSummary } from '../types';
import { useCallback } from 'react';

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
            showToast('Failed to load system analytics', 'error');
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
            showToast('Broadcast enqueued successfully! 📢', 'success');
            setBroadcastSubject('');
            setBroadcastMessage('');
        } catch (err: unknown) {
            const error = err as Error;
            showToast(error.message || 'Failed to send broadcast', 'error');
        } finally {
            setSendingBroadcast(false);
        }
    };

    return (
        <div className="space-y-16 animate-fade-slide-up">
            <div className="glass-layer-1 p-16 rounded-[4rem] shadow-4xl relative overflow-hidden group">
                {/* Background Decor */}
                <div className="absolute -top-32 -right-32 w-[600px] h-[600px] bg-elite-primary/5 rounded-full blur-[150px] -z-10 group-hover:bg-elite-primary/10 transition-all duration-1000"></div>

                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-20 gap-10 relative z-10">
                    <div>
                        <h2 className="text-6xl font-display font-black text-primary flex items-center gap-8 tracking-tighter">
                            <div className="w-20 h-20 rounded-[2.5rem] bg-linear-to-br from-elite-primary to-elite-accent flex items-center justify-center text-white shadow-2xl shadow-elite-primary/25 group-hover:rotate-6 transition-transform">
                                <i className="fa-solid fa-shredder text-3xl"></i>
                            </div>
                            System <span className="text-elite-primary">Authority</span>
                        </h2>
                        <p className="text-micro font-black uppercase tracking-[0.5em] text-secondary ml-2 mt-8 opacity-60">Operations & Neural Network Administration</p>
                    </div>
                    <div className="flex items-center gap-8">
                        <div className="flex items-center gap-5 glass-layer-2 px-8 py-4 rounded-[2rem] border-white/5 backdrop-blur-3xl group/status">
                            <div className="relative flex h-4 w-4">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-elite-primary opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-4 w-4 bg-elite-primary shadow-[0_0_15px_var(--color-primary)]"></span>
                            </div>
                            <span className="text-micro text-primary font-black tracking-[0.3em] uppercase">Core Sync Active</span>
                        </div>
                        <button
                            onClick={fetchStats}
                            disabled={loading}
                            className="w-16 h-16 glass-layer-2 flex items-center justify-center text-elite-primary hover:text-white border-white/5 shadow-2xl hover:glass-layer-3 transition-all"
                            aria-label="Synchronize Analytics"
                        >
                            <i className={`fa-solid fa-microchip-ai ${loading ? 'fa-spin' : ''} text-xl`}></i>
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-20">
                    {[
                        { label: 'Network Nodes', value: stats?.total_items ?? 0, icon: 'fa-server', text: 'text-elite-primary' },
                        { label: 'Resolved Chains', value: stats?.resolved_count ?? 0, icon: 'fa-link-slash', text: 'text-[#10B981]' },
                        { label: 'Active Pings', value: stats?.open_count ?? 0, icon: 'fa-waveform-lines', text: 'text-[#EF4444]' },
                        { label: 'Identified Users', value: stats?.total_users ?? 0, icon: 'fa-id-badge', text: 'text-elite-accent' }
                    ].map((s, i) => (
                        <div key={i} className={`glass-layer-2 p-10 rounded-[3rem] group/card hover:glass-layer-3 transition-all duration-500`}>
                            <div className="flex items-center justify-between mb-8">
                                <div className={`w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center ${s.text} group-hover/card:scale-110 group-hover/card:bg-white/10 transition-all`}>
                                    <i className={`fa-solid ${s.icon} text-2xl icon-tilt`}></i>
                                </div>
                                <span className={`text-micro font-black uppercase tracking-[0.4em] ${s.text} opacity-40`}>Node</span>
                            </div>
                            <div className="text-5xl font-display font-black text-primary tracking-tighter mb-2">
                                {loading ? <span className="animate-pulse opacity-20">***</span> : s.value}
                            </div>
                            <div className="text-micro font-black text-secondary uppercase tracking-[0.3em] opacity-80">{s.label}</div>
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                    {/* Broadcast Section */}
                    <div className="glass-layer-2 rounded-[4rem] p-12 relative overflow-hidden group/broadcast">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-elite-primary/5 blur-[120px] -z-10 group-hover/broadcast:bg-elite-primary/10 transition-all duration-1000"></div>

                        <div className="flex items-center justify-between mb-12">
                            <h3 className="text-micro font-black text-primary flex items-center gap-5 uppercase tracking-[0.5em]">
                                <i className="fa-solid fa-tower-observation text-elite-primary animate-pulse"></i> Global Broadcast
                            </h3>
                            <div className="text-micro font-black text-secondary uppercase tracking-widest opacity-30">Security Tier: Omega</div>
                        </div>

                        <form onSubmit={handleBroadcast} className="space-y-8">
                            <input
                                type="text"
                                placeholder="Transmission Subject"
                                value={broadcastSubject}
                                onChange={(e) => setBroadcastSubject(e.target.value)}
                                className="elite-input !py-5 !px-8 font-black text-sm"
                                required
                            />
                            <textarea
                                placeholder="Inject global advisory parameters into the campus subnet network infrastructure..."
                                value={broadcastMessage}
                                onChange={(e) => setBroadcastMessage(e.target.value)}
                                className="elite-input !py-6 !px-8 font-bold text-sm h-52 resize-none"
                                required
                            />
                            <button
                                type="submit"
                                disabled={sendingBroadcast}
                                className="elite-button w-full h-20 group/btn"
                            >
                                <span className="flex items-center justify-center gap-6 text-micro font-black uppercase tracking-[0.6em]">
                                    {sendingBroadcast ? <i className="fa-solid fa-sync fa-spin"></i> : (
                                        <>
                                            Initiate Unicast
                                            <i className="fa-solid fa-satellite group-hover/btn:translate-x-2 transition-transform"></i>
                                        </>
                                    )}
                                </span>
                            </button>
                        </form>
                    </div>

                    {/* Matrix Logs */}
                    <div className="glass-layer-2 rounded-[4rem] p-16 flex flex-col items-center justify-center text-center relative overflow-hidden group/logs">
                        {/* Spectral Glow Tracer */}
                        <div className="absolute inset-x-0 h-40 bg-linear-to-b from-transparent via-elite-primary/10 to-transparent -translate-y-full group-hover/logs:translate-y-full transition-transform duration-3000 pointer-events-none"></div>

                        <div className="w-32 h-32 rounded-[2.5rem] bg-black/40 border border-white/5 flex items-center justify-center mb-10 shadow-3xl group-hover/logs:scale-110 group-hover/logs:border-elite-primary/30 transition-all duration-700 relative">
                            <div className="absolute inset-0 bg-elite-primary/10 rounded-[2.5rem] blur-xl opacity-0 group-hover/logs:opacity-100 transition-opacity"></div>
                            <i className="fa-solid fa-microchip text-7xl text-white/5 animate-pulse relative z-10"></i>
                        </div>
                        <h3 className="text-primary font-black uppercase tracking-[0.5em] text-sm mb-6">Neural Analytics</h3>
                        <p className="text-micro text-secondary max-w-sm font-bold uppercase tracking-[0.3em] leading-[1.8] opacity-50 px-4">
                            Heatmap visualizations and real-time credential flow tracking are queued for the next operational cycle. Accessing metadata...
                        </p>

                        <div className="mt-12 flex gap-5">
                            {[1, 2, 3, 4, 5].map(i => (
                                <div key={i} className="w-2.5 h-2.5 bg-elite-primary/30 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }}></div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
