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
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [happenedAt, setHappenedAt] = useState(new Date().toISOString().slice(0, 16));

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
            mapInstance.current = L.map(mapContainer.current, { zoomControl: false }).setView([location.lat, location.lng], 16);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap'
            }).addTo(mapInstance.current);

            mapInstance.current.on('click', (e: L.LeafletMouseEvent) => {
                updateMarker(e.latlng.lat, e.latlng.lng);
            });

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
            if (file.size > 10 * 1024 * 1024) {
                showToast('FILE EXCEEDS 10MB LIMIT', 'error');
                return;
            }
            setImage(file);
            setPreview(URL.createObjectURL(file));
        }
    };

    const uploadToCloudinary = async (file: File) => {
        try {
            const signData = await apiService.getUploadSignature();
            const formData = new FormData();
            formData.append('file', file);
            formData.append('api_key', signData.apiKey);
            formData.append('timestamp', signData.timestamp.toString());
            formData.append('signature', signData.signature);
            formData.append('folder', signData.folder);
            formData.append('public_id', signData.publicId);
            formData.append('allowed_formats', signData.allowedFormats);
            formData.append('max_bytes', signData.maxBytes.toString());
            formData.append('transformation', signData.transformation);

            const res = await fetch(`https://api.cloudinary.com/v1_1/${signData.cloudName}/image/upload`, {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) throw new Error('CDN UPLOAD FAILED');
            const data = await res.json();
            return data.secure_url;
        } catch (err) {
            showToast('IMAGE UPLOAD PROTOCOL FAILED', 'error');
            return '';
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        setSubmitting(true);
        try {
            let imageUrl = '';
            if (image) imageUrl = await uploadToCloudinary(image);

            const payload = {
                type: status,
                item: itemName,
                desc: description,
                lat: location.lat.toString(),
                lng: location.lng.toString(),
                image: imageUrl,
                happened_at: new Date(happenedAt).toISOString(),
                is_anonymous: isAnonymous,
            };

            await apiService.createReport(payload);
            showToast('SIGNAL BROADCASTED SUCCESSFULLY', 'success');
            onReportSuccess();
        } catch (err: any) {
            showToast(err.message || 'TRANSMISSION FAILED', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) return;
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                updateMarker(latitude, longitude);
                mapInstance.current?.setView([latitude, longitude], 17);
                showToast('GPS SYNC COMPLETE', 'success');
            },
            () => showToast('GPS SIGNAL LOST', 'error')
        );
    };

    return (
        <div className="max-w-6xl mx-auto px-4 py-12">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-12">
                {/* Main Form Section */}
                <div className="lg:col-span-3 space-y-10">
                    <header className="space-y-2">
                        <h2 className="font-[Orbitron] text-3xl font-black text-[#E8F4F8] tracking-widest uppercase">
                            BROADCAST SIGNAL
                        </h2>
                        <p className="font-['JetBrains_Mono'] text-[10px] text-[#3D5A6E] tracking-[0.2em] uppercase">
                            DECENTRALIZED RECOVERY PROTOCOL // VERSION 4.0
                        </p>
                    </header>

                    <form onSubmit={handleSubmit} className="space-y-12">
                        {/* Step 1: Identity & Class */}
                        <div className="space-y-6">
                            <div className="flex items-center gap-4">
                                <span className="font-['JetBrains_Mono'] text-[12px] text-[#00FFB2] border border-[#00FFB2]/30 px-2 py-1">01</span>
                                <h3 className="font-[Orbitron] text-[12px] font-bold text-[#7A9BB5] tracking-widest">SIGNAL PARAMETERS</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* Type Selection Cards */}
                                <div className="flex gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setStatus('Lost')}
                                        className={`flex-1 p-6 rounded-[2px] border transition-all duration-300 ${status === 'Lost'
                                            ? 'bg-[#FF3D6B]/10 border-[#FF3D6B] shadow-[0_0_20px_rgba(255,61,107,0.2)]'
                                            : 'bg-[#0A1423]/50 border-[#3D5A6E]/30 grayscale opacity-60'
                                            }`}
                                    >
                                        <i className="fa-solid fa-radar text-2xl mb-4 block text-[#FF3D6B]"></i>
                                        <span className="font-[Orbitron] text-[10px] font-bold tracking-[0.2em] text-[#E8F4F8]">LOST SIGNAL</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStatus('Found')}
                                        className={`flex-1 p-6 rounded-[2px] border transition-all duration-300 ${status === 'Found'
                                            ? 'bg-[#00FFB2]/10 border-[#00FFB2] shadow-[0_0_20px_rgba(0,255,178,0.2)]'
                                            : 'bg-[#0A1423]/50 border-[#3D5A6E]/30 grayscale opacity-60'
                                            }`}
                                    >
                                        <i className="fa-solid fa-hand-holding-box text-2xl mb-4 block text-[#00FFB2]"></i>
                                        <span className="font-[Orbitron] text-[10px] font-bold tracking-[0.2em] text-[#E8F4F8]">FOUND SIGNAL</span>
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    <div className="relative group">
                                        <input
                                            type="text"
                                            required
                                            placeholder="ITEM DESIGNATION"
                                            value={itemName}
                                            onChange={(e) => setItemName(e.target.value)}
                                            className="w-full bg-[#0A1423]/80 border border-[#3D5A6E]/30 rounded-[2px] p-4 font-['DM_Sans'] text-[#E8F4F8] text-sm focus:outline-none focus:border-[#00FFB2]/50 transition-all placeholder:font-[Orbitron] placeholder:text-[10px] placeholder:tracking-widest placeholder:text-[#3D5A6E]"
                                        />
                                    </div>
                                    <div className="relative group">
                                        <input
                                            type="datetime-local"
                                            required
                                            value={happenedAt}
                                            onChange={(e) => setHappenedAt(e.target.value)}
                                            className="w-full bg-[#0A1423]/80 border border-[#3D5A6E]/30 rounded-[2px] p-4 font-['JetBrains_Mono'] text-[#E8F4F8] text-sm focus:outline-none focus:border-[#00FFB2]/50 transition-all"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Step 2: Telemetry & Uplink */}
                        <div className="space-y-6">
                            <div className="flex items-center gap-4">
                                <span className="font-['JetBrains_Mono'] text-[12px] text-[#00FFB2] border border-[#00FFB2]/30 px-2 py-1">02</span>
                                <h3 className="font-[Orbitron] text-[12px] font-bold text-[#7A9BB5] tracking-widest">DATA UPLINK</h3>
                            </div>

                            <div className="space-y-8">
                                {/* Upload Zone */}
                                <div className="relative group/upload h-64 bg-[#0A1423]/50 border border-dashed border-[#3D5A6E]/30 rounded-[2px] overflow-hidden transition-all hover:border-[#00FFB2]/50">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageChange}
                                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                    />
                                    {!preview ? (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4">
                                            <i className="fa-solid fa-cloud-arrow-up text-4xl text-[#3D5A6E] transition-all group-hover/upload:text-[#00FFB2] group-hover/upload:scale-110"></i>
                                            <span className="font-[Orbitron] text-[10px] font-bold tracking-[0.2em] text-[#3D5A6E]">TRANSMIT VISUAL DATA</span>
                                        </div>
                                    ) : (
                                        <div className="absolute inset-0 group/preview">
                                            <img src={preview} alt="Uplink Preview" className="w-full h-full object-cover opacity-60" />
                                            <div className="absolute inset-0 bg-[#050A0F]/60 flex items-center justify-center opacity-0 group-hover/preview:opacity-100 transition-opacity">
                                                <button
                                                    type="button"
                                                    onClick={() => { setImage(null); setPreview(null); }}
                                                    className="font-[Orbitron] text-[10px] font-bold text-[#FF3D6B]"
                                                >
                                                    WIPE BUFFER
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                    {/* Grid overlay for upload zone */}
                                    <div className="cyber-grid opacity-10"></div>
                                </div>

                                <textarea
                                    required
                                    rows={4}
                                    placeholder="SIGNAL DESCRIPTION & PROTOCOL DETAILS..."
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="w-full bg-[#0A1423]/80 border border-[#3D5A6E]/30 rounded-[2px] p-6 font-['DM_Sans'] text-[#E8F4F8] text-sm focus:outline-none focus:border-[#00FFB2]/50 transition-all placeholder:font-[Orbitron] placeholder:text-[10px] placeholder:tracking-widest placeholder:text-[#3D5A6E] resize-none"
                                />

                                <label className="flex items-center gap-3 cursor-pointer group w-fit">
                                    <div className={`w-5 h-5 border transition-all flex items-center justify-center ${isAnonymous ? 'bg-[#00FFB2] border-[#00FFB2]' : 'border-[#3D5A6E] group-hover:border-[#00FFB2]'}`}>
                                        {isAnonymous && <i className="fa-solid fa-check text-[#050A0F] text-[10px]"></i>}
                                    </div>
                                    <input type="checkbox" className="hidden" checked={isAnonymous} onChange={() => setIsAnonymous(!isAnonymous)} />
                                    <span className="font-[Orbitron] text-[10px] font-bold tracking-[0.1em] text-[#7A9BB5]">ENCRYPT IDENTITY (ANONYMOUS)</span>
                                </label>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="cyber-button-primary w-full h-20 !text-[12px] !tracking-[0.5em] hover:shadow-[0_0_40px_rgba(0,255,178,0.5)] active:scale-[0.98]"
                        >
                            <span className="relative z-10 flex items-center justify-center gap-4">
                                {submitting ? <i className="fa-solid fa-dna fa-spin text-xl"></i> : 'EXECUTE TRANSMISSION'}
                            </span>
                        </button>
                    </form>
                </div>

                {/* Sidebar: Calibration Map */}
                <div className="lg:col-span-2 space-y-8">
                    <div className="sticky top-24 space-y-6">
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="font-[Orbitron] text-[12px] font-bold text-[#7A9BB5] tracking-widest uppercase">
                                    GEO-CALIBRATION
                                </h3>
                                <span className="font-['JetBrains_Mono'] text-[9px] text-[#00FFB2] animate-pulse">
                                    SIGNAL LOCK: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                                </span>
                            </div>

                            <div
                                ref={mapContainer}
                                className="h-[450px] w-full bg-[#0A1423] border border-[#3D5A6E]/30 rounded-[2px] overflow-hidden grayscale contrast-[1.2] invert-[0.9] opacity-60 hover:opacity-100 hover:grayscale-0 hover:invert-0 transition-all duration-700"
                            />

                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    type="button"
                                    onClick={useCurrentLocation}
                                    className="p-4 bg-[#0A1423] border border-[#00FFB2]/30 text-[#00FFB2] font-[Orbitron] text-[9px] font-bold tracking-widest hover:bg-[#00FFB2]/10 transition-all flex flex-col items-center gap-2"
                                >
                                    <i className="fa-solid fa-location-crosshairs text-lg"></i>
                                    SYNC GPS
                                </button>
                                <div className="p-4 bg-[#0A1423]/50 border border-[#3D5A6E]/30 text-[#3D5A6E] font-[Orbitron] text-[9px] font-bold tracking-widest flex flex-col items-center gap-2">
                                    <i className="fa-solid fa-circle-info text-lg"></i>
                                    MAP CALIBRATED
                                </div>
                            </div>
                        </div>

                        <div className="bg-[#FF3D6B]/5 border border-[#FF3D6B]/20 p-6 rounded-[2px] space-y-3">
                            <h4 className="font-[Orbitron] text-[10px] font-bold text-[#FF3D6B] tracking-[0.2em] flex items-center gap-2">
                                <i className="fa-solid fa-shield-halved"></i> DATA INTEGRITY
                            </h4>
                            <p className="font-['DM_Sans'] text-[11px] text-[#7A9BB5] leading-relaxed">
                                All signals are logged in the campus audit database. False transmissions will trigger a protocol violation.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
