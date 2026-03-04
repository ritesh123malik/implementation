import React from 'react';

export const ImagePlaceholder: React.FC = () => {
    return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#050A0F] relative group/placeholder overflow-hidden">
            {/* Denser Grid Background */}
            <div className="absolute inset-0 opacity-10 pointer-events-none bg-[linear-gradient(rgba(0,255,178,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,178,0.05)_1px,transparent_1px)] [background-size:20px_20px]"></div>

            <div className="relative z-10 flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-[2px] bg-[#0A1423] border border-[#00FFB2]/10 flex items-center justify-center text-[#3D5A6E] transition-all duration-500 group-hover/placeholder:border-[#00FFB2]/30 group-hover/placeholder:shadow-[0_0_15px_rgba(0,255,178,0.1)]">
                    <i className="fa-solid fa-camera text-xl opacity-40"></i>
                </div>
                <div className="flex flex-col items-center gap-1">
                    <span className="font-[Orbitron] text-[9px] font-bold uppercase tracking-[0.2em] text-[#3D5A6E]">
                        NO SIGNAL IMAGE
                    </span>
                    <span className="font-['JetBrains_Mono'] text-[7px] uppercase tracking-widest text-[#3D5A6E]/40">
                        ERR: SOURCE_NOT_ACQUIRED
                    </span>
                </div>
            </div>

            {/* Scanning Line overlay for placeholder */}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#00FFB2]/5 to-transparent h-20 w-full animate-scanline pointer-events-none"></div>
        </div>
    );
};
