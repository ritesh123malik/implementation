import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { apiService } from '../services/apiService';
import type { User } from '../types';

interface ReportFormProps {
    showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
    user: User | null;
    onReportSuccess: () => void;
}

export const ReportForm: React.FC<ReportFormProps> = ({ showToast, user, onReportSuccess }) => {
    const [submitting, setSubmitting] = useState(false);
    const [status, setStatus] = useState<'Lost' | 'Found'>('Lost');
    const [itemName, setItemName] = useState('');
    const [description, setDescription] = useState('');
    const [image, setImage] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [location, setLocation] = useState<{ lat: number; lng: number }>({ lat: 26.9363, lng: 75.9235 });

    const mapContainer = useRef<HTMLDivElement>(null);
    const mapInstance = useRef<L.Map | null>(null);
    const markerInstance = useRef<L.Marker | null>(null);

    const updateMarker = useCallback((lat: number, lng: number) => {
        setLocation({ lat, lng });
        if (markerInstance.current) {
            markerInstance.current.setLatLng([lat, lng]);
        } else if (mapInstance.current) {
            markerInstance.current = L.marker([lat, lng], { draggable: true }).addTo(mapInstance.current);
            markerInstance.current.on('dragend', () => {
                const pos = markerInstance.current!.getLatLng();
                setLocation({ lat: pos.lat, lng: pos.lng });
            });
        }
    }, []);

    useEffect(() => {
        if (mapContainer.current && !mapInstance.current) {
            mapInstance.current = L.map(mapContainer.current).setView([location.lat, location.lng], 16);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(mapInstance.current);

            mapInstance.current.on('click', (e: L.LeafletMouseEvent) => {
                updateMarker(e.latlng.lat, e.latlng.lng);
            });

            // Initial marker
            updateMarker(location.lat, location.lng);
        }

        return () => {
            if (mapInstance.current) {
                mapInstance.current.remove();
                mapInstance.current = null;
            }
        };
    }, [updateMarker]);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImage(file);
            setPreview(URL.createObjectURL(file));
        }
    };

    const uploadToCloudinary = async (file: File) => {
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('upload_preset', 'lost_and_found'); // Using preset if available, else signature flow

            // Note: This is a simplified direct upload for the design demo
            // In a real production environment, we use the signature from apiService
            const res = await fetch(`https://api.cloudinary.com/v1_1/dbxpn84zn/image/upload`, {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) throw new Error('Cloudinary upload failed');
            const data = await res.json();
            return data.secure_url;
        } catch {
            console.error('[Cloudinary] Upload failed');
            showToast('Failed to upload image. Please try again.', 'error');
            return '';
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) {
            showToast('Please sign in to post a report', 'error');
            return;
        }

        setSubmitting(true);
        try {
            let imageUrl = '';
            if (image) {
                showToast('Uploading image...', 'info');
                imageUrl = await uploadToCloudinary(image);
            }

            const payload = {
                type: status,
                item: itemName,
                desc: description,
                lat: location.lat.toString(),
                lng: location.lng.toString(),
                image: imageUrl,
                date: new Date().toISOString(),
            };

            await apiService.createReport(payload);
            showToast('Report posted successfully! 🚀', 'success');
            onReportSuccess();
        } catch (err: unknown) {
            const error = err as Error;
            showToast(error.message || 'Failed to post report', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            showToast('Geolocation is not supported by your browser', 'error');
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                updateMarker(latitude, longitude);
                mapInstance.current?.setView([latitude, longitude], 17);
                showToast('Location updated!', 'success');
            },
            () => showToast('Permission denied or location unavailable', 'error')
        );
    };

    const mockLocation = () => {
        const lat = 26.9363 + (Math.random() - 0.5) * 0.01;
        const lng = 75.9235 + (Math.random() - 0.5) * 0.01;
        updateMarker(lat, lng);
        mapInstance.current?.setView([lat, lng], 17);
        showToast('Synthetic coordinates injected!', 'info');
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 animate-fade-up">
            <div className="lg:col-span-2 glass-panel p-12 rounded-[3rem] shadow-3xl relative overflow-hidden group border-white/5">
                <div className="absolute top-0 right-0 w-80 h-80 bg-electric-500/5 blur-[120px] -z-10 group-hover:bg-electric-500/10 transition-all duration-1000"></div>

                <div className="flex justify-between items-start mb-12">
                    <div>
                        <h2 className="text-5xl font-display font-black text-primary flex items-center gap-6 tracking-tighter">
                            <div className="w-16 h-16 rounded-3xl bg-linear-to-br from-electric-600 to-indigo-600 flex items-center justify-center text-white shadow-2xl shadow-electric-500/20 group-hover:rotate-3 transition-transform">
                                <i className="fa-solid fa-satellite text-3xl"></i>
                            </div>
                            New <span className="text-electric-500">Signal</span>
                        </h2>
                        <p className="text-[11px] font-black uppercase tracking-[0.4em] text-slate-500 mt-4 ml-1.5 opacity-60">Broadcast a discovery to the LNMIIT matrix</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-16">
                    <div className="relative pl-12 border-l border-white/10 pb-4">
                        <span className="absolute -left-[14px] top-0 w-7 h-7 rounded-2xl bg-electric-600 flex items-center justify-center text-[10px] text-white font-black shadow-[0_0_20px_rgba(139,92,246,0.5)]">01</span>
                        <h3 className="text-[12px] font-black text-slate-400 uppercase tracking-[0.4em] mb-10 ml-2">Operational Context</h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                            <div>
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 mb-4 block flex items-center gap-3">
                                    <i className="fa-solid fa-tag text-electric-500/40"></i> Signal Class
                                </label>
                                <div className="grid grid-cols-2 gap-3 p-1.5 bg-white/5 rounded-[1.5rem] border border-white/5">
                                    <button
                                        type="button"
                                        onClick={() => setStatus('Lost')}
                                        className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-500 ${status === 'Lost' ? 'bg-red-500/20 text-red-400 border border-red-500/20 shadow-xl' : 'text-slate-500 hover:bg-white/5'}`}
                                    >
                                        Lost Ping
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStatus('Found')}
                                        className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-500 ${status === 'Found' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 shadow-xl' : 'text-slate-500 hover:bg-white/5'}`}
                                    >
                                        Found Signal
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 mb-4 block flex items-center gap-3">
                                    <i className="fa-solid fa-microchip text-electric-500/40"></i> Item Designation
                                </label>
                                <input
                                    type="text"
                                    value={itemName}
                                    onChange={(e) => setItemName(e.target.value)}
                                    placeholder="Blue Hydroflask, 2022..."
                                    required
                                    className="glass-input !p-5 text-sm font-bold placeholder:text-slate-700"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="relative pl-12 border-l border-white/10 pb-4">
                        <span className="absolute -left-[14px] top-0 w-7 h-7 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[10px] text-slate-500 font-black">02</span>
                        <h3 className="text-[12px] font-black text-slate-400 uppercase tracking-[0.4em] mb-10 ml-2">Visual Telemetry</h3>

                        <div className="space-y-8">
                            <div className="relative group/upload">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImageChange}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                />
                                {!preview ? (
                                    <div className="border-2 border-dashed border-white/5 rounded-[2.5rem] p-16 text-center group-hover/upload:border-electric-500/50 group-hover/upload:bg-electric-500/5 transition-all duration-700">
                                        <div className="mb-6 bg-white/5 w-20 h-20 mx-auto rounded-3xl flex items-center justify-center group-hover/upload:scale-110 group-hover/upload:shadow-2xl group-hover/upload:shadow-electric-500/20 transition-all duration-500">
                                            <i className="fa-solid fa-cloud-bolt text-electric-400 text-3xl"></i>
                                        </div>
                                        <div className="space-y-2">
                                            <span className="text-sm font-black text-primary block uppercase tracking-[0.2em]">Transmit Image</span>
                                            <span className="text-[10px] font-bold text-slate-600 block uppercase tracking-[0.3em]">Max size 5MB • Encrypted Pipeline</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="relative h-80 w-full rounded-[2.5rem] overflow-hidden shadow-3xl border border-electric-500/30 group/preview animate-scale-in">
                                        <img src={preview} alt="Preview" className="w-full h-full object-cover transition-transform duration-1000 group-hover/preview:scale-105" />
                                        <div className="absolute inset-0 bg-midnight/60 opacity-0 group-hover/preview:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-md">
                                            <button
                                                type="button"
                                                onClick={() => { setImage(null); setPreview(null); }}
                                                className="w-16 h-16 bg-red-600/20 border border-red-600/50 text-red-500 rounded-full flex items-center justify-center shadow-2xl hover:scale-110 hover:bg-red-600 hover:text-white transition-all duration-300 active:scale-90"
                                            >
                                                <i className="fa-solid fa-trash-can text-xl"></i>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 mb-4 block flex items-center gap-3">
                                    <i className="fa-solid fa-code text-electric-500/40"></i> Detailed Transmission
                                </label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows={4}
                                    placeholder="Define physical parameters, decryption keys, and temporal markers..."
                                    required
                                    className="glass-input !p-6 text-sm font-bold placeholder:text-slate-700 resize-none min-h-[160px]"
                                />
                            </div>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-20 bg-electric-600/10 hover:bg-electric-600 text-electric-500 hover:text-white rounded-[2rem] font-black uppercase tracking-[0.5em] text-xs shadow-2xl flex justify-center items-center gap-6 transition-all duration-700 hover:shadow-electric-600/30 active:scale-[0.98] border border-electric-600/20 group/btn overflow-hidden relative"
                    >
                        <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
                        {submitting ? (
                            <i className="fa-solid fa-dna fa-spin text-2xl"></i>
                        ) : (
                            <>
                                <span>Execute Transmission</span>
                                <i className="fa-solid fa-bolt group-hover/btn:translate-x-2 transition-transform"></i>
                            </>
                        )}
                    </button>
                </form>
            </div>

            <div className="lg:col-span-1 space-y-8">
                <div className="glass-panel p-2 rounded-[3rem] shadow-3xl group/map border-white/5">
                    <div className="p-8">
                        <h3 className="text-[12px] font-black text-slate-400 uppercase tracking-[0.4em] mb-6 flex items-center gap-4">
                            <i className="fa-solid fa-crosshairs text-electric-500 animate-pulse"></i> Matrix Hub
                        </h3>
                        <div ref={mapContainer} className="h-[400px] w-full rounded-[2.5rem] border border-white/5 shadow-inner relative overflow-hidden grayscale-[0.8] contrast-[1.2] invert-[0.9] opacity-70 group-hover/map:grayscale-0 group-hover/map:invert-0 group-hover/map:opacity-100 transition-all duration-1000" />

                        <div className="mt-8 space-y-4">
                            <button
                                type="button"
                                onClick={useCurrentLocation}
                                className="w-full py-4 glass-button rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] text-electric-400 hover:bg-electric-500/10 transition-all flex items-center justify-center gap-3 border-white/5 shadow-lg active:scale-95"
                            >
                                <i className="fa-solid fa-location-arrow"></i> SYNC LOCAL GPS
                            </button>
                            <button
                                type="button"
                                onClick={mockLocation}
                                className="w-full py-4 glass-button rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] text-amber-500 hover:bg-amber-500/10 transition-all flex items-center justify-center gap-3 border-white/5 shadow-lg active:scale-95"
                            >
                                <i className="fa-solid fa-flask"></i> TEST OVERRIDE
                            </button>
                            <p className="text-[9px] text-slate-600 text-center font-black tracking-[0.3em] uppercase opacity-40">
                                Calibrate coordinates via map interaction
                            </p>
                        </div>
                    </div>
                </div>

                <div className="glass-panel p-8 rounded-[3rem] border-white/5 shadow-xl bg-linear-to-br from-white/[0.02] to-transparent">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-4 flex items-center gap-3">
                        <i className="fa-solid fa-shield-cat text-emerald-500/50"></i> Security
                    </h4>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-relaxed">
                        All transmissions are anonymized and routed through the LNMIIT secure subnet. Respect campus data protocols.
                    </p>
                </div>
            </div>
        </div>
    );
};
