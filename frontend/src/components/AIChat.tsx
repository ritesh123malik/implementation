import React, { useState, useRef, useEffect } from 'react';
import { apiService } from '../services/apiService';
import type { User } from '../types';

interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

interface AIChatProps {
    showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
    user: User | null;
}

export const AIChat: React.FC<AIChatProps> = ({ showToast, user }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<{ text: string; sender: 'user' | 'ai' }[]>([
        { text: "Hello! I'm your LNMIIT Navigator. How can I help you today?", sender: 'ai' }
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isTyping]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;
        if (!user) {
            showToast('Please sign in to chat with the AI', 'error');
            return;
        }

        const userMessage = input.trim();
        setMessages(prev => [...prev, { text: userMessage, sender: 'user' }]);
        setInput('');
        setIsTyping(true);

        try {
            const chatHistory: ChatMessage[] = messages.map(m => ({
                role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
                content: m.text
            }));
            chatHistory.push({ role: 'user', content: userMessage });

            const response = await apiService.chat(chatHistory);
            setIsTyping(false);
            const reply = response.data || "I'm not sure how to respond to that.";
            setMessages(prev => [...prev, { text: reply, sender: 'ai' }]);

            if (reply.toLowerCase().includes('report form')) {
                showToast('AI: Navigating to report form', 'info');
            }
        } catch (err: unknown) {
            setIsTyping(false);
            setMessages(prev => [...prev, { text: "I'm having trouble connecting to the LNMIIT brain. Please try again later.", sender: 'ai' }]);
        }
    };

    return (
        <>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`fixed bottom-10 right-10 w-20 h-20 rounded-[2rem] glass-layer-2 shadow-2xl flex items-center justify-center transition-all z-50 group hover:glass-layer-3 active:scale-90 ${isOpen ? 'glass-layer-3' : ''}`}
                aria-label="Toggle AI Assistant"
            >
                <div className="absolute inset-0 bg-elite-primary/20 rounded-[2rem] blur-2xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <i className={`fa-solid ${isOpen ? 'fa-xmark' : 'fa-sparkles'} text-3xl relative z-10 text-elite-primary ${isOpen ? 'rotate-90' : 'group-hover:rotate-12'} transition-all duration-500`}></i>
            </button>

            {isOpen && (
                <div className="fixed bottom-36 right-10 w-[90vw] md:w-[420px] glass-layer-2 rounded-[4rem] overflow-hidden flex flex-col shadow-3xl z-50 animate-fade-slide-up border-white/5 max-h-[80vh]">
                    <div className="p-10 border-b border-white/5 flex justify-between items-center group/header relative overflow-hidden">
                        {/* Shimmer Shard Header */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover/header:translate-x-full transition-transform duration-2000 pointer-events-none"></div>

                        <div className="flex items-center gap-6">
                            <div className="w-16 h-16 rounded-[2rem] bg-gradient-to-br from-elite-primary to-elite-accent flex items-center justify-center text-white shadow-2xl shadow-elite-primary/25 group-hover/header:rotate-12 transition-transform duration-500">
                                <i className="fa-solid fa-brain-circuit text-3xl"></i>
                            </div>
                            <div>
                                <h3 className="text-xl font-display font-black text-primary tracking-tight">Neural Navigator</h3>
                                <div className="flex items-center gap-2.5">
                                    <span className="w-2.5 h-2.5 bg-elite-primary rounded-full animate-pulse shadow-[0_0_15px_var(--color-primary)]"></span>
                                    <p className="text-micro text-secondary font-black uppercase tracking-[0.4em]">Signal Active</p>
                                </div>
                            </div>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="w-12 h-12 rounded-2xl glass-layer-1 flex items-center justify-center text-secondary hover:text-primary transition-all">
                            <i className="fa-solid fa-chevron-down opacity-60"></i>
                        </button>
                    </div>

                    <div className="flex-1 p-10 space-y-10 overflow-y-auto min-h-[450px] scrollbar-hide">
                        {messages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.sender === 'ai' ? (
                                    <div className="max-w-[88%] glass-layer-1 rounded-[2.5rem] rounded-tl-none p-6 shadow-xl relative group/msg">
                                        <div className="absolute -left-3 top-0 w-6 h-6 bg-white/[0.04] backdrop-blur-3xl rounded-full border border-white/5 flex items-center justify-center text-[10px] text-elite-primary opacity-40">
                                            <i className="fa-solid fa-atom"></i>
                                        </div>
                                        <div className="space-y-4">
                                            <p className="text-secondary text-sm leading-[1.7] font-medium tracking-tight group-hover/msg:text-primary transition-colors">{msg.text}</p>
                                            {msg.text.toLowerCase().includes('report') && (
                                                <button className="mt-4 text-micro font-black uppercase tracking-[0.4em] text-elite-primary hover:text-elite-accent transition-colors flex items-center gap-3">
                                                    Initialize Path <i className="fa-solid fa-arrow-right-long text-[8px]"></i>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="max-w-[88%] bg-gradient-to-br from-elite-primary to-elite-accent text-white rounded-[2.5rem] rounded-tr-none p-6 shadow-2xl shadow-elite-primary/20">
                                        <p className="text-sm leading-[1.7] font-black tracking-tight">{msg.text}</p>
                                    </div>
                                )}
                            </div>
                        ))}
                        {isTyping && (
                            <div className="flex justify-start">
                                <div className="glass-layer-1 rounded-[2.5rem] rounded-tl-none px-6 py-5">
                                    <div className="flex items-center gap-3">
                                        <div className="w-2 h-2 bg-elite-primary rounded-full animate-bounce"></div>
                                        <div className="w-2 h-2 bg-elite-primary rounded-full animate-bounce [animation-delay:0.2s]"></div>
                                        <div className="w-2 h-2 bg-elite-primary rounded-full animate-bounce [animation-delay:0.4s]"></div>
                                    </div>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <form onSubmit={handleSend} className="p-8 glass-layer-1 border-t border-white/5 flex gap-4">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder={user ? "Command neural network..." : "Sync credentials to chat"}
                            disabled={!user}
                            className="elite-input flex-1 !py-5 !px-8 font-black !text-sm"
                        />
                        <button
                            type="submit"
                            disabled={!user || isTyping}
                            className="w-16 h-16 rounded-[1.5rem] bg-elite-primary hover:bg-elite-accent text-white flex items-center justify-center shadow-2xl shadow-elite-primary/30 transition-all hover:scale-110 active:scale-90 disabled:opacity-50 disabled:scale-100"
                        >
                            <i className="fa-solid fa-shuttle-space text-lg transition-transform group-hover:translate-x-px group-hover:-translate-y-px"></i>
                        </button>
                    </form>
                </div>
            )}
        </>
    );
};
