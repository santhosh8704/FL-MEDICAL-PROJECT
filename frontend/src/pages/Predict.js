import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

export default function Predict() {
  const [imageFile,  setImageFile]  = useState(null);
  const [imageURL,   setImageURL]   = useState('');
  const [imageName,  setImageName]  = useState('');
  const [dragging,   setDragging]   = useState(false);
  const [result,     setResult]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const fileInputRef = useRef();
  const role = localStorage.getItem('fl_role');
  const nav  = useNavigate();

  function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, BMP, TIFF)');
      return;
    }
    setError(''); setResult(null);
    setImageFile(file); setImageName(file.name);
    setImageURL(URL.createObjectURL(file));
  }

  function onFileInput(e) { handleFile(e.target.files[0]); }

  const onDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  }, []);

  async function runDiagnosis() {
    if (!imageFile) {
      setError('Upload a scan image first');
      return;
    }
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await api.predictImage(imageFile);
      setResult(res);
    } catch (e) {
      if (e.message === 'Failed to fetch' || e.message.includes('fetch')) {
        setError('⚠️ Cannot reach the backend server. Make sure the backend is running on port 8000, then refresh the page.');
      } else {
        setError(e.message);
      }
    }
    finally { setLoading(false); }
  }

  const isPneumonia = result?.prediction === 'PNEUMONIA';
  const probs = result?.probabilities || { NORMAL: 0, PNEUMONIA: 0 };
  const gcam = result?.gradcam || [];

  return (
    <div style={S.page}>
      {/* Header */}
      <div style={S.header}>
        <div>
          <h1 style={S.h1}>🔬 Diagnosis Center</h1>
          <p style={S.sub}>Upload a Chest X-Ray scan — AI pneumonia screening</p>
        </div>
        <button style={S.btnBack} onClick={() => nav(role === 'admin' ? '/admin' : '/hospital')}>
          ← Dashboard
        </button>
      </div>

      <div style={S.layout}>
        {/* ═══ LEFT PANEL ═══ */}
        <div>

          {/* IMAGE UPLOAD */}
          <div style={S.card}>
            <h3 style={S.ct}>📤 Upload Chest X-Ray</h3>

            {/* Drop zone */}
            <div
              style={{ ...S.dropZone, ...(dragging ? S.dropZoneActive : {}), ...(imageURL ? { padding: 0, border: '2px solid #1e2a45' } : {}) }}
              onDrop={onDrop}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onClick={() => fileInputRef.current.click()}
            >
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onFileInput} />
              {imageURL ? (
                <img src={imageURL} alt="scan" style={S.previewImg} />
              ) : (
                <div>
                  <div style={{ fontSize: 52, marginBottom: 10 }}>🩻</div>
                  <p style={{ color: '#e2e8f0', fontWeight: 600, marginBottom: 4 }}>Drop your X-Ray here</p>
                  <p style={{ color: '#64748b', fontSize: 13 }}>or click to browse files</p>
                  <p style={{ color: '#475569', fontSize: 11, marginTop: 8 }}>JPG · PNG · BMP</p>
                </div>
              )}
            </div>

            {imageName && (
              <div style={S.filenameBadge}>📎 {imageName}</div>
            )}

          </div>

          {error && <div style={S.err}>{error}</div>}

          <button style={{ ...S.btnRun, opacity: loading || !imageFile ? 0.7 : 1 }} onClick={runDiagnosis} disabled={loading || !imageFile}>
            {loading ? '⏳ Running Inference...' : '▶  Run Diagnosis'}
          </button>
        </div>

        {/* ═══ RIGHT PANEL ═══ */}
        <div>
          {!result && !loading && (
            <div style={S.placeholder}>
              <div style={{ fontSize: 60, marginBottom: 14 }}>🩻</div>
              <h3 style={{ color: '#e2e8f0', marginBottom: 10 }}>
                Upload an X-Ray to begin
              </h3>
              <div style={{ color: '#64748b', fontSize: 13, lineHeight: 2, textAlign: 'left', background: 'rgba(255,255,255,.03)', padding: '16px 20px', borderRadius: 10, border: '1px solid #1e2a45' }}>
                <div>① Drag & drop or click to upload image</div>
                <div>② Click <strong style={{ color: '#c77dff' }}>Run Diagnosis</strong></div>
                <div>③ View AI verdict, confidence, and Grad-CAM heatmap</div>
              </div>
            </div>
          )}

          {loading && (
            <div style={S.placeholder}>
              <div style={{ fontSize: 52, marginBottom: 14 }}>⏳</div>
              <p style={{ color: '#00c6ff', fontSize: 15, fontWeight: 600 }}>Running global model inference...</p>
              <p style={{ color: '#64748b', fontSize: 13, marginTop: 8 }}>Extracting dense block features & Grad-CAM...</p>
            </div>
          )}

          {result && (
            <>
              {/* Verdict */}
              <div style={{ ...S.card, border: `2px solid ${isPneumonia ? '#ff6b6b' : '#00ff87'}`, textAlign: 'center', padding: '28px 24px', marginBottom: 16 }}>
                <div style={{ fontSize: 56 }}>{isPneumonia ? '🔴' : '🟢'}</div>
                <h2 style={{ color: isPneumonia ? '#ff6b6b' : '#00ff87', fontSize: 34, fontWeight: 800, margin: '10px 0 4px' }}>
                  {result.prediction}
                </h2>
                
                <div style={{ display: 'flex', justifyContent: 'center', gap: 32, margin: '20px 0' }}>
                  {[
                    ['Confidence',   (result.confidence * 100).toFixed(1) + '%',            '#e2e8f0'],
                    ['P(Normal)',    (probs.NORMAL * 100).toFixed(1) + '%',                 '#00ff87'],
                    ['P(Pneumonia)', (probs.PNEUMONIA * 100).toFixed(1) + '%',              '#ff6b6b'],
                  ].map(([label, val, col]) => (
                    <div key={label}>
                      <div style={{ color: '#64748b', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>{label}</div>
                      <div style={{ color: col, fontSize: 22, fontWeight: 800 }}>{val}</div>
                    </div>
                  ))}
                </div>

                <div style={{ padding: '12px 16px', background: 'rgba(255,209,102,.08)', border: '1px solid rgba(255,209,102,.3)', borderRadius: 10, fontSize: 13, color: '#ffd166', textAlign: 'left', marginTop: 10 }}>
                  ⚠️ <strong>AI screening tool</strong> — always confirm with a qualified radiologist. This model processes only frontal chest X-rays.
                </div>
              </div>

              {/* Scan + Grad-CAM side by side */}
              {imageURL && gcam.length > 0 && (
                <div style={{ ...S.card, marginBottom: 16 }}>
                  <h3 style={S.ct}>🔥 Model Attention (Grad-CAM)</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <p style={{ color: '#64748b', fontSize: 11, marginBottom: 6 }}>Original Scan</p>
                      <img src={imageURL} alt="scan" style={{ width: '100%', borderRadius: 8, border: '1px solid #1e2a45', display: 'block' }} />
                    </div>
                    <div>
                      <p style={{ color: '#64748b', fontSize: 11, marginBottom: 6 }}>Activation Heatmap</p>
                      <div style={{ border: '1px solid #1e2a45', borderRadius: 8, overflow: 'hidden' }}>
                        {gcam.map((row, ri) => (
                          <div key={ri} style={{ display: 'flex' }}>
                            {row.map((val, ci) => {
                              const r = Math.round(isPneumonia ? 255 * val : 0);
                              const g = Math.round(isPneumonia ? 40 * val : 255 * val);
                              return <div key={ci} style={{ flex: 1, paddingTop: '7.14%', background: `rgba(${r},${g},30,${0.35 + val * 0.65})` }} />;
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <p style={{ color: '#475569', fontSize: 11, marginTop: 10 }}>
                    {isPneumonia ? '🔴 Red' : '🟢 Green'} regions are where the DenseNet-121 model focused its attention to make the prediction.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const S = {
  page:            { background:'#0a0d14', minHeight:'100vh', padding:'24px 28px', fontFamily:'system-ui,sans-serif', color:'#e2e8f0' },
  header:          { display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:20, flexWrap:'wrap', gap:12 },
  h1:              { color:'#c77dff', fontSize:22, fontWeight:800, marginBottom:2 },
  sub:             { color:'#64748b', fontSize:13 },
  btnBack:         { padding:'10px 18px', background:'rgba(255,255,255,.06)', color:'#94a3b8', border:'1px solid #1e2a45', borderRadius:9, cursor:'pointer', fontWeight:600, fontSize:13 },
  layout:          { display:'grid', gridTemplateColumns:'420px 1fr', gap:20 },
  card:            { background:'#111520', border:'1px solid #1e2a45', borderRadius:14, padding:'22px 24px', marginBottom:16 },
  ct:              { fontSize:15, fontWeight:700, marginBottom:16 },
  dropZone:        { border:'2px dashed #1e2a45', borderRadius:12, padding:'36px 20px', textAlign:'center', cursor:'pointer', transition:'all .2s', minHeight:180, display:'flex', alignItems:'center', justifyContent:'center', marginBottom:12, overflow:'hidden' },
  dropZoneActive:  { border:'2px dashed #00c6ff', background:'rgba(0,198,255,.06)' },
  previewImg:      { width:'100%', maxHeight:260, objectFit:'contain', display:'block', background:'#0a0d14' },
  filenameBadge:   { background:'rgba(255,255,255,.04)', border:'1px solid #1e2a45', borderRadius:8, padding:'7px 12px', fontSize:12, color:'#94a3b8', marginBottom:12 },
  err:             { color:'#ff6b6b', fontSize:13, padding:'10px 14px', background:'rgba(255,107,107,.08)', border:'1px solid rgba(255,107,107,.3)', borderRadius:8, marginBottom:12 },
  btnRun:          { width:'100%', padding:'14px', background:'linear-gradient(135deg,#c77dff,#7b2fff)', color:'#fff', border:'none', borderRadius:10, fontWeight:700, cursor:'pointer', fontSize:15 },
  placeholder:     { background:'#111520', border:'1px solid #1e2a45', borderRadius:14, padding:'60px 28px', textAlign:'center', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', minHeight:300 },
};
