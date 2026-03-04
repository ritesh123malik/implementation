import React, { useState, useEffect } from 'react';
import { apiService } from '../services/apiService';
import type { FeedItem, User } from '../types';
import { ItemCard } from './ItemCard';

interface ProfileData {
    profile: {
        email: string;
        member_since: string;
        karma: number;
        email_notifications_enabled: boolean;
        stats: { reported: number; resolved: number };
    };
    items: {
        reported: FeedItem[];
        resolved: FeedItem[];
    };
}

interface ProfilePageProps {
    user: User | null;
    showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ user, showToast }) => {
    const [data, setData] = useState<ProfileData | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeSection, setActiveSection] = useState<'reported' | 'resolved'>('reported');

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await apiService.getUserProfileDetails();
                if (response.status === 'success' && response.data) {
                    setData(response.data);
                }
            } catch (err) {
                console.error('Failed to fetch profile:', err);
                showToast('Failed to load profile details', 'error');
            } finally {
                setLoading(false);
            }
        };

        if (user) {
            fetchProfile();
        }
    }, [user, showToast]);

    if (loading) {
        return (
            <div className="flex flex-col justify-center items-center py-20 gap-4">
                <div className="relative w-12 h-12 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full border border-[#00FFB2]/20 animate-ping" style={{ animationDuration: '1.5s' }}></div>
                    <i className="fa-solid fa-dna fa-spin text-xl" style={{ color: '#00FFB2' }}></i>
                </div>
                <span className="font-[Orbitron] text-[9px] font-bold uppercase tracking-[0.35em] animate-pulse" style={{ color: '#3D5A6E' }}>
                    Loading Profile...
                </span>
            </div>
        );
    }

    if (!data) return null;

    const displayedItems = activeSection === 'reported' ? data.items.reported : data.items.resolved;

    return (
        <div className="animate-fade-slide-up space-y-12">
            {/* Profile Header Card */}
            <div className="glass-panel rounded-[2.5rem] p-10 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-64 h-64 bg-electric-500/10 blur-[100px] -mr-32 -mt-32"></div>

                <div className="relative flex flex-col md:flex-row items-center gap-10">
                    {/* Avatar / Initial */}
                    <div className="w-32 h-32 rounded-[2.5rem] bg-gradient-to-br from-electric-600 to-neon-500 flex items-center justify-center text-4xl font-black text-white shadow-2xl shadow-electric-500/30">
                        {data.profile.email[0].toUpperCase()}
                    </div>

                    <div className="flex-grow text-center md:text-left space-y-4">
                        <h1 className="text-4xl font-display font-bold text-white tracking-tight">
                            {data.profile.email.split('@')[0]}
                        </h1>
                        <p className="text-slate-400 font-medium flex items-center justify-center md:justify-start gap-2">
                            <i className="fa-regular fa-envelope text-electric-400"></i>
                            {data.profile.email}
                        </p>
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                            <span className="px-4 py-1.5 bg-white/5 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-400">
                                Member since {new Date(data.profile.member_since).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}
                            </span>
                        </div>
                    </div>

                    {/* Karma Badge */}
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 text-center min-w-[160px]">
                        <div className="text-4xl font-display font-black text-electric-400 mb-1">{data.profile.karma}</div>
                        <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Karma Points</div>
                    </div>
                </div>

                {/* Notification Settings Toggle */}
                <div className="mt-8 p-6 glass-layer-2 rounded-2xl border border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-electric-500/10 flex items-center justify-center text-electric-400">
                            <i className="fa-solid fa-bell"></i>
                        </div>
                        <div>
                            <p className="text-xs font-black uppercase tracking-widest text-white">Email Notifications</p>
                            <p className="text-[10px] text-slate-500 font-medium">Receive alerts for your reported and claimed items</p>
                        </div>
                    </div>
                    <button
                        onClick={async () => {
                            try {
                                const newVal = !data.profile.email_notifications_enabled;
                                await apiService.updateUserProfile({ email_notifications_enabled: newVal });
                                setData(prev => prev ? {
                                    ...prev,
                                    profile: { ...prev.profile, email_notifications_enabled: newVal }
                                } : null);
                                showToast(`Notifications ${newVal ? 'enabled' : 'disabled'}`, 'success');
                            } catch (err) {
                                showToast('Failed to update preference', 'error');
                            }
                        }}
                        className={`w-14 h-7 rounded-full relative transition-all duration-300 ${data.profile.email_notifications_enabled ? 'bg-electric-500 shadow-[0_0_15px_rgba(91,140,255,0.4)]' : 'bg-slate-700'
                            }`}
                    >
                        <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all duration-300 ${data.profile.email_notifications_enabled ? 'left-8' : 'left-1'
                            }`}></div>
                    </button>
                </div>

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-12 border-t border-white/5 pt-10">
                    <div className="space-y-1">
                        <div className="text-2xl font-bold text-white">{data.profile.stats.reported}</div>
                        <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">Total Reports</div>
                    </div>
                    <div className="space-y-1">
                        <div className="text-2xl font-bold text-emerald-400">{data.profile.stats.resolved}</div>
                        <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">Helpful Actions</div>
                    </div>
                </div>
            </div>

            {/* Contribution Explorer */}
            <div className="space-y-8">
                <div className="flex items-center justify-between border-b border-white/5 pb-6">
                    <div className="flex items-center gap-8">
                        <button
                            onClick={() => setActiveSection('reported')}
                            className={`text-sm font-black uppercase tracking-widest pb-6 -mb-6 transition-all relative ${activeSection === 'reported' ? 'text-white border-b-2 border-electric-500' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            My Reports ({data.items.reported.length})
                        </button>
                        <button
                            onClick={() => setActiveSection('resolved')}
                            className={`text-sm font-black uppercase tracking-widest pb-6 -mb-6 transition-all relative ${activeSection === 'resolved' ? 'text-white border-b-2 border-electric-500' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            Resolved by Me ({data.items.resolved.length})
                        </button>
                    </div>
                </div>

                {displayedItems.length === 0 ? (
                    <div className="text-center py-24 glass-panel rounded-[2rem] border-dashed border-2 border-white/5">
                        <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center text-slate-600 mx-auto mb-6">
                            <i className="fa-solid fa-folder-open text-2xl"></i>
                        </div>
                        <h3 className="text-lg font-bold text-slate-400 mb-2">No items found</h3>
                        <p className="text-sm text-slate-500">Your contributions will appear here once you start reporting or resolving items.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {displayedItems.map((item) => (
                            <ItemCard
                                key={item.rowIndex || item.id}
                                item={item}
                                currentUser={user}
                                onResolve={() => { }}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
