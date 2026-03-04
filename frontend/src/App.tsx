import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Feed } from './components/Feed';
import { ReportForm } from './components/ReportForm';
import { AdminPanel } from './components/AdminPanel';
import { ProfilePage } from './components/ProfilePage';
import { AIChat } from './components/AIChat';
import { Toast } from './components/Toast';
import { auth, googleProvider } from './services/firebase';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { apiService } from './services/apiService';
import type { User } from './types';


import { ThemeProvider } from './context/ThemeContext';

const AppContent: React.FC = () => {
  const [activeTab, setActiveTab] = useState('feed');
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: number; message: string; type: 'success' | 'error' | 'info' }>>([]);
  const [resetKey, setResetKey] = useState(0);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToasts(prev => {
      const next = [...prev, { id, message, type }];
      // Limit to 3 active toasts
      if (next.length > 3) {
        return next.slice(-3);
      }
      return next;
    });

    // Auto dismiss after 4s (longer than CSS animation)
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const handleLogoClick = () => {
    setActiveTab('feed');
    setResetKey(prev => prev + 1);
  };


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      if (firebaseUser) {
        try {
          // 1. Register user in DB (upsert)
          await apiService.registerUser(firebaseUser.email!);

          // 2. Fetch full profile (karma, admin status)
          const profile = await apiService.getUserProfile();

          if (profile.data) {
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Unknown',
              photoURL: firebaseUser.photoURL,
              is_admin: !!profile.data?.is_admin,
              karma: profile.data?.karma,
              stats: profile.data?.stats,
            });
          } else {
            throw new Error('Profile data missing');
          }
        } catch {
          console.error('[App] Profile fetch failed');
          showToast('Failed to sync profile. Using basic view.', 'error');

          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            name: firebaseUser.displayName || 'Unknown',
            photoURL: firebaseUser.photoURL, // Add photoURL here
            is_admin: false,
          });
        }


      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Loading resilience timer
  useEffect(() => {
    let timer: any;
    if (loading) {
      timer = setTimeout(() => {
        setLoadingTimeout(true);
      }, 5000);
    } else {
      setLoadingTimeout(false);
    }
    return () => clearTimeout(timer);
  }, [loading]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Logged in successfully!', 'success');
    } catch (err: unknown) {
      const error = err as Error;
      console.error('[Login Error]', error);
      showToast(error.message || 'Login failed', 'error');
    }

  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      showToast('Logged out', 'info');
    } catch {
      showToast('Logout failed', 'error');
    }


  };



  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden" style={{ background: 'var(--bg-void)' }}>
        {/* Grid overlay */}
        <div className="cyber-grid opacity-30"></div>

        {/* Radial glow */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, rgba(0,255,178,0.04), transparent 60%)' }}></div>

        {/* Logo */}
        <div className="relative z-10 flex flex-col items-center gap-8">
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full animate-pulse" style={{ background: '#00FFB2', boxShadow: '0 0 12px #00FFB2' }}></div>
              <span className="font-[Orbitron] font-black text-2xl tracking-wider" style={{ color: '#00FFB2' }}>LNMIIT</span>
              <span style={{ color: '#3D5A6E' }}>/</span>
              <span className="font-[Orbitron] font-semibold text-xl" style={{ color: '#7A9BB5' }}>L&F</span>
            </div>
            <span className="font-[Orbitron] text-[9px] font-normal tracking-[0.35em] uppercase" style={{ color: '#3D5A6E' }}>Signal Network</span>
          </div>

          {/* Signal loading animation */}
          <div className="relative w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-[#00FFB2]/20 animate-ping" style={{ animationDuration: '2s' }}></div>
            <div className="absolute inset-2 rounded-full border border-[#00FFB2]/10 animate-ping" style={{ animationDuration: '2s', animationDelay: '0.3s' }}></div>
            <i className="fa-solid fa-dna fa-spin text-2xl" style={{ color: '#00FFB2' }}></i>
          </div>

          <div className="text-center space-y-2">
            <p className="font-[Orbitron] text-[10px] font-bold tracking-[0.4em] animate-pulse" style={{ color: '#3D5A6E' }}>
              {loadingTimeout ? 'ESTABLISHING SECURE UPLINK...' : 'SCANNING SIGNALS...'}
            </p>
            {loadingTimeout && (
              <p className="font-['JetBrains_Mono'] text-[9px]" style={{ color: '#FF3D6B' }}>
                ⚠ Server may be offline. Retrying...
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen relative">
      <div className="background-grid"></div>
      <div className="background-noise"></div>

      <Navbar
        setActiveTab={setActiveTab}
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onLogoClick={handleLogoClick}
      />

      <main className="flex-grow pt-24 sm:pt-32 pb-24 sm:pb-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {activeTab === 'feed' && <Feed showToast={showToast} user={user} resetKey={resetKey} />}
          {activeTab === 'report' && <ReportForm showToast={showToast} user={user} onReportSuccess={() => setActiveTab('feed')} />}
          {activeTab === 'profile' && <ProfilePage showToast={showToast} user={user} />}
          {activeTab === 'admin' && user?.is_admin && <AdminPanel showToast={showToast} />}
          {activeTab === 'admin' && !user?.is_admin && (
            <div className="text-center py-32 glass-layer-2 rounded-[3.5rem] border border-white/5 shadow-4xl animate-fade-slide-up max-w-2xl mx-auto group">
              <div className="w-24 h-24 bg-red-600/10 rounded-[2rem] flex items-center justify-center text-red-500 mx-auto mb-10 border border-red-500/20 group-hover:scale-110 group-hover:rotate-6 transition-all duration-700 shadow-2xl">
                <i className="fa-solid fa-lock-hashtag text-4xl"></i>
              </div>
              <h2 className="text-primary mb-6">Credential Verification <span className="text-red-600">Failed</span></h2>
              <p className="text-micro text-secondary font-black max-w-xs mx-auto uppercase tracking-[0.3em] leading-relaxed opacity-60">Security protocols active. Access restricted to authorized architects.</p>
              <button
                onClick={() => setActiveTab('feed')}
                className="mt-14 px-12 py-5 glass-layer-1 rounded-2xl text-micro font-black uppercase tracking-[0.4em] text-secondary hover:text-primary transition-all hover:scale-105 active:scale-95"
              >
                Sync with Network
              </button>
            </div>
          )}
        </div>
      </main>

      <AIChat showToast={showToast} user={user} />

      {/* Toast Container — bottom right */}
      <div className="fixed bottom-8 right-6 z-[2000] flex flex-col-reverse gap-3">
        {toasts.map((t, idx) => (
          <Toast
            key={t.id}
            message={t.message}
            type={t.type}
            onClose={() => setToasts(prev => prev.filter(toast => toast.id !== t.id))}
            style={{
              opacity: 1 - (idx * 0.1),
              transform: `translateY(${idx * -4}px) scale(${1 - idx * 0.02})`,
              zIndex: 2000 - idx
            }}
          />
        ))}
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
};

export default App;
