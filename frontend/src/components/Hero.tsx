import React from 'react';

interface HeroProps {
    onLaunch: () => void;
    onLearnMore: () => void;
    stats?: {
        returned: number;
        successRate: string;
        activeUsers: number;
    };
}

export const Hero: React.FC<HeroProps> = ({ onLaunch, onLearnMore, stats }) => {
    return (
        <section className="flex-grow flex flex-col items-center justify-center relative pt-24 animate-fade-up min-h-[85vh] overflow-hidden">
            <div className="max-w-7xl w-full px-6 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center relative z-10">
                <div className="text-left space-y-12 order-2 lg:order-1">
                    {/* Futuristic Status Badge */}
                    <div className="inline-flex items-center gap-4 px-6 py-3 rounded-2xl border border-white/5 bg-white/5 text-slate-500 text-[10px] font-black uppercase tracking-[0.4em] animate-scale-in backdrop-blur-xl">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.5)]"></span>
                        </span>
                        <span className="opacity-80">Matrix Hub Operational</span>
                    </div>

                    <h1 className="text-7xl md:text-9xl font-display font-black leading-[0.8] tracking-tighter hero-text">
                        Lost it? <br />
                        <span className="bg-gradient-to-r from-electric-400 via-indigo-400 to-neon-400 bg-clip-text text-transparent animate-gradient">
                            Found It.
                        </span>
                    </h1>

                    <p className="text-2xl text-secondary max-w-xl leading-relaxed font-medium opacity-80">
                        The official <span className="text-electric-500 font-black">AI-Neural</span> recovery network for LNMIIT.
                        Secure, automated, and hyper-efficient asset tracking.
                    </p>

                    {/* Premium Stats Grid */}
                    <div className="grid grid-cols-3 gap-8 pt-6">
                        {[
                            { label: 'Returned', value: stats?.returned ?? 0, color: 'text-emerald-500' },
                            { label: 'Success', value: stats?.successRate ?? '0%', color: 'text-electric-500' },
                            { label: 'Active', value: stats?.activeUsers ?? 0, color: 'text-neon-500' }
                        ].map((s, i) => (
                            <div key={i} className="glass-panel p-6 rounded-[2rem] flex flex-col items-center justify-center border-white/5 group/stat hover:bg-white/[0.08] transition-all duration-500 shadow-xl">
                                <div className={`text-5xl font-display font-black ${s.color} group-hover/stat:scale-110 transition-transform tracking-tighter`}>{s.value}</div>
                                <div className="text-[10px] text-slate-500 font-black uppercase tracking-[0.2em] mt-3 opacity-60">{s.label}</div>
                            </div>
                        ))}
                    </div>

                    {/* Immersive CTAs */}
                    <div className="flex flex-wrap gap-6 pt-6">
                        <button
                            onClick={onLaunch}
                            className="bg-electric-600 hover:bg-electric-500 px-12 py-6 rounded-[1.5rem] text-white font-black uppercase tracking-[0.3em] text-[11px] flex items-center gap-6 group transition-all transform hover:scale-105 shadow-3xl shadow-electric-900/30 active:scale-95 relative overflow-hidden"
                        >
                            <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
                            <span>Launch Database</span>
                            <i className="fa-solid fa-arrow-right-long group-hover:translate-x-2 transition-transform"></i>
                        </button>
                        <button
                            onClick={onLearnMore}
                            className="glass-button px-12 py-6 rounded-[1.5rem] text-primary font-black uppercase tracking-[0.3em] text-[11px] flex items-center gap-6 transition-all border-white/10 active:scale-95 hover:bg-white/10"
                        >
                            <span>Protocol Intel</span>
                            <i className="fa-solid fa-chevron-down opacity-30 group-hover:translate-y-1 transition-transform"></i>
                        </button>
                    </div>
                </div>

                {/* Hero Decorative Floating Elements */}
                <div className="hidden lg:flex justify-center order-1 lg:order-2 relative">
                    <div className="absolute inset-0 bg-electric-500/10 rounded-full blur-[120px] animate-pulse"></div>
                    <div className="relative w-96 h-96">
                        <div className="absolute inset-0 bg-linear-to-br from-electric-600/30 to-neon-500/30 rounded-[3rem] rotate-12 opacity-20 blur-2xl animate-mesh-move"></div>
                        <div className="relative glass-panel rounded-[3rem] p-12 flex flex-col items-center justify-center border-white/20 shadow-3xl hover:rotate-2 transition-transform duration-1000">
                            <i className="fa-solid fa-shield-cat text-9xl text-electric-400/80 animate-float drop-shadow-[0_0_20px_rgba(139,92,246,0.3)]"></i>
                            <div className="absolute top-8 right-8 w-4 h-4 rounded-full bg-neon-400 shadow-[0_0_15px_#06b6d4] animate-pulse"></div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};
