import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

export default function HospitalDash() {
  const [model,          setModel]          = useState(null);
  const [status,         setStatus]         = useState(null);
  const [history,        setHistory]        = useState([]);
  const [msg,            setMsg]            = useState({ text: '', type: '' });
  const [submitting,     setSubmitting]     = useState(false);
  const [flStep,         setFlStep]         = useState('');
  const [localModelInfo, setLocalModelInfo] = useState(null); // info about trained local model
  const user = localStorage.getItem('fl_user') || 'Hospital';
  const nav  = useNavigate();

  async function loadData() {
    try {
      const [m, s, h, lm] = await Promise.all([
        api.getModel(), api.flStatus(), api.predictionHistory(), api.localModelStatus()
      ]);
      setModel(m);
      setStatus(s);
      setHistory(h.logs || []);
      setLocalModelInfo(lm);
    } catch (e) {
      showMsg('Failed to load: ' + e.message, 'err');
    }
  }

  useEffect(() => { loadData(); }, []);

  function showMsg(text, type = 'ok') {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: '' }), 6000);
  }

  async function submitUpdate() {
    // Check local model exists first
    if (!localModelInfo?.local_model_ready) {
      showMsg('❌ No local trained model found. Run train.py first to train locally.', 'err');
      return;
    }

    setSubmitting(true);
    setFlStep('Loading locally trained model (pneumonia_model.pth)...');
    try {
      setFlStep('Computing real weight deltas (Δw = local_weights − global_weights)...');
      await new Promise(r => setTimeout(r, 600)); // brief pause for UX

      setFlStep('Applying Differential Privacy (clip + Gaussian noise)...');
      await new Promise(r => setTimeout(r, 400));

      setFlStep('Submitting real gradients to FL server...');
      const res = await api.submitLocalModel();

      setFlStep('');
      showMsg(
        `✅ Real gradients submitted! ${res.participants_so_far} hospital(s) this round. ` +
        `Δ-norm: ${res.delta_norm} · ${(res.num_params || 0).toLocaleString()} parameters updated.`,
        'ok'
      );
      loadData();
    } catch (e) {
      setFlStep('');
      showMsg('❌ ' + (e.message || 'Submission failed'), 'err');
    } finally {
      setSubmitting(false);
    }
  }


  function logout() { localStorage.clear(); nav('/login'); }

  const gm = model?.global_model;
  const pb = model?.privacy_budget;

  return (
    <div style={S.page}>
      {/* Header */}
      <div style={S.header}>
        <div>
          <h1 style={S.h1}>🏥 {user}'s Hospital Portal</h1>
          <p style={S.sub}>Federated Learning Participant</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button style={S.btnBlue}   onClick={() => nav('/predict')}>🔬 Run Diagnosis</button>
          <button style={S.btnGray}   onClick={logout}>Logout</button>
        </div>
      </div>

      {msg.text && (
        <div style={{ ...S.banner, ...(msg.type === 'err' ? S.bannerErr : S.bannerOk) }}>
          {msg.text}
        </div>
      )}

      <div style={S.grid}>
        {/* Global Model Card */}
        <div style={S.card}>
          <h3 style={S.ct}>🌐 Global Model Status</h3>
          {gm ? (
            <div>
              {[
                ['Training Round',  gm.round,                                    '#00c6ff'],
                ['Accuracy',        (gm.accuracy * 100).toFixed(2) + '%',        '#00ff87'],
                ['Loss',            gm.loss.toFixed(4),                          '#ffd166'],
                ['Model Hash',      gm.weights_hash,                             '#c77dff'],
                ['Last Updated',    new Date(gm.updated_at).toLocaleString(),    '#94a3b8'],
              ].map(([k, v, col]) => (
                <div key={k} style={S.row}>
                  <span style={{ color: '#64748b', fontSize: 13 }}>{k}</span>
                  <strong style={{ color: col, fontSize: 13, fontFamily: k === 'Model Hash' ? 'monospace' : 'inherit' }}>{v}</strong>
                </div>
              ))}
            </div>
          ) : <div style={S.loading}>Loading model...</div>}
        </div>

        {/* Privacy Budget Card */}
        <div style={S.card}>
          <h3 style={S.ct}>🔒 Differential Privacy Budget</h3>
          {pb ? (
            <div>
              <div style={S.epsilonBig}>
                ε = <span style={{ color: pb.epsilon < 1 ? '#00ff87' : pb.epsilon < 5 ? '#ffd166' : '#ff6b6b' }}>
                  {pb.epsilon}
                </span>
              </div>
              <div style={{ ...S.privacyPill, background: pb.epsilon < 1 ? 'rgba(0,255,135,.12)' : 'rgba(255,209,102,.12)', color: pb.epsilon < 1 ? '#00ff87' : '#ffd166', border: `1px solid ${pb.epsilon < 1 ? 'rgba(0,255,135,.3)' : 'rgba(255,209,102,.3)'}` }}>
                {pb.interpretation}
              </div>
              <p style={{ color: '#64748b', fontSize: 12, marginTop: 12, lineHeight: 1.6 }}>
                Lower ε = stronger privacy guarantee.<br />
                δ = {pb.delta} · Noise multiplier: {pb.noise_multiplier}
              </p>
            </div>
          ) : <div style={S.loading}>Loading...</div>}
        </div>

        {/* Submit Update Card */}
        <div style={{ ...S.card, gridColumn: 'span 2' }}>
          <h3 style={S.ct}>📤 Submit Local Gradient Update</h3>
          <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>

              {/* Local Model Status Banner */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
                borderRadius: 10, marginBottom: 18,
                background: localModelInfo?.local_model_ready ? 'rgba(0,255,135,.07)' : 'rgba(255,209,102,.07)',
                border: `1px solid ${localModelInfo?.local_model_ready ? 'rgba(0,255,135,.25)' : 'rgba(255,209,102,.25)'}`,
              }}>
                <span style={{ fontSize: 20 }}>{localModelInfo?.local_model_ready ? '✅' : '⚠️'}</span>
                <div>
                  {localModelInfo?.local_model_ready ? (
                    <>
                      <div style={{ color: '#00ff87', fontWeight: 700, fontSize: 13 }}>
                        Local trained model detected: {localModelInfo.model_info?.file}
                      </div>
                      <div style={{ color: '#64748b', fontSize: 12, marginTop: 2 }}>
                        Size: {localModelInfo.model_info?.size_mb} MB &nbsp;·&nbsp;
                        Trained: {new Date(localModelInfo.model_info?.last_modified).toLocaleString()}
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ color: '#ffd166', fontWeight: 700, fontSize: 13 }}>
                        No local trained model found
                      </div>
                      <div style={{ color: '#64748b', fontSize: 12, marginTop: 2 }}>
                        Run <code style={{ background: '#0a0d14', padding: '1px 6px', borderRadius: 4 }}>python train.py</code> in the backend folder first
                      </div>
                    </>
                  )}
                </div>
              </div>

              <p style={{ color: '#94a3b8', fontSize: 14, lineHeight: 1.7, marginBottom: 20 }}>
                Train the model locally on your hospital's patient data using <strong style={{ color: '#c77dff' }}>train.py</strong>,
                then submit the <strong style={{ color: '#00c6ff' }}>real weight deltas</strong> (Δw = local − global)
                with <strong style={{ color: '#c77dff' }}>Differential Privacy</strong> protection to the FL server.
              </p>

              <div style={S.flowSteps}>
                {[
                  ['1', 'Run train.py locally on your patient data',         localModelInfo?.local_model_ready],
                  ['2', 'Compute Δw = local_weights − global_weights',       false],
                  ['3', 'Clip gradients + add Gaussian noise (DP-SGD)',      false],
                  ['4', 'Submit real gradients to FL server',                false],
                ].map(([num, step, done]) => (
                  <div key={num} style={S.flowStep}>
                    <div style={{ ...S.stepNum, background: done ? 'rgba(0,255,135,.15)' : 'rgba(0,198,255,.15)', color: done ? '#00ff87' : '#00c6ff' }}>
                      {done ? '✓' : num}
                    </div>
                    <span style={{ color: done ? '#00ff87' : '#94a3b8', fontSize: 13 }}>{step}</span>
                  </div>
                ))}
              </div>

              <button
                style={{ ...S.btnSubmit, opacity: (submitting || !localModelInfo?.local_model_ready) ? 0.5 : 1,
                         cursor: (submitting || !localModelInfo?.local_model_ready) ? 'not-allowed' : 'pointer' }}
                onClick={submitUpdate}
                disabled={submitting || !localModelInfo?.local_model_ready}
              >
                {submitting ? '⏳ Submitting Real Gradients...' : '⚡ Submit Real Gradient Update'}
              </button>
              {submitting && flStep && (
                <p style={{ color: '#00c6ff', fontSize: 13, marginTop: 8 }}>⏳ {flStep}</p>
              )}
              {status && (
                <p style={{ color: '#64748b', fontSize: 12, marginTop: 12 }}>
                  {status.pending_hospitals.length} hospital(s) have submitted this round ·
                  Total hospitals: {status.total_hospitals}
                </p>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Prediction History */}
      <div style={S.card}>
        <h3 style={S.ct}>🔬 Your Diagnosis History ({history.length})</h3>
        {history.length === 0 ? (
          <div style={S.empty}>No diagnoses run yet. Click "Run Diagnosis" above to start.</div>
        ) : (
          <table style={S.table}>
            <thead>
              <tr>
                {['Prediction', 'Confidence', 'Timestamp'].map(h => (
                  <th key={h} style={S.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...history].reverse().map(log => (
                <tr key={log.id} style={S.tr}>
                  <td style={S.td}>
                    <span style={{
                      padding: '3px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700,
                      background: log.prediction === 'PNEUMONIA' ? 'rgba(255,107,107,.12)' : 'rgba(0,255,135,.12)',
                      color:      log.prediction === 'PNEUMONIA' ? '#ff6b6b' : '#00ff87',
                    }}>{log.prediction}</span>
                  </td>
                  <td style={S.td}>{(log.confidence * 100).toFixed(1)}%</td>
                  <td style={{ ...S.td, color: '#64748b', fontSize: 12 }}>
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const S = {
  page:      { background:'#0a0d14', minHeight:'100vh', padding:'28px 32px', fontFamily:'system-ui,sans-serif', color:'#e2e8f0' },
  header:    { display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24, flexWrap:'wrap', gap:16 },
  h1:        { color:'#00ff87', fontSize:22, fontWeight:800, marginBottom:2 },
  sub:       { color:'#64748b', fontSize:13 },
  grid:      { display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 },
  card:      { background:'#111520', border:'1px solid #1e2a45', borderRadius:14, padding:'22px 24px', marginBottom:16 },
  ct:        { fontSize:15, fontWeight:700, marginBottom:16, color:'#e2e8f0' },
  row:       { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'9px 0', borderBottom:'1px solid #0f1623' },
  loading:   { color:'#64748b', fontSize:14 },
  epsilonBig:{ fontSize:32, fontWeight:800, marginBottom:12, fontFamily:'monospace' },
  privacyPill:{ display:'inline-block', padding:'6px 16px', borderRadius:999, fontSize:13, fontWeight:700, marginBottom:8 },
  flowSteps: { display:'flex', flexDirection:'column', gap:8, marginBottom:20 },
  flowStep:  { display:'flex', alignItems:'center', gap:12 },
  stepNum:   { width:24, height:24, borderRadius:'50%', background:'rgba(0,198,255,.15)', color:'#00c6ff', display:'grid', placeItems:'center', fontSize:12, fontWeight:700, flexShrink:0 },
  btnSubmit: { padding:'13px 28px', background:'linear-gradient(135deg,#00c6ff,#0072ff)', color:'#fff', border:'none', borderRadius:10, cursor:'pointer', fontWeight:700, fontSize:15 },
  btnBlue:   { padding:'10px 18px', background:'rgba(0,198,255,.12)', color:'#00c6ff', border:'1px solid rgba(0,198,255,.3)', borderRadius:9, cursor:'pointer', fontWeight:600, fontSize:13 },
  btnGray:   { padding:'10px 16px', background:'rgba(255,255,255,.06)', color:'#94a3b8', border:'1px solid #1e2a45', borderRadius:9, cursor:'pointer', fontWeight:600, fontSize:13 },
  banner:    { borderRadius:10, padding:'12px 16px', marginBottom:16, fontSize:14, fontWeight:500 },
  bannerOk:  { background:'rgba(0,255,135,.08)', border:'1px solid rgba(0,255,135,.3)', color:'#00ff87' },
  bannerErr: { background:'rgba(255,107,107,.08)', border:'1px solid rgba(255,107,107,.3)', color:'#ff6b6b' },
  empty:     { color:'#64748b', textAlign:'center', padding:'32px', fontSize:14 },
  table:     { width:'100%', borderCollapse:'collapse' },
  th:        { textAlign:'left', color:'#64748b', fontSize:11, fontWeight:700, letterSpacing:'0.08em', textTransform:'uppercase', padding:'8px 14px', borderBottom:'1px solid #1e2a45' },
  tr:        { borderBottom:'1px solid #0f1623' },
  td:        { padding:'11px 14px', fontSize:14 },
};
