import React, { useEffect, useState } from 'react';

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
    const [typedText, setTypedText] = useState('');
    const fullText = "WE'LL FIND IT.";

    useEffect(() => {
        const timeout = setTimeout(() => {
            let i = 0;
            const interval = setInterval(() => {
                setTypedText(fullText.slice(0, i));
                i++;
                if (i > fullText.length) clearInterval(interval);
            }, 40);
            return () => clearInterval(interval);
        }, 1000); // Start after staggered headlines
        return () => clearTimeout(timeout);
    }, []);

    return (
        <section className="relative w-full min-h-screen flex flex-col items-center justify-center overflow-hidden py-24">
            {/* Animated Signal Nodes Background */}
            <div className="absolute inset-0 pointer-events-none">
                {[...Array(20)].map((_, i) => (
                    <div
                        key={i}
                        className="absolute rounded-full opacity-20 animate-float-up"
                        style={{
                            width: `${Math.random() * 6 + 2}px`,
                            height: `${Math.random() * 6 + 2}px`,
                            left: `${Math.random() * 100}%`,
                            top: `${Math.random() * 100}%`,
                            backgroundColor: i % 3 === 0 ? '#00FFB2' : i % 3 === 1 ? '#FF3D6B' : '#7B61FF',
                            animationDuration: `${Math.random() * 5 + 4}s`,
                            animationDelay: `${Math.random() * 5}s`,
                        }}
                    />
                ))}
            </div>

            {/* Radial Signal Glows */}
            <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-[#FF3D6B]/10 blur-[120px] rounded-full pointer-events-none"></div>
            <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-[#00FFB2]/10 blur-[120px] rounded-full pointer-events-none"></div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10 flex flex-col items-center text-center">
                {/* Headlines */}
                <div className="space-y-2 mb-8">
                    <h1 className="font-[Orbitron] font-black text-4xl md:text-7xl lg:text-8xl text-[#E8F4F8] tracking-tighter animate-in fade-in slide-in-from-bottom-8 duration-700">
                        LOST SOMETHING?
                    </h1>
                    <h1 className="font-[Orbitron] font-black text-4xl md:text-7xl lg:text-8xl text-[#00FFB2] tracking-tighter h-[1.2em]">
                        {typedText}
                        <span className="inline-block w-[2px] h-[0.8em] bg-[#00FFB2] ml-1 animate-pulse"></span>
                    </h1>
                </div>

                <p className="font-['DM_Sans'] text-lg md:text-xl text-[#7A9BB5] max-w-2xl mb-12 animate-in fade-in duration-1000 delay-500">
                    LNMIIT Campus Signal Recovery Network. <br className="hidden sm:block" />
                    The official digital perimeter for lost & found assets.
                </p>

                {/* Stats Row */}
                <div className="flex flex-wrap justify-center gap-12 md:gap-20 mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-700">
                    {[
                        { label: 'SIGNALS RECOVERED', value: stats?.returned ?? 847 },
                        { label: 'STUDENTS CONNECTED', value: stats?.activeUsers ?? '2.3K' },
                        { label: 'RECOVERY RATE', value: stats?.successRate ?? '94%' },
                    ].map((stat, i) => (
                        <div key={i} className="flex flex-col items-center gap-2">
                            <span className="font-['JetBrains_Mono'] font-bold text-3xl md:text-4xl text-[#00FFB2]">
                                {stat.value}
                            </span>
                            <span className="font-[Orbitron] text-[9px] md:text-[10px] font-semibold tracking-[0.2em] text-[#3D5A6E]">
                                {stat.label}
                            </span>
                        </div>
                    ))}
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row gap-6 animate-in fade-in duration-700 delay-1000">
                    <button
                        onClick={onLaunch}
                        className="cyber-button-primary px-10 py-5 !bg-[#FF3D6B] !text-[#E8F4F8] hover:shadow-[0_0_20px_rgba(255,61,107,0.4)]"
                    >
                        BROADCAST LOST SIGNAL
                    </button>
                    <button
                        onClick={onLearnMore}
                        className="cyber-button-outline px-10 py-5"
                    >
                        SCAN FOUND SIGNALS
                    </button>
                </div>

                {/* Scroll Indicator */}
                <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce opacity-40">
                    <span className="font-[Orbitron] text-[9px] tracking-[0.2em] text-[#3D5A6E]">SCROLL TO SCAN FEED</span>
                    <i className="fa-solid fa-chevron-down text-[#3D5A6E] text-xs"></i>
                </div>
            </div>

        </section>
    );
};
