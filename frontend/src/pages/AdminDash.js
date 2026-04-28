import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { api } from '../services/api';

export default function AdminDash() {
  const [stats,     setStats]     = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [rounds,    setRounds]    = useState([]);
  const [flStatus,  setFlStatus]  = useState(null);
  const [msg,       setMsg]       = useState({ text: '', type: '' });
  const [loading,   setLoading]   = useState(true);
  const [aggregating, setAggregating] = useState(false);
  const [tab,       setTab]       = useState('overview');
  const nav = useNavigate();

  async function loadAll() {
    try {
      const [s, h, r, fl] = await Promise.all([
        api.getStats(), api.getHospitals(), api.getRounds(), api.flStatus()
      ]);
      setStats(s);
      setHospitals(h.hospitals || []);
      setRounds(r.rounds || []);
      setFlStatus(fl);
    } catch (e) {
      showMsg('Failed to load data: ' + e.message, 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, []);

  function showMsg(text, type = 'ok') {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: '' }), 4000);
  }

  async function doAggregate() {
    setAggregating(true);
    try {
      const res = await api.aggregate();
      showMsg(`✅ Round ${res.global_model.round} complete! Accuracy: ${(res.global_model.accuracy * 100).toFixed(1)}%`, 'ok');
      loadAll();
    } catch (e) {
      showMsg('❌ ' + e.message, 'err');
    } finally {
      setAggregating(false);
    }
  }

  async function doDeactivate(id, name) {
    if (!window.confirm(`Deactivate ${name}?`)) return;
    try {
      await api.deactivateHosp(id);
      showMsg(`✅ ${name} deactivated`, 'ok');
      loadAll();
    } catch (e) {
      showMsg('❌ ' + e.message, 'err');
    }
  }

  function logout() { localStorage.clear(); nav('/login'); }

  if (loading) return (
    <div style={{ ...S.page, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: '#00c6ff', fontSize: 18 }}>⏳ Loading dashboard...</div>
    </div>
  );

  const statCards = [
    { label: 'Total Hospitals',  value: stats?.total_hospitals   ?? 0, color: '#00c6ff', icon: '🏥' },
    { label: 'Active Hospitals', value: stats?.active_hospitals  ?? 0, color: '#00ff87', icon: '✅' },
    { label: 'FL Rounds',        value: stats?.total_rounds      ?? 0, color: '#ffd166', icon: '🔄' },
    { label: 'Diagnoses Run',    value: stats?.total_predictions ?? 0, color: '#c77dff', icon: '🔬' },
    { label: 'Global Accuracy',  value: ((stats?.global_model?.accuracy ?? 0) * 100).toFixed(1) + '%', color: '#00c6ff', icon: '📊' },
    { label: 'Global Loss',      value: (stats?.global_model?.loss ?? 1.0).toFixed(4), color: '#ff6b6b', icon: '📉' },
  ];

  return (
    <div style={S.page}>
      {/* Header */}
      <div style={S.header}>
        <div>
          <h1 style={S.h1}>🛡️ Admin Dashboard</h1>
          <p style={S.h1sub}>Federated Learning Control Center</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={S.modelBadge}>
            <span style={{ color: '#00ff87', marginRight: 10 }}>● densenet_global.pth loaded</span>
            Round <strong style={{ color: '#00c6ff' }}>{stats?.global_model?.round ?? 0}</strong>
            &nbsp;·&nbsp;
            Hash <strong style={{ color: '#ffd166', fontFamily: 'monospace', fontSize: 11 }}>
              {stats?.global_model?.weights_hash ?? 'init'}
            </strong>
          </div>
          <button style={S.btnPurple} onClick={() => nav('/predict')}>🔬 Run Diagnosis</button>
          <button style={{ ...S.btnGreen, opacity: aggregating ? 0.7 : 1 }} disabled={aggregating} onClick={doAggregate}>
            {aggregating ? '⏳ Aggregating...' : '⚡ Aggregate'}
          </button>
          <button style={S.btnGray}   onClick={logout}>Logout</button>
        </div>
      </div>

      {/* Message banner */}
      {msg.text && (
        <div style={{ ...S.banner, ...(msg.type === 'err' ? S.bannerErr : S.bannerOk) }}>
          {msg.text}
        </div>
      )}

      {/* Stat cards */}
      <div style={S.statGrid}>
        {statCards.map(c => (
          <div key={c.label} style={S.statCard}>
            <div style={{ fontSize: 28, marginBottom: 6 }}>{c.icon}</div>
            <div style={{ color: c.color, fontSize: 26, fontWeight: 800 }}>{c.value}</div>
            <div style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>{c.label}</div>
          </div>
        ))}
      </div>

      {/* Pending participants info */}
      {flStatus && flStatus.pending_hospitals.length > 0 && (
        <div style={S.pendingBanner}>
          ⏳ <strong>{flStatus.pending_hospitals.length}</strong> hospital(s) have submitted updates and are waiting for aggregation.
          Click <strong>⚡ Aggregate</strong> to run a new FL round.
        </div>
      )}

      {/* Tabs */}
      <div style={S.tabs}>
        {['overview', 'hospitals', 'rounds'].map(t => (
          <button key={t} style={{ ...S.tab, ...(tab === t ? S.tabActive : {}) }} onClick={() => setTab(t)}>
            {t === 'overview' ? '📈 Training Progress' : t === 'hospitals' ? '🏥 Hospitals' : '📋 Round History'}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {tab === 'overview' && (
        <div style={S.card}>
          <h3 style={S.cardTitle}>📈 Accuracy Over Training Rounds</h3>
          {rounds.length === 0 ? (
            <div style={S.empty}>No training rounds yet. Register hospitals, submit updates, then click ⚡ Aggregate.</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={rounds} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                <defs>
                  <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#00c6ff" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00c6ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2a45" />
                <XAxis dataKey="round" stroke="#64748b" label={{ value: 'Round', position: 'insideBottom', fill: '#64748b', dy: 14 }} />
                <YAxis stroke="#64748b" domain={[0, 1]} tickFormatter={v => (v * 100).toFixed(0) + '%'} />
                <Tooltip
                  contentStyle={{ background: '#161b2e', border: '1px solid #1e2a45', borderRadius: 8, color: '#e2e8f0' }}
                  formatter={(v, n) => [n === 'accuracy' ? (v * 100).toFixed(2) + '%' : v.toFixed(4), n]}
                />
                <Area type="monotone" dataKey="accuracy" stroke="#00c6ff" strokeWidth={2} fill="url(#accGrad)" name="accuracy" />
              </AreaChart>
            </ResponsiveContainer>
          )}

          {rounds.length > 0 && (
            <>
              <h3 style={{ ...S.cardTitle, marginTop: 32 }}>📉 Loss Over Training Rounds</h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={rounds} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2a45" />
                  <XAxis dataKey="round" stroke="#64748b" />
                  <YAxis stroke="#64748b" />
                  <Tooltip contentStyle={{ background: '#161b2e', border: '1px solid #1e2a45', borderRadius: 8, color: '#e2e8f0' }} />
                  <Line type="monotone" dataKey="loss" stroke="#ff6b6b" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </>
          )}
        </div>
      )}

      {/* Tab: Hospitals */}
      {tab === 'hospitals' && (
        <div style={S.card}>
          <h3 style={S.cardTitle}>🏥 Registered Hospitals ({hospitals.length})</h3>
          {hospitals.length === 0 ? (
            <div style={S.empty}>No hospitals registered yet. Ask hospitals to register via the Register page.</div>
          ) : (
            <table style={S.table}>
              <thead>
                <tr>
                  {['Hospital Name', 'Location', 'ID', 'Rounds', 'Status', 'Actions'].map(h => (
                    <th key={h} style={S.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hospitals.map(h => (
                  <tr key={h.id} style={S.tr}>
                    <td style={S.td}><strong>{h.name}</strong></td>
                    <td style={S.td}>{h.location}</td>
                    <td style={{ ...S.td, fontFamily: 'monospace', fontSize: 11, color: '#64748b' }}>{h.id}</td>
                    <td style={S.td}>{h.rounds_participated}</td>
                    <td style={S.td}>
                      <span style={{
                        padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700,
                        background: h.status === 'active' ? 'rgba(0,255,135,.12)' : 'rgba(255,107,107,.12)',
                        color:      h.status === 'active' ? '#00ff87' : '#ff6b6b',
                        border: `1px solid ${h.status === 'active' ? 'rgba(0,255,135,.3)' : 'rgba(255,107,107,.3)'}`,
                      }}>{h.status}</span>
                    </td>
                    <td style={S.td}>
                      {h.status === 'active' && (
                        <button style={S.btnSmallRed} onClick={() => doDeactivate(h.id, h.name)}>
                          Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab: Rounds */}
      {tab === 'rounds' && (
        <div style={S.card}>
          <h3 style={S.cardTitle}>📋 Training Round History</h3>
          {rounds.length === 0 ? (
            <div style={S.empty}>No rounds completed yet.</div>
          ) : (
            <table style={S.table}>
              <thead>
                <tr>
                  {['Round', 'Accuracy', 'Loss', 'Participants', 'Timestamp'].map(h => (
                    <th key={h} style={S.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...rounds].reverse().map(r => (
                  <tr key={r.round} style={S.tr}>
                    <td style={S.td}><strong style={{ color: '#00c6ff' }}>#{r.round}</strong></td>
                    <td style={S.td}>
                      <span style={{ color: '#00ff87', fontWeight: 700 }}>{(r.accuracy * 100).toFixed(2)}%</span>
                    </td>
                    <td style={S.td}>{r.loss.toFixed(4)}</td>
                    <td style={S.td}>{r.participants} hospital(s)</td>
                    <td style={{ ...S.td, color: '#64748b', fontSize: 12 }}>
                      {new Date(r.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

const S = {
  page:         { background:'#0a0d14', minHeight:'100vh', padding:'28px 32px', fontFamily:'system-ui,sans-serif', color:'#e2e8f0' },
  header:       { display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28, flexWrap:'wrap', gap:16 },
  h1:           { color:'#00c6ff', fontSize:24, fontWeight:800, marginBottom:2 },
  h1sub:        { color:'#64748b', fontSize:13 },
  modelBadge:   { background:'rgba(255,255,255,.05)', border:'1px solid #1e2a45', borderRadius:8, padding:'8px 14px', fontSize:12, color:'#94a3b8' },
  statGrid:     { display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:16, marginBottom:20 },
  statCard:     { background:'#111520', border:'1px solid #1e2a45', borderRadius:14, padding:'22px 20px', textAlign:'center' },
  pendingBanner:{ background:'rgba(255,209,102,.08)', border:'1px solid rgba(255,209,102,.3)', color:'#ffd166', borderRadius:10, padding:'12px 16px', marginBottom:16, fontSize:14 },
  tabs:         { display:'flex', gap:8, marginBottom:20, borderBottom:'1px solid #1e2a45', paddingBottom:0 },
  tab:          { padding:'10px 18px', background:'none', border:'none', color:'#64748b', cursor:'pointer', fontSize:14, fontWeight:600, borderBottom:'2px solid transparent', marginBottom:-1 },
  tabActive:    { color:'#00c6ff', borderBottom:'2px solid #00c6ff' },
  card:         { background:'#111520', border:'1px solid #1e2a45', borderRadius:14, padding:'24px 28px', marginBottom:20 },
  cardTitle:    { fontSize:16, fontWeight:700, marginBottom:20, color:'#e2e8f0' },
  empty:        { color:'#64748b', textAlign:'center', padding:'40px 20px', fontSize:14 },
  table:        { width:'100%', borderCollapse:'collapse' },
  th:           { textAlign:'left', color:'#64748b', fontSize:12, fontWeight:700, letterSpacing:'0.06em', textTransform:'uppercase', padding:'10px 14px', borderBottom:'1px solid #1e2a45' },
  tr:           { borderBottom:'1px solid #0f1623' },
  td:           { padding:'12px 14px', fontSize:14 },
  banner:       { borderRadius:10, padding:'12px 16px', marginBottom:16, fontSize:14, fontWeight:500 },
  bannerOk:     { background:'rgba(0,255,135,.08)', border:'1px solid rgba(0,255,135,.3)', color:'#00ff87' },
  bannerErr:    { background:'rgba(255,107,107,.08)', border:'1px solid rgba(255,107,107,.3)', color:'#ff6b6b' },
  btnGreen:     { padding:'10px 18px', background:'#00ff87', color:'#000', border:'none', borderRadius:9, cursor:'pointer', fontWeight:700, fontSize:13 },
  btnPurple:    { padding:'10px 18px', background:'rgba(199,125,255,.15)', color:'#c77dff', border:'1px solid rgba(199,125,255,.3)', borderRadius:9, cursor:'pointer', fontWeight:600, fontSize:13 },
  btnGray:      { padding:'10px 16px', background:'rgba(255,255,255,.06)', color:'#94a3b8', border:'1px solid #1e2a45', borderRadius:9, cursor:'pointer', fontWeight:600, fontSize:13 },
  btnSmallRed:  { padding:'5px 12px', background:'rgba(255,107,107,.12)', color:'#ff6b6b', border:'1px solid rgba(255,107,107,.3)', borderRadius:6, cursor:'pointer', fontSize:12, fontWeight:600 },
};
