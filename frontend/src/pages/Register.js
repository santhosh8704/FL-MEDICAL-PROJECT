import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';

export default function Register() {
  const [form, setForm] = useState({
    username: '', password: '', hospital_name: '', hospital_location: ''
  });
  const [error,   setError]   = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function handleRegister() {
    if (!form.username || !form.password || !form.hospital_name || !form.hospital_location) {
      setError('All fields are required'); return;
    }
    setLoading(true); setError(''); setSuccess('');
    try {
      await api.register(form);
      setSuccess('✅ Hospital registered successfully! Redirecting to login...');
      setTimeout(() => nav('/login'), 2000);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const fields = [
    { key: 'username',          label: 'Username',          type: 'text',     placeholder: 'Choose a username' },
    { key: 'password',          label: 'Password',          type: 'password', placeholder: 'Choose a password' },
    { key: 'hospital_name',     label: 'Hospital Name',     type: 'text',     placeholder: 'e.g. City General Hospital' },
    { key: 'hospital_location', label: 'Hospital Location', type: 'text',     placeholder: 'e.g. Mumbai, India' },
  ];

  return (
    <div style={S.page}>
      <div style={S.card}>
        <div style={S.logoWrap}>
          <div style={S.logo}>🏥</div>
          <h1 style={S.title}>Register Hospital</h1>
          <p style={S.sub}>Join the federated learning network</p>
        </div>

        {error   && <div style={S.err}>{error}</div>}
        {success && <div style={S.ok}>{success}</div>}

        {fields.map(f => (
          <div key={f.key}>
            <label style={S.label}>{f.label}</label>
            <input
              style={S.input}
              type={f.type}
              placeholder={f.placeholder}
              value={form[f.key]}
              onChange={set(f.key)}
            />
          </div>
        ))}

        <button
          style={{ ...S.btn, opacity: loading ? 0.7 : 1 }}
          onClick={handleRegister}
          disabled={loading}
        >
          {loading ? '⏳ Registering...' : '✓  Register Hospital'}
        </button>

        <div style={S.divider}></div>
        <Link to="/login" style={S.backLink}>← Back to Login</Link>
      </div>
    </div>
  );
}

const S = {
  page:     { minHeight:'100vh', background:'#0a0d14', display:'flex', alignItems:'center', justifyContent:'center', padding:20 },
  card:     { background:'#111520', border:'1px solid #1e2a45', borderRadius:20, padding:'44px 40px', width:'100%', maxWidth:440, boxShadow:'0 24px 80px rgba(0,0,0,.6)' },
  logoWrap: { textAlign:'center', marginBottom:32 },
  logo:     { fontSize:48, marginBottom:8 },
  title:    { color:'#00ff87', fontSize:26, fontWeight:800 },
  sub:      { color:'#64748b', fontSize:13, marginTop:4 },
  label:    { display:'block', color:'#94a3b8', fontSize:12, fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase', marginBottom:6, marginTop:16 },
  input:    { width:'100%', padding:'13px 16px', background:'#0a0d14', border:'1px solid #1e2a45', borderRadius:10, color:'#e2e8f0', fontSize:15, outline:'none', boxSizing:'border-box' },
  btn:      { width:'100%', marginTop:24, padding:'14px', background:'linear-gradient(135deg,#00ff87,#00c6ff)', color:'#000', border:'none', borderRadius:10, fontSize:15, fontWeight:700, cursor:'pointer' },
  err:      { background:'rgba(255,107,107,.12)', border:'1px solid rgba(255,107,107,.4)', color:'#ff6b6b', borderRadius:10, padding:'12px 16px', fontSize:14, marginBottom:16 },
  ok:       { background:'rgba(0,255,135,.1)', border:'1px solid rgba(0,255,135,.4)', color:'#00ff87', borderRadius:10, padding:'12px 16px', fontSize:14, marginBottom:16 },
  divider:  { margin:'20px 0', borderTop:'1px solid #1e2a45' },
  backLink: { display:'block', textAlign:'center', color:'#64748b', fontSize:14, textDecoration:'none', padding:'12px', fontWeight:600 },
};
