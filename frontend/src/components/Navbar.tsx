import React, { useState, useEffect } from 'react';
import type { User } from '../types';

interface NavbarProps {
    setActiveTab: (tab: string) => void;
    user: User | null;
    onLogin: () => void;
    onLogout: () => void;
    onLogoClick?: () => void;
    activeTab?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
    setActiveTab,
    user,
    onLogin,
    onLogout,
    onLogoClick,
    activeTab = 'feed'
}) => {
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 20);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const navLinks = [
        { id: 'feed', label: 'FEED' },
        { id: 'report', label: 'POST SIGNAL' },
        { id: 'profile', label: 'PROFILE' },
    ];

    if (user?.is_admin) {
        navLinks.push({ id: 'admin', label: 'ADMIN OPS' });
    }

    return (
        <nav className={`fixed top-0 left-0 w-full h-16 z-[100] transition-all duration-300 border-b ${isScrolled ? 'bg-[#050A0F]/95 backdrop-blur-xl border-[#00FFB2]/20 shadow-[0_4px_30px_rgba(0,0,0,0.5)]' : 'bg-transparent border-transparent'
            }`}>
            {/* Animated Sweep Line (Once on load) */}
            <div className="absolute bottom-0 left-0 h-[2px] bg-[#00FFB2] shadow-[0_0_10px_#00FFB2] animate-scanning-beam"></div>

            <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex justify-between items-center">
                {/* Left: Logo */}
                <div
                    className="flex flex-col cursor-pointer group"
                    onClick={onLogoClick}
                    role="button"
                    tabIndex={0}
                >
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#00FFB2] animate-pulse shadow-[0_0_8px_#00FFB2]"></div>
                        <div className="font-[Orbitron] font-black text-lg tracking-wider text-[#00FFB2]">
                            LNMIIT <span className="font-normal text-[#3D5A6E]">/</span> <span className="font-semibold text-[#7A9BB5]">L&F</span>
                        </div>
                    </div>
                    <div className="font-[Orbitron] text-[9px] font-normal tracking-[0.3em] text-[#3D5A6E] -mt-1 pl-4">
                        SIGNAL NETWORK
                    </div>
                </div>

                {/* Center: Desktop Nav */}
                <div className="hidden md:flex items-center gap-8">
                    {navLinks.map((link) => (
                        <button
                            key={link.id}
                            onClick={() => setActiveTab(link.id)}
                            className={`relative font-[Orbitron] text-[11px] font-semibold tracking-[0.2em] transition-all duration-200 group flex items-center ${activeTab === link.id ? 'text-[#00FFB2]' : 'text-[#3D5A6E] hover:text-[#00FFB2]'
                                }`}
                        >
                            <span className={`absolute -left-4 opacity-0 transition-all duration-200 transform translate-x-1 ${activeTab === link.id ? 'opacity-100 translate-x-0' : 'group-hover:opacity-100 group-hover:translate-x-0'
                                }`}>
                                &gt;
                            </span>
                            {link.label}
                            {activeTab === link.id && (
                                <div className="absolute -bottom-1 left-0 w-full h-[1px] bg-[#00FFB2] shadow-[0_0_8px_#00FFB2]"></div>
                            )}
                        </button>
                    ))}
                </div>

                {/* Right: User Controls */}
                <div className="flex items-center gap-4">
                    {!user ? (
                        <button
                            onClick={onLogin}
                            className="cyber-button-primary px-5 py-2 !font-bold"
                        >
                            CONNECT
                        </button>
                    ) : (
                        <div className="flex items-center gap-4">
                            {/* Karma Badge */}
                            <div className="hidden sm:flex items-center gap-2 px-3 py-1 border border-[#FFD166]/20 bg-[#FFD166]/5 rounded-[2px]">
                                <span className="text-sm">⚡</span>
                                <span className="font-['JetBrains_Mono'] text-[11px] font-bold text-[#FFD166]">{user.karma ?? 0}</span>
                            </div>

                            {/* Profile/Logout */}
                            <div className="flex items-center gap-2">
                                <div
                                    className="w-8 h-8 rounded-full border border-[#00FFB2]/30 hover:border-[#00FFB2] transition-colors cursor-pointer overflow-hidden p-[1px]"
                                    onClick={() => setActiveTab('profile')}
                                >
                                    <img src={user.photoURL || `https://ui-avatars.com/api/?name=${user.name}&background=0D1117&color=00FFB2`} alt="avatar" className="w-full h-full rounded-full object-cover" />
                                </div>
                                <button
                                    onClick={onLogout}
                                    className="p-2 text-[#3D5A6E] hover:text-[#FF3D6B] transition-colors"
                                    title="Disconnect Signal"
                                >
                                    <i className="fa-solid fa-power-off text-sm"></i>
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Mobile Toggle */}
                    <button
                        className="md:hidden p-2 text-[#00FFB2]"
                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    >
                        <i className={`fa-solid ${isMobileMenuOpen ? 'fa-xmark' : 'fa-bars-staggered'} text-xl`}></i>
                    </button>
                </div>
            </div>

            {/* Mobile Menu Overlay */}
            {isMobileMenuOpen && (
                <div className="fixed inset-0 top-16 bg-[#050A0F]/98 backdrop-blur-2xl z-50 md:hidden animate-in fade-in slide-in-from-right duration-300">
                    <div className="flex flex-col p-8 gap-8">
                        {navLinks.map((link, idx) => (
                            <button
                                key={link.id}
                                onClick={() => {
                                    setActiveTab(link.id);
                                    setIsMobileMenuOpen(false);
                                }}
                                className={`text-left font-[Orbitron] text-lg font-bold tracking-[0.2em] transition-all animate-in slide-in-from-left duration-300`}
                                style={{ animationDelay: `${idx * 50}ms` }}
                            >
                                <span className="text-[#00FFB2] mr-4">&gt;</span>
                                {link.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}

        </nav>
    );
};
