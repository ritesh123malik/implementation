import React from 'react';
import { motion } from 'framer-motion';

export const ContactHub: React.FC = () => {
    const contacts = [
        {
            id: 'helpline',
            title: 'Elite Helpline',
            desc: '24/7 Security Operations Center',
            icon: 'fa-phone-rotary',
            color: 'text-red-500',
            glow: 'shadow-red-500/20',
            action: 'Call Now',
            protocol: 'SOC-P1',
            animation: 'pulse'
        },
        {
            id: 'email',
            title: 'Neural Mail',
            desc: 'Official support transmission line',
            icon: 'fa-envelope-open-text',
            color: 'text-elite-primary',
            glow: 'shadow-blue-500/20',
            action: 'Send Signal',
            protocol: 'SMTP-TLS',
            animation: 'tilt'
        },
        {
            id: 'president',
            title: 'Senate Authority',
            desc: 'Presidential oversight & protocols',
            icon: 'fa-crown',
            color: 'text-yellow-500',
            glow: 'shadow-yellow-500/20',
            action: 'Contact Office',
            protocol: 'EXE-LEVEL',
            animation: 'gold'
        }
    ];

    return (
        <section className="mt-32">
            <div className="flex flex-col items-center mb-16 text-center">
                <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full border border-white/5 bg-white/5 text-secondary text-micro font-black uppercase tracking-[0.4em] mb-6 backdrop-blur-xl">
                    <span className="w-1.5 h-1.5 bg-elite-primary rounded-full animate-pulse shadow-[0_0_8px_var(--color-primary)]"></span>
                    Communication Matrix
                </div>
                <h2 className="text-primary tracking-tighter mb-4">Support & <span className="bg-gradient-to-r from-elite-primary to-elite-accent bg-clip-text text-transparent">Protocols</span></h2>
                <p className="text-secondary max-w-md text-sm font-medium opacity-60">Synchronize with campus authorities through established neural nodes.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {contacts.map((contact, i) => (
                    <motion.div
                        key={contact.id}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: i * 0.1, ease: [0.4, 0, 0.2, 1] }}
                        whileHover={{ scale: 1.03 }}
                        className={`glass-layer-2 p-10 rounded-[3rem] relative overflow-hidden group cursor-pointer ${contact.id === 'president' ? 'border-yellow-500/20 hover:border-yellow-500/50' : 'hover:border-elite-primary/30'
                            }`}
                    >
                        {/* Elite Background Artifact */}
                        <div className={`absolute -top-24 -right-24 w-48 h-48 rounded-full blur-[80px] opacity-10 group-hover:opacity-20 transition-opacity ${contact.id === 'helpline' ? 'bg-red-500' : contact.id === 'president' ? 'bg-yellow-500' : 'bg-blue-500'
                            }`}></div>

                        <div className="relative z-10 flex flex-col h-full">
                            <div className="flex justify-between items-start mb-10">
                                <div className={`w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center border border-white/5 shadow-inner transition-all duration-500 group-hover:scale-110 group-hover:glass-layer-1 ${contact.id === 'president' ? 'shadow-yellow-500/10' : ''
                                    }`}>
                                    <i className={`fa-solid ${contact.icon} text-3xl ${contact.color} icon-tilt ${contact.id === 'helpline' ? 'animate-pulse' : ''
                                        }`}></i>
                                </div>
                                <div className="text-right">
                                    <span className={`text-[8px] font-black uppercase tracking-[0.4em] opacity-40 group-hover:opacity-80 transition-opacity ${contact.color}`}>
                                        {contact.protocol}
                                    </span>
                                    {contact.id === 'helpline' && (
                                        <div className="flex items-center gap-1.5 mt-2 justify-end">
                                            <span className="w-1 h-1 bg-red-500 rounded-full animate-ping"></span>
                                            <span className="text-[7px] font-black text-red-500 uppercase tracking-widest">Live Node</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <h3 className="card-title text-primary tracking-tight mb-3 group-hover:translate-x-1 transition-transform">{contact.title}</h3>
                            <p className="text-secondary text-micro font-medium opacity-60 leading-relaxed mb-auto group-hover:opacity-80 transition-opacity">{contact.desc}</p>

                            <div className="mt-10 flex items-center justify-between">
                                <span className={`text-[10px] font-black uppercase tracking-[0.3em] ${contact.color} opacity-80 group-hover:opacity-100 transition-opacity`}>
                                    {contact.action}
                                </span>
                                <div className={`w-10 h-10 rounded-full glass-layer-1 flex items-center justify-center text-primary opacity-0 group-hover:opacity-100 group-hover:translate-x-0 translate-x-4 transition-all duration-350`}>
                                    <i className="fa-solid fa-arrow-right-long text-xs"></i>
                                </div>
                            </div>
                        </div>

                        {/* President Gold Edge Glow */}
                        {contact.id === 'president' && (
                            <div className="absolute inset-0 border border-yellow-500/0 group-hover:border-yellow-500/30 rounded-[3rem] pointer-events-none transition-all duration-500 shadow-[inset_0_0_20px_rgba(234,179,8,0)] group-hover:shadow-[inset_0_0_40px_rgba(234,179,8,0.1)]"></div>
                        )}

                        {/* Shimmer Shard */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1500"></div>
                    </motion.div>
                ))}
            </div>
        </section>
    );
};
