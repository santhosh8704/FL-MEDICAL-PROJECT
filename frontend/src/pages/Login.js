import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';

export default function Login() {
  const [form,    setForm]    = useState({ username: '', password: '' });
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const nav = useNavigate();

  useEffect(() => { setMounted(true); }, []);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function handleLogin() {
    if (!form.username || !form.password) { setError('Fill in both fields'); return; }
    setLoading(true); setError('');
    try {
      const data = await api.login(form.username, form.password);
      localStorage.setItem('fl_token', data.access_token);
      localStorage.setItem('fl_role',  data.role);
      localStorage.setItem('fl_user',  data.username);
      nav(data.role === 'admin' ? '/admin' : '/hospital');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleKey(e) { if (e.key === 'Enter') handleLogin(); }

  return (
    <div style={S.page}>
      {/* Background ambient glow */}
      <div style={S.glow1} />
      <div style={S.glow2} />

      <div style={{ ...S.card, opacity: mounted ? 1 : 0, transform: `translateY(${mounted ? 0 : '20px'})` }}>
        {/* Logo */}
        <div style={S.logoWrap}>
          <div style={S.logoBox}>
            <span style={S.logoIcon}>⚕️</span>
          </div>
          <h1 style={S.title}>FL Medical</h1>
          <p style={S.sub}>Federated Learning Diagnosis System</p>
        </div>

        {error && <div style={S.err}>{error}</div>}

        <div style={S.inputGroup}>
          <label style={S.label}>Username</label>
          <input
            style={S.input}
            placeholder="Enter your username"
            value={form.username}
            onChange={set('username')}
            onKeyDown={handleKey}
            autoFocus
          />
        </div>

        <div style={S.inputGroup}>
          <label style={S.label}>Password</label>
          <input
            style={S.input}
            type="password"
            placeholder="Enter your password"
            value={form.password}
            onChange={set('password')}
            onKeyDown={handleKey}
          />
        </div>

        <button 
          style={{ ...S.btn, opacity: loading ? 0.7 : 1, transform: loading ? 'scale(0.98)' : 'scale(1)' }} 
          onClick={handleLogin} 
          disabled={loading}
          onMouseOver={(e) => { if (!loading) e.currentTarget.style.boxShadow = '0 8px 25px rgba(0,198,255,0.4)'; }}
          onMouseOut={(e) => { if (!loading) e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,198,255,0.2)'; }}
        >
          {loading ? 'Authenticating...' : 'Secure Login'}
        </button>

        <div style={S.divider}><span>or</span></div>

        <Link to="/register" style={S.registerLink}>
          Register a new hospital <span style={{ marginLeft: 5 }}>→</span>
        </Link>
      </div>
    </div>
  );
}

const S = {
  page: { 
    minHeight: '100vh', 
    background: '#05070a', 
    display: 'flex', 
    alignItems: 'center', 
    justifyContent: 'center', 
    padding: 20,
    fontFamily: 'system-ui, -apple-system, sans-serif',
    position: 'relative',
    overflow: 'hidden'
  },
  glow1: {
    position: 'absolute', top: '-10%', left: '-10%', width: '50vw', height: '50vw',
    background: 'radial-gradient(circle, rgba(0,198,255,0.15) 0%, rgba(0,0,0,0) 70%)',
    zIndex: 0
  },
  glow2: {
    position: 'absolute', bottom: '-20%', right: '-10%', width: '60vw', height: '60vw',
    background: 'radial-gradient(circle, rgba(199,125,255,0.1) 0%, rgba(0,0,0,0) 70%)',
    zIndex: 0
  },
  card: { 
    background: 'rgba(17, 21, 32, 0.7)', 
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    border: '1px solid rgba(255, 255, 255, 0.08)', 
    borderRadius: 24, 
    padding: '48px 40px', 
    width: '100%', 
    maxWidth: 440, 
    boxShadow: '0 30px 60px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
    position: 'relative',
    zIndex: 1,
    transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)'
  },
  logoWrap: { textAlign: 'center', marginBottom: 40 },
  logoBox: {
    width: 64, height: 64, margin: '0 auto 20px',
    background: 'linear-gradient(135deg, rgba(0,198,255,0.2), rgba(0,114,255,0.2))',
    border: '1px solid rgba(0,198,255,0.3)',
    borderRadius: 16,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 0 20px rgba(0,198,255,0.2)'
  },
  logoIcon: { fontSize: 32 },
  title: { color: '#ffffff', fontSize: 28, fontWeight: 800, letterSpacing: '-0.5px', margin: 0 },
  sub: { color: '#94a3b8', fontSize: 14, marginTop: 8, fontWeight: 500 },
  inputGroup: { marginBottom: 20 },
  label: { display: 'block', color: '#cbd5e1', fontSize: 13, fontWeight: 600, marginBottom: 8 },
  input: { 
    width: '100%', padding: '14px 16px', 
    background: 'rgba(0, 0, 0, 0.2)', 
    border: '1px solid rgba(255, 255, 255, 0.1)', 
    borderRadius: 12, 
    color: '#f8fafc', 
    fontSize: 15, 
    outline: 'none', 
    boxSizing: 'border-box', 
    transition: 'all 0.2s',
  },
  btn: { 
    width: '100%', marginTop: 12, padding: '16px', 
    background: 'linear-gradient(135deg, #00c6ff, #0072ff)', 
    color: '#fff', border: 'none', borderRadius: 12, 
    fontSize: 16, fontWeight: 700, cursor: 'pointer', 
    letterSpacing: '0.02em',
    boxShadow: '0 4px 15px rgba(0,198,255,0.2)',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
  },
  err: { 
    background: 'rgba(255, 107, 107, 0.1)', 
    border: '1px solid rgba(255, 107, 107, 0.3)', 
    color: '#ff6b6b', borderRadius: 12, padding: '14px 16px', 
    fontSize: 14, marginBottom: 24, fontWeight: 500, textAlign: 'center'
  },
  divider: { 
    textAlign: 'center', margin: '28px 0', color: '#64748b', fontSize: 13, 
    position: 'relative', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 16 
  },
  registerLink: { 
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#e2e8f0', fontSize: 14, textDecoration: 'none', 
    padding: '14px', border: '1px solid rgba(255,255,255,0.1)', 
    borderRadius: 12, background: 'rgba(255,255,255,0.03)', 
    fontWeight: 600, transition: 'all 0.2s'
  }
};
