import React from 'react';

interface ToastProps {
    message: string;
    type: 'success' | 'error' | 'info';
    onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, type, onClose }) => {
    const eliteColors = {
        success: 'var(--color-success)',
        error: 'var(--color-error)',
        info: 'var(--color-primary)',
    }[type];

    const icon = {
        success: 'fa-shield-check',
        error: 'fa-triangle-exclamation',
        info: 'fa-signal-stream',
    }[type];

    return (
        <div className="fixed top-12 right-12 z-[100] animate-fade-slide-up">
            <div className="glass-layer-2 px-8 py-6 rounded-[2.5rem] shadow-4xl flex items-center gap-6 min-w-[340px] max-w-[450px] relative overflow-hidden group hover:glass-layer-3 transition-all cursor-pointer border-white/5">
                {/* Spectral Accent Shimmer */}
                <div
                    className="absolute left-0 top-0 bottom-0 w-2.5 opacity-80"
                    style={{ backgroundColor: eliteColors, boxShadow: `0 0 20px ${eliteColors}` }}
                ></div>

                <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 relative overflow-hidden bg-white/5 border border-white/5">
                    <div
                        className="absolute inset-0 opacity-10 animate-pulse"
                        style={{ backgroundColor: eliteColors }}
                    ></div>
                    <i className={`fa-solid ${icon} text-2xl relative z-10`} style={{ color: eliteColors }}></i>
                </div>

                <div className="flex-1">
                    <p className="text-micro font-black uppercase tracking-[0.4em] opacity-40 mb-2" style={{ color: eliteColors }}>
                        System Protocol: {type}
                    </p>
                    <p className="text-sm font-black text-primary tracking-tight leading-relaxed">{message}</p>
                </div>

                <button
                    onClick={onClose}
                    className="w-10 h-10 flex items-center justify-center rounded-xl glass-layer-1 text-secondary hover:text-primary transition-all hover:rotate-90 group-hover:scale-110 active:scale-90"
                >
                    <i className="fa-solid fa-xmark text-sm"></i>
                </button>

                {/* Shimmer Shard Tracer */}
                <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-2000 pointer-events-none"></div>
            </div>
        </div>
    );
};
