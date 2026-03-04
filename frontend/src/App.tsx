import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Feed } from './components/Feed';
import { ReportForm } from './components/ReportForm';
import { AdminPanel } from './components/AdminPanel';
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
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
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
      <div className="min-h-screen bg-primary flex flex-col items-center justify-center relative overflow-hidden">
        <div className="background-grid"></div>
        <div className="background-noise"></div>

        <div className="relative">
          <div className="w-24 h-24 border-2 border-white/5 rounded-[2rem] animate-spin [animation-duration:4s] glass-layer-2"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-10 h-10 bg-[#5B8CFF] rounded-xl animate-pulse shadow-[0_0_25px_rgba(91,140,255,0.4)]"></div>
          </div>
        </div>
        <div className="mt-12 text-micro font-black uppercase tracking-[0.5em] text-slate-500 animate-pulse opacity-60">Initializing Elite OS...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen relative">
      <div className="background-grid"></div>
      <div className="background-noise"></div>

      <Navbar setActiveTab={setActiveTab} user={user} onLogin={handleLogin} onLogout={handleLogout} />

      <main className="flex-grow pt-32 pb-32">
        <div className="max-w-7xl mx-auto px-6">
          {activeTab === 'feed' && <Feed showToast={showToast} user={user} />}
          {activeTab === 'report' && <ReportForm showToast={showToast} user={user} onReportSuccess={() => setActiveTab('feed')} />}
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

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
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
