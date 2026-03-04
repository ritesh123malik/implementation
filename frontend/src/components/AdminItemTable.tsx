import React, { useState, useEffect, useCallback } from 'react';
import { apiService } from '../services/apiService';
import type { FeedItem } from '../types';

interface AdminItemTableProps {
    showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminItemTable: React.FC<AdminItemTableProps> = ({ showToast }) => {
    const [items, setItems] = useState<FeedItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [type, setType] = useState('all');
    const [status, setStatus] = useState('all');

    const fetchItems = useCallback(async () => {
        try {
            setLoading(true);
            const res = await apiService.adminGetItems({
                page,
                limit: 10,
                search: search || undefined,
                type: type === 'all' ? undefined : type,
                status: status === 'all' ? undefined : status
            });
            if (res.data) {
                setItems(res.data.items);
                setTotal(res.data.total);
            }
        } catch (err) {
            showToast('FAILED TO SYNC NODE DATABASE', 'error');
        } finally {
            setLoading(false);
        }
    }, [page, search, type, status, showToast]);

    useEffect(() => {
        fetchItems();
    }, [fetchItems]);

    const handleStatusChange = async (id: number, newStatus: string) => {
        try {
            await apiService.adminUpdateItem(id, { status: newStatus as any });
            showToast(`PROTOCOL UPDATE: ${newStatus.toUpperCase()}`, 'success');
            fetchItems();
        } catch {
            showToast('STATUS UPDATE REJECTED', 'error');
        }
    };

    const handleDelete = async (id: number) => {
        if (!window.confirm('PERMANENTLY PURGE THIS NODE FROM THE MATRIX?')) return;
        try {
            await apiService.adminDeleteItem(id);
            showToast('NODE PERMANENTLY DELETED', 'success');
            fetchItems();
        } catch {
            showToast('PURGE FAILED', 'error');
        }
    };

    return (
        <div className="bg-[#0A1423]/30 border border-[#3D5A6E]/20 rounded-[2px] overflow-hidden">
            {/* Table Controls */}
            <div className="p-6 border-b border-[#3D5A6E]/20 bg-[#050A0F]/50 flex flex-col md:flex-row gap-6">
                <div className="relative flex-1 group">
                    <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-[#3D5A6E] group-focus-within:text-[#00FFB2] transition-colors"></i>
                    <input
                        type="text"
                        placeholder="FILTER NODES..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        className="w-full bg-[#050A0F] border border-[#3D5A6E]/30 pl-12 pr-4 py-3 font-['DM_Sans'] text-[#E8F4F8] text-xs focus:outline-none focus:border-[#00FFB2]/50 transition-all placeholder:font-[Orbitron] placeholder:text-[9px] placeholder:tracking-widest"
                    />
                </div>

                <div className="flex gap-4">
                    <select
                        value={type}
                        onChange={(e) => { setType(e.target.value); setPage(1); }}
                        className="bg-[#050A0F] border border-[#3D5A6E]/30 px-4 py-3 font-[Orbitron] text-[9px] font-bold text-[#E8F4F8] tracking-widest focus:outline-none focus:border-[#00FFB2]/50 transition-all"
                    >
                        <option value="all">ALL CLASSES</option>
                        <option value="Lost">LOST PINGS</option>
                        <option value="Found">FOUND SIGNALS</option>
                    </select>
                    <select
                        value={status}
                        onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                        className="bg-[#050A0F] border border-[#3D5A6E]/30 px-4 py-3 font-[Orbitron] text-[9px] font-bold text-[#E8F4F8] tracking-widest focus:outline-none focus:border-[#00FFB2]/50 transition-all"
                    >
                        <option value="all">ALL STATUS</option>
                        <option value="Open">ACTIVE</option>
                        <option value="Resolved">RESOLVED</option>
                    </select>
                </div>
            </div>

            {/* Operation Logs Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-left border-separate border-spacing-0">
                    <thead>
                        <tr className="bg-[#0A1423]/80 border-b border-[#3D5A6E]/20">
                            <th className="px-6 py-4 font-[Orbitron] text-[9px] font-black text-[#3D5A6E] tracking-[0.2em] border-b border-[#3D5A6E]/20">NODE_ID</th>
                            <th className="px-6 py-4 font-[Orbitron] text-[9px] font-black text-[#3D5A6E] tracking-[0.2em] border-b border-[#3D5A6E]/20">ITEM_SPEC</th>
                            <th className="px-6 py-4 font-[Orbitron] text-[9px] font-black text-[#3D5A6E] tracking-[0.2em] border-b border-[#3D5A6E]/20">SOURCE_ENTITY</th>
                            <th className="px-6 py-4 font-[Orbitron] text-[9px] font-black text-[#3D5A6E] tracking-[0.2em] border-b border-[#3D5A6E]/20">STATUS_FLAG</th>
                            <th className="px-6 py-4 font-[Orbitron] text-[9px] font-black text-[#3D5A6E] tracking-[0.2em] text-right border-b border-[#3D5A6E]/20">ACTION_CONTROL</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#3D5A6E]/10">
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-32 text-center relative overflow-hidden">
                                    <div className="flex flex-col items-center gap-4 relative z-10">
                                        <i className="fa-solid fa-sync fa-spin text-2xl text-[#00FFB2]"></i>
                                        <span className="font-[Orbitron] text-[10px] font-bold text-[#3D5A6E] tracking-widest uppercase">SCANNING MATRIX...</span>
                                    </div>
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#00FFB2]/5 to-transparent animate-pulse"></div>
                                </td>
                            </tr>
                        ) : items.length === 0 ? (
                            <tr><td colSpan={5} className="px-6 py-32 text-center font-[Orbitron] text-[10px] text-[#3D5A6E] tracking-widest uppercase">NO MATCHING NODES DETECTED</td></tr>
                        ) : items.map((item) => (
                            <tr key={item.rowIndex} className="hover:bg-[#00FFB2]/5 transition-colors group">
                                <td className="px-6 py-4 font-['JetBrains_Mono'] text-[10px] text-[#3D5A6E] group-hover:text-[#00FFB2]">
                                    #{item.rowIndex}
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-4">
                                        {item.image && <img src={item.image} className="w-8 h-8 rounded-[2px] object-cover border border-[#3D5A6E]/30" />}
                                        <div className="space-y-1">
                                            <div className="font-['DM_Sans'] text-xs font-bold text-[#E8F4F8]">{item.item}</div>
                                            <div className="font-[Orbitron] text-[8px] font-bold text-[#3D5A6E] tracking-widest">{item.type?.toUpperCase()}</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="font-['JetBrains_Mono'] text-[10px] text-[#7A9BB5]">{item.email}</div>
                                    <div className="font-['JetBrains_Mono'] text-[9px] text-[#3D5A6E] mt-1">{new Date(item.date).toLocaleDateString()}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className={`inline-flex px-3 py-1 rounded-[1px] border text-[8px] font-black tracking-widest uppercase ${item.status === 'Resolved'
                                            ? 'bg-[#00FFB2]/5 border-[#00FFB2]/30 text-[#00FFB2]'
                                            : 'bg-[#FF3D6B]/5 border-[#FF3D6B]/30 text-[#FF3D6B]'
                                        }`}>
                                        {item.status}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => handleStatusChange(item.rowIndex!, item.status === 'Resolved' ? 'Open' : 'Resolved')}
                                            className="w-8 h-8 flex items-center justify-center border border-[#00FFB2]/30 text-[#00FFB2] hover:bg-[#00FFB2] hover:text-[#050A0F] transition-all"
                                            title="TOGGLE PROTOCOL STATUS"
                                        >
                                            <i className="fa-solid fa-arrows-spin text-xs"></i>
                                        </button>
                                        <button
                                            onClick={() => handleDelete(item.rowIndex!)}
                                            className="w-8 h-8 flex items-center justify-center border border-[#FF3D6B]/30 text-[#FF3D6B] hover:bg-[#FF3D6B] hover:text-[#E8F4F8] transition-all"
                                            title="PURGE NODE"
                                        >
                                            <i className="fa-solid fa-trash-can text-xs"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Table Pagination */}
            <div className="p-6 border-t border-[#3D5A6E]/20 bg-[#050A0F]/30 flex justify-between items-center">
                <span className="font-['JetBrains_Mono'] text-[9px] text-[#3D5A6E] uppercase tracking-widest">
                    TRACKING {items.length} OF {total} NODES
                </span>
                <div className="flex gap-2">
                    <button
                        disabled={page === 1}
                        onClick={() => setPage(p => p - 1)}
                        className="px-4 py-2 border border-[#3D5A6E]/30 text-[#3D5A6E] font-[Orbitron] text-[9px] font-bold tracking-widest uppercase hover:border-[#00FFB2] hover:text-[#00FFB2] disabled:opacity-20 disabled:pointer-events-none transition-all"
                    >
                        PREV
                    </button>
                    <button
                        disabled={page * 10 >= total}
                        onClick={() => setPage(p => p + 1)}
                        className="px-4 py-2 border border-[#3D5A6E]/30 text-[#3D5A6E] font-[Orbitron] text-[9px] font-bold tracking-widest uppercase hover:border-[#00FFB2] hover:text-[#00FFB2] disabled:opacity-20 disabled:pointer-events-none transition-all"
                    >
                        NEXT
                    </button>
                </div>
            </div>
        </div>
    );
};
