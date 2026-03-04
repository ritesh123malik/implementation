import React from 'react';
import type { User } from '../types';
import { useTheme } from '../context/ThemeContext';


interface NavbarProps {
    setActiveTab: (tab: string) => void;
    user: User | null;
    onLogin: () => void;
    onLogout: () => void;
}


export const Navbar: React.FC<NavbarProps> = ({ setActiveTab, user, onLogin, onLogout }) => {
    const { theme, toggleTheme } = useTheme();
    return (
        <nav className="fixed top-4 left-1/2 -translate-x-1/2 w-[95%] max-w-7xl z-50 glass-panel rounded-2xl px-6 py-3 flex justify-between items-center group transition-all duration-500 hover:w-[98%] hover:bg-slate-900/80" aria-label="Main Navigation">
            {/* Logo */}
            <div
                className="flex items-center gap-3 cursor-pointer group/logo relative"
                onClick={() => setActiveTab('feed')}
                role="button"
                tabIndex={0}
            >
                <div className="relative">
                    <div className="w-11 h-11 rounded-xl bg-linear-to-br from-electric-600 to-neon-500 flex items-center justify-center shadow-lg shadow-electric-500/20 group-hover/logo:scale-110 group-hover/logo:rotate-3 transition-all duration-400">
                        <i className="fa-solid fa-layer-group text-white text-lg"></i>
                    </div>
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-midnight animate-pulse"></span>
                </div>
                <div className="hidden sm:block">
                    <h1 className="text-xl font-display font-bold tracking-tight text-white group-hover/logo:tracking-normal transition-all duration-300">
                        LNMIIT<span className="text-electric-400">Portal</span>
                    </h1>
                    <p className="text-[9px] text-slate-400 font-bold tracking-[0.25em] uppercase">Lost & Found</p>
                </div>
            </div>

            {/* Desktop Nav Links */}
            <div className="hidden lg:flex items-center gap-2 p-1 bg-white/5 rounded-xl border border-white/5">
                <button
                    onClick={() => setActiveTab('feed')}
                    className="px-4 py-2 text-sm font-bold text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                >
                    Browse Feed
                </button>
                <button
                    onClick={() => setActiveTab('report')}
                    className="px-4 py-2 text-sm font-bold text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                >
                    Report Item
                </button>
                {user?.is_admin && (
                    <button
                        onClick={() => setActiveTab('admin')}
                        className="px-4 py-2 text-sm font-bold text-electric-400 hover:text-electric-300 hover:bg-electric-500/10 rounded-lg transition-all flex items-center gap-2"
                    >
                        <i className="fa-solid fa-shield-halved"></i> Admin
                    </button>
                )}
            </div>

            {/* User Controls */}
            <div className="flex items-center gap-4">
                {!user ? (
                    <button
                        onClick={onLogin}
                        className="px-6 py-2.5 bg-electric-600 hover:bg-electric-500 rounded-xl text-sm font-bold text-white shadow-xl shadow-electric-900/20 transition-all hover:scale-105 active:scale-95"
                    >
                        Sign In
                    </button>
                ) : (
                    <>
                        <div className="hidden md:flex items-center gap-3 bg-white/5 px-4 py-1.5 rounded-xl border border-white/5 group-hover:bg-white/10 transition-colors">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-linear-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
                                    <i className="fa-solid fa-star text-white text-[10px]"></i>
                                </div>
                                <div className="text-left leading-tight">
                                    <div className="text-sm font-bold text-slate-100">{user?.karma ?? 0}</div>
                                    <div className="text-[8px] text-slate-500 uppercase tracking-widest font-black">Karma</div>
                                </div>
                            </div>
                        </div>

                        <div className="hidden md:flex flex-col text-right leading-tight">
                            <span className="text-sm font-bold text-white max-w-[120px] truncate">{user?.name ?? 'Student'}</span>
                            <span className="text-[10px] text-slate-500 font-medium truncate max-w-[120px]">{user?.email ?? 'user@lnmiit.ac.in'}</span>
                        </div>

                        {/* Theme Toggle */}
                        <button
                            onClick={toggleTheme}
                            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-electric-500/10 text-electric-400 border border-white/5 transition-all flex items-center justify-center group/theme"
                            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                        >
                            <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'} text-sm transition-transform duration-500 group-hover/theme:rotate-[360deg]`}></i>
                        </button>

                        <button
                            onClick={onLogout}
                            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-red-500/10 hover:text-red-400 transition-all flex items-center justify-center border border-white/5 group/logout"
                            title="Logout"
                        >
                            <i className="fa-solid fa-power-off text-sm opacity-60 group-hover/logout:opacity-100 group-hover/logout:rotate-12 transition-all"></i>
                        </button>
                    </>
                )}
            </div>
        </nav>
    );
};
