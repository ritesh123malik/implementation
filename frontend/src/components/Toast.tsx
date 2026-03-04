import React from 'react';

interface ToastProps {
    message: string;
    type: 'success' | 'error' | 'info';
    onClose: () => void;
    style?: React.CSSProperties;
}

export const Toast: React.FC<ToastProps> = ({ message, type, onClose, style }) => {
    const accentColor = {
        success: '#00FFB2',
        error: '#FF3D6B',
        info: '#7B61FF',
    }[type];

    const icon = {
        success: 'fa-shield-check',
        error: 'fa-triangle-exclamation',
        info: 'fa-signal-stream',
    }[type];

    const statusLabel = {
        success: 'VALIDATED',
        error: 'BREACH',
        info: 'OVERRIDE',
    }[type];

    return (
        <div style={style} className="relative z-[100] animate-toast-in transition-all duration-500 mb-4">
            <div
                className="bg-[#0A1423]/90 border border-[#3D5A6E]/30 rounded-[2px] p-5 flex items-center gap-5 min-w-[320px] max-w-[420px] shadow-[0_0_30px_rgba(0,0,0,0.5)] group relative overflow-hidden backdrop-blur-xl"
                style={{ borderLeft: `3px solid ${accentColor}` }}
            >
                {/* Connection Pulse Decoration */}
                <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center bg-[#050A0F] border border-[#3D5A6E]/20 rounded-[2px] relative overflow-hidden">
                    <div
                        className="absolute inset-0 opacity-10 animate-pulse"
                        style={{ backgroundColor: accentColor }}
                    ></div>
                    <i className={`fa-solid ${icon} text-xl relative z-10`} style={{ color: accentColor }}></i>
                </div>

                <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                        <span
                            className="font-[Orbitron] text-[9px] font-black tracking-[0.2em]"
                            style={{ color: accentColor }}
                        >
                            PROTOCOL::{statusLabel}
                        </span>
                        <span className="font-['JetBrains_Mono'] text-[8px] text-[#3D5A6E] tracking-tighter uppercase">
                            Sig_ID: {Math.random().toString(36).substring(7).toUpperCase()}
                        </span>
                    </div>
                    <p className="font-['DM_Sans'] text-[13px] font-bold text-[#E8F4F8] leading-tight tracking-tight">
                        {message.toUpperCase()}
                    </p>
                </div>

                <button
                    onClick={onClose}
                    className="text-[#3D5A6E] hover:text-[#E8F4F8] transition-colors"
                >
                    <i className="fa-solid fa-xmark"></i>
                </button>

                {/* Draining Protocol Bar */}
                <div
                    className="absolute bottom-0 left-0 h-[2px] animate-toast-drain"
                    style={{ backgroundColor: accentColor, boxShadow: `0 0 10px ${accentColor}` }}
                ></div>
            </div>

            <style>{`
        @keyframes toast-in {
          0% { transform: translateX(100%) skewX(-5deg); opacity: 0; }
          60% { transform: translateX(-10px) skewX(2deg); opacity: 1; }
          100% { transform: translateX(0) skewX(0); opacity: 1; }
        }
        @keyframes toast-drain {
          0% { width: 100%; }
          100% { width: 0%; }
        }
        .animate-toast-in {
          animation: toast-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-toast-drain {
          animation: toast-drain 5s linear forwards;
        }
      `}</style>
        </div>
    );
};
