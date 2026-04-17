/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Music, Calendar, MapPin, Users, Upload, LogIn, 
  LogOut, LayoutDashboard, ChevronRight, CheckCircle2, 
  AlertCircle, FileText, Download, User, Mail, Phone,
  StickyNote, Ticket
} from 'lucide-react';
import { auth, db, googleProvider } from './firebase';
import { signInWithPopup, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { 
  collection, addDoc, query, orderBy, onSnapshot, 
  serverTimestamp, Timestamp
} from 'firebase/firestore';

// --- Types ---

interface Registration {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  ticketCount: number;
  idProofUrl: string;
  notes?: string;
  createdAt: Timestamp;
}

// --- Components ---

const Notification = ({ message, type, onClose }: { message: string, type: 'success' | 'error', onClose: () => void }) => (
  <motion.div
    initial={{ opacity: 0, y: 50, scale: 0.9 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: 50, scale: 0.9 }}
    className={`fixed bottom-8 right-8 z-50 flex items-center gap-3 px-6 py-4 rounded-2xl shadow-xl border ${
      type === 'success' 
        ? 'bg-white border-green-100 text-green-800' 
        : 'bg-white border-red-100 text-red-800'
    }`}
  >
    {type === 'success' ? <CheckCircle2 className="w-5 h-5 text-green-500" /> : <AlertCircle className="w-5 h-5 text-red-500" />}
    <p className="font-medium">{message}</p>
    <button onClick={onClose} className="ml-2 hover:opacity-70">
      <Users className="w-4 h-4 rotate-45" />
    </button>
  </motion.div>
);

const Landing = () => {
  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col items-center justify-center p-6 text-center">
      {/* Background elements */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[var(--color-brand)] rounded-full blur-[120px] opacity-20" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#444] rounded-full blur-[120px] opacity-10" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="z-10 max-w-5xl"
      >
        <div className="flex items-center justify-center gap-2 mb-8">
          <span className="px-3 py-1 bg-black text-white text-[10px] uppercase tracking-[0.2em] font-bold rounded-full">EST. 2026</span>
          <span className="w-12 h-[1px] bg-black/20" />
          <span className="flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] font-bold opacity-60">
            <MapPin className="w-3 h-3" /> Central Park, NYC
          </span>
        </div>

        <h1 className="font-display text-[12vw] sm:text-[15vw] leading-[0.85] uppercase -ml-4 mb-8">
          NYC SUMMER<br />MUSIC FEST
        </h1>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-8 mt-12">
          <div className="text-left border-l-2 border-black pl-6 py-2">
            <p className="text-sm font-bold uppercase tracking-widest opacity-40 mb-1">When</p>
            <p className="font-serif italic text-2xl font-medium tracking-tight">February 1st, 2026</p>
            <p className="text-sm">Saturday Night • 7:00 PM</p>
          </div>
          
          <div className="text-left border-l-2 border-black pl-6 py-2">
            <p className="text-sm font-bold uppercase tracking-widest opacity-40 mb-1">Where</p>
            <p className="font-serif italic text-2xl font-medium tracking-tight">Great Lawn</p>
            <p className="text-sm">Central Park, New York City</p>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-16"
        >
          <Link 
            to="/register"
            className="group relative inline-flex items-center gap-4 bg-black text-white px-10 py-5 rounded-full text-lg font-bold transition-all hover:bg-[var(--color-brand)] hover:scale-105 active:scale-95 overflow-hidden"
          >
            <span>RESERVE FREE TICKETS</span>
            <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            <motion.div 
              className="absolute inset-0 bg-white/10"
              initial={{ x: '-100%' }}
              whileHover={{ x: '100%' }}
              transition={{ duration: 0.5 }}
            />
          </Link>
          <p className="mt-4 text-[10px] uppercase tracking-widest font-bold opacity-40">Limited early bird spots available</p>
        </motion.div>
      </motion.div>
    </div>
  );
};

const Register = ({ setNotification }: { setNotification: (n: {msg: string, type: 'success' | 'error'}) => void }) => {
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    ticketCount: 1,
    notes: ''
  });
  const navigate = useNavigate();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setNotification({ msg: 'Please upload an ID proof', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      // 1. Upload file to server
      const uploadFormData = new FormData();
      uploadFormData.append('idProof', file);
      
      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        body: uploadFormData
      });
      const uploadData = await uploadRes.json();
      
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Upload failed');

      // 2. Save registration to Firestore
      await addDoc(collection(db, 'registrations'), {
        ...formData,
        idProofUrl: uploadData.url,
        createdAt: serverTimestamp()
      });

      setNotification({ msg: 'Registration successful! See you in NYC.', type: 'success' });
      navigate('/');
    } catch (err: any) {
      console.error(err);
      setNotification({ msg: err.message || 'Registration failed', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-20 px-6 flex flex-col items-center">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl bg-white rounded-[32px] shadow-2xl overflow-hidden"
      >
        <div className="bg-black text-white p-12 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--color-brand)] rounded-full blur-[60px] opacity-30 -mr-16 -mt-16" />
          <h2 className="font-display text-4xl uppercase mb-2">Registration</h2>
          <p className="font-serif italic text-lg opacity-70 tracking-tight">Early Bird Access • Free Admission</p>
        </div>

        <form onSubmit={handleSubmit} className="p-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest font-bold opacity-40">Full Name</label>
              <input 
                required
                type="text"
                placeholder="John Doe"
                className="w-full bg-transparent border-b-2 border-black/10 focus:border-[var(--color-brand)] py-2 transition-colors outline-none text-lg"
                value={formData.fullName}
                onChange={e => setFormData({...formData, fullName: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest font-bold opacity-40">Email Address</label>
              <input 
                required
                type="email"
                placeholder="john@example.com"
                className="w-full bg-transparent border-b-2 border-black/10 focus:border-[var(--color-brand)] py-2 transition-colors outline-none text-lg"
                value={formData.email}
                onChange={e => setFormData({...formData, email: e.target.value})}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest font-bold opacity-40">Phone Number</label>
              <input 
                required
                type="tel"
                placeholder="+1 (555) 000-0000"
                className="w-full bg-transparent border-b-2 border-black/10 focus:border-[var(--color-brand)] py-2 transition-colors outline-none text-lg"
                value={formData.phone}
                onChange={e => setFormData({...formData, phone: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest font-bold opacity-40">Free Tickets (Max 10)</label>
              <input 
                required
                type="number"
                min="1"
                max="10"
                className="w-full bg-transparent border-b-2 border-black/10 focus:border-[var(--color-brand)] py-2 transition-colors outline-none text-lg"
                value={formData.ticketCount}
                onChange={e => setFormData({...formData, ticketCount: parseInt(e.target.value)})}
              />
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-[10px] uppercase tracking-widest font-bold opacity-40">ID Proof (Required)</label>
            <div className={`relative border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center transition-colors cursor-pointer ${file ? 'border-green-500 bg-green-50/50' : 'border-black/10 hover:border-[var(--color-brand)]'}`}>
              <Upload className={`w-8 h-8 mb-2 ${file ? 'text-green-500' : 'opacity-40'}`} />
              <p className="text-sm font-medium">{file ? file.name : 'Click or drop your ID proof here'}</p>
              <p className="text-[10px] uppercase tracking-widest font-bold opacity-40 mt-1">PNG, JPG or PDF</p>
              <input 
                type="file" 
                accept="image/*,application/pdf"
                className="absolute inset-0 opacity-0 cursor-pointer"
                onChange={handleFileUpload}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest font-bold opacity-40">Special Notes (Optional)</label>
            <textarea 
              placeholder="Any dietary requirements or accessibility needs?"
              rows={3}
              className="w-full bg-transparent border-b-2 border-black/10 focus:border-[var(--color-brand)] py-2 transition-colors outline-none text-lg resize-none"
              value={formData.notes}
              onChange={e => setFormData({...formData, notes: e.target.value})}
            />
          </div>

          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white py-6 rounded-full font-bold text-lg hover:bg-[var(--color-brand)] transition-colors active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? 'PROCESSING...' : 'COMPLETE REGISTRATION'}
            {!loading && <ChevronRight className="w-5 h-5" />}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

const Dashboard = ({ user }: { user: FirebaseUser }) => {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'registrations'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Registration[];
      setRegistrations(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-[#F0F0F0] p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="font-mono text-[10px] uppercase tracking-widest font-bold opacity-40">Live Dashboard</span>
            </div>
            <h1 className="font-serif italic text-5xl font-medium tracking-tight">Attendee Overview</h1>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-black/5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-black/5 flex items-center justify-center">
                <Users className="w-6 h-6 opacity-40" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest font-bold opacity-40">Total Registered</p>
                <p className="font-mono text-2xl font-bold">{registrations.length}</p>
              </div>
            </div>
            
            <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-black/5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-black/5 flex items-center justify-center">
                <Ticket className="w-6 h-6 opacity-40" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest font-bold opacity-40">Total Tickets</p>
                <p className="font-mono text-2xl font-bold">{registrations.reduce((acc, curr) => acc + curr.ticketCount, 0)}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[24px] shadow-sm border border-black/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-bottom border-black/5">
                  <th className="px-6 py-4 text-left font-mono text-[11px] uppercase tracking-widest opacity-40">Attendee</th>
                  <th className="px-6 py-4 text-left font-mono text-[11px] uppercase tracking-widest opacity-40">Contact</th>
                  <th className="px-6 py-4 text-left font-mono text-[11px] uppercase tracking-widest opacity-40 text-center">Tickets</th>
                  <th className="px-6 py-4 text-left font-mono text-[11px] uppercase tracking-widest opacity-40">ID Proof</th>
                  <th className="px-6 py-4 text-left font-mono text-[11px] uppercase tracking-widest opacity-40">Date</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="p-20 text-center opacity-40 font-serif italic text-xl">Loading records...</td></tr>
                ) : registrations.length === 0 ? (
                  <tr><td colSpan={5} className="p-20 text-center opacity-40 font-serif italic text-xl">No registrations yet.</td></tr>
                ) : (
                  registrations.map((reg) => (
                    <motion.tr 
                      key={reg.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="group border-bottom border-black/5 transition-colors hover:bg-black hover:text-white"
                    >
                      <td className="px-6 py-6 font-medium">
                        <div className="flex flex-col">
                          <span className="text-lg tracking-tight">{reg.fullName}</span>
                          {reg.notes && <span className="text-xs opacity-50 mt-1 max-w-xs">{reg.notes}</span>}
                        </div>
                      </td>
                      <td className="px-6 py-6">
                        <div className="flex flex-col gap-1 text-sm">
                          <span className="flex items-center gap-2 opacity-70 group-hover:opacity-100 transition-opacity">
                            <Mail className="w-3 h-3" /> {reg.email}
                          </span>
                          <span className="flex items-center gap-2 opacity-70 group-hover:opacity-100 transition-opacity">
                            <Phone className="w-3 h-3" /> {reg.phone}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-6 text-center">
                        <span className="font-mono text-xl font-bold">{reg.ticketCount}</span>
                      </td>
                      <td className="px-6 py-6">
                        <a 
                          href={reg.idProofUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 bg-black/5 group-hover:bg-white/20 px-4 py-2 rounded-full text-xs font-bold transition-all"
                        >
                          <FileText className="w-3 h-3" /> VIEW ID
                        </a>
                      </td>
                      <td className="px-6 py-6 font-mono text-xs opacity-40 group-hover:opacity-60 transition-opacity">
                        {reg.createdAt?.toDate().toLocaleDateString()}
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

const Auth = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      navigate('/dashboard');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-white rounded-[40px] p-12 shadow-2xl text-center"
      >
        <div className="w-20 h-20 bg-black text-white rounded-[24px] flex items-center justify-center mx-auto mb-8 shadow-xl">
          <LogIn className="w-10 h-10" />
        </div>
        <h2 className="font-display text-4xl uppercase mb-4 text-black">Organizer Login</h2>
        <p className="font-serif italic text-lg opacity-60 mb-10 leading-relaxed">Secure access to attendee data for music fest planners.</p>
        
        <button 
          onClick={handleLogin}
          disabled={loading}
          className="w-full bg-black text-white py-5 rounded-full font-bold flex items-center justify-center gap-4 hover:bg-[var(--color-brand)] transition-all active:scale-95 disabled:opacity-50"
        >
          <img src="https://www.google.com/favicon.ico" className="w-5 h-5 invert" alt="" />
          {loading ? 'SIGNING IN...' : 'CONTINUE WITH GOOGLE'}
        </button>
        
        <p className="mt-8 text-[10px] uppercase tracking-widest font-bold opacity-30">Authorized Organizers Only</p>
      </motion.div>
    </div>
  );
};

// --- Main App Logic ---

const Navigation = ({ user }: { user: FirebaseUser | null }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isDashboard = location.pathname.startsWith('/dashboard');

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  return (
    <nav className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${isDashboard ? 'bg-white border-b border-black/5' : 'bg-transparent'}`}>
      <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black text-white rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
            <Music className="w-5 h-5" />
          </div>
          <span className="font-display text-2xl uppercase tracking-tight hidden sm:block">NYC FEST</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-6">
          {user ? (
            <>
              <Link 
                to="/dashboard" 
                className={`text-[10px] uppercase tracking-[0.2em] font-black transition-colors ${location.pathname === '/dashboard' ? 'text-[var(--color-brand)]' : 'hover:text-[var(--color-brand)]'}`}
              >
                Dashboard
              </Link>
              <button 
                onClick={handleLogout}
                className="flex items-center gap-2 p-2 rounded-full hover:bg-black/5 transition-colors group"
              >
                <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-transparent group-hover:border-black transition-all">
                  <img src={user.photoURL || ''} alt="" className="w-full h-full object-cover" />
                </div>
                <LogOut className="w-4 h-4 opacity-40 group-hover:opacity-100" />
              </button>
            </>
          ) : (
            <Link 
              to="/login"
              className="px-6 py-2 border-2 border-black rounded-full text-[10px] uppercase tracking-[0.2em] font-black hover:bg-black hover:text-white transition-all active:scale-95"
            >
              Organizer Access
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
};

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [notification, setNotification] = useState<{msg: string, type: 'success' | 'error'} | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
  }, []);

  if (authLoading) return null;

  return (
    <BrowserRouter>
      <Navigation user={user} />
      
      <main className="min-h-screen">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/register" element={<Register setNotification={setNotification} />} />
          <Route path="/login" element={<Auth />} />
          <Route 
            path="/dashboard" 
            element={user ? <Dashboard user={user} /> : <Auth />} 
          />
        </Routes>
      </main>

      <AnimatePresence>
        {notification && (
          <Notification 
            message={notification.msg} 
            type={notification.type} 
            onClose={() => setNotification(null)} 
          />
        )}
      </AnimatePresence>
    </BrowserRouter>
  );
}
