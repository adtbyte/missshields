import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { 
  Activity, Cpu, AlertTriangle, CheckCircle2, XCircle, Crosshair, 
  Play, Square, Lock, Orbit, RadioTower, ShieldX, Flame, RefreshCw, Terminal, Trash2, Globe
} from 'lucide-react';
import { 
  LineChart as ReLineChart, 
  Line as ReLine, 
  XAxis as ReXAxis, 
  YAxis as ReYAxis, 
  Tooltip as ReTooltip, 
  ResponsiveContainer as ReResponsiveContainer, 
  ReferenceLine as ReReferenceLine 
} from 'recharts';

const API_BASE_URL = 'http://127.0.0.1:8001/api/v1';

function ReticleFrame({ label, code }) {
  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-2">
      <div className="flex justify-between items-center text-[9px] font-mono text-cyan-400 bg-[#030810]/80 px-2 py-0.5 border-b border-cyan-500/40">
        <span>[{code}] {label}</span>
        <span className="animate-pulse text-cyan-300">REC ● 12-BIT DN</span>
      </div>
      <svg className="absolute inset-0 w-full h-full text-cyan-500/30" fill="none" stroke="currentColor">
        <path d="M 8 16 V 8 H 16" strokeWidth="1.5" />
        <path d="M 8 230 V 238 H 16" strokeWidth="1.5" />
        <path d="M 320 8 H 328 V 16" strokeWidth="1.5" />
        <path d="M 320 238 H 328 V 230" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

function HUDChart({ history, threshold }) {
  return (
    <div className="h-36 w-full">
      <ReResponsiveContainer width="100%" height="100%">
        <ReLineChart data={history}>
          <ReXAxis dataKey="time" stroke="#00f0ff" fontSize={9} tickLine={false} />
          <ReYAxis domain={[0, 100]} stroke="#00f0ff" fontSize={9} tickLine={false} />
          <ReTooltip contentStyle={{ backgroundColor: '#030810', borderColor: '#00f0ff', fontSize: '10px', color: '#00f0ff' }} />
          <ReReferenceLine y={threshold} stroke="#f43f5e" strokeDasharray="2 2" />
          <ReLine type="stepAfter" dataKey="risk" stroke="#00f0ff" strokeWidth={1.5} dot={false} />
        </ReLineChart>
      </ReResponsiveContainer>
    </div>
  );
}

const generateCyberEOFrame = (attackType = 'clean', band = 'RGB', noiseLevel = 0.5) => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#020b14';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#003b46';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i, 512);
    ctx.moveTo(0, i); ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.fillStyle = '#00f0ff';
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  ctx.fillStyle = band === 'NIR' ? '#002b36' : band === 'SWIR' ? '#001a24' : '#004b5c';
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.bezierCurveTo(120, 280, 280, 120, 512, 240);
  ctx.lineTo(512, 512);
  ctx.lineTo(0, 512);
  ctx.fill();

  const imgData = ctx.getImageData(0, 0, 512, 512);
  const data = imgData.data;

  if (attackType === 'fgsm') {
    const eps = Math.floor(noiseLevel * 60);
    for (let i = 0; i < data.length; i += 4) {
      const sign = (i % 8 === 0) ? 1 : -1;
      data[i] = Math.min(255, Math.max(0, data[i] + sign * eps));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + sign * eps));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + sign * eps));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (attackType === 'pgd') {
    for (let i = 0; i < data.length; i += 4) {
      if (Math.random() < noiseLevel * 0.45) {
        data[i] = Math.floor(Math.random() * 255);
        data[i + 1] = Math.floor(Math.random() * 255);
        data[i + 2] = Math.floor(Math.random() * 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (attackType === 'patch') {
    const patchSize = 90;
    const px = 210, py = 160;
    const patchData = ctx.createImageData(patchSize, patchSize);
    for (let i = 0; i < patchData.data.length; i += 4) {
      patchData.data[i] = 255;
      patchData.data[i + 1] = 0;
      patchData.data[i + 2] = 80;
      patchData.data[i + 3] = 255;
    }
    ctx.putImageData(patchData, px, py);
    ctx.strokeStyle = '#f43f5e';
    ctx.strokeRect(px - 2, py - 2, patchSize + 4, patchSize + 4);
  }

  if (attackType === 'seu') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(250, 180, 3, 45);
  }

  return canvas.toDataURL('image/jpeg');
};

export default function App() {
  const [analyzedData, setAnalyzedData] = useState(null);
  const [rawImage, setRawImage] = useState(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [viewMode, setViewMode] = useState('split');
  const [selectedBand, setSelectedBand] = useState('RGB');
  const [selectedMission, setSelectedMission] = useState('CARTOSAT-3');
  const [selectedAttack, setSelectedAttack] = useState('clean');
  const [attackEpsilon, setAttackEpsilon] = useState(0.6);
  const [applySanitizer, setApplySanitizer] = useState(false);
  const [sensitivityThreshold, setSensitivityThreshold] = useState(65);

  const [telemetryHistory, setTelemetryHistory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const streamRef = useRef(null);

  const [metrics, setMetrics] = useState({
    totalFrames: 3120,
    threatsBlocked: 84,
    avgLatency: 7.1,
    currentRisk: 12.8
  });

  const analyzeFrame = async (base64Image, attackType = selectedAttack, sanitizerActive = applySanitizer) => {
    try {
      const cleanedB64 = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

      const response = await axios.post(`${API_BASE_URL}/analyze`, { 
        image: cleanedB64,
        mission: selectedMission,
        band: selectedBand,
        apply_sanitizer: sanitizerActive
      });
      const data = response.data;
      
      setAnalyzedData(data);
      
      setMetrics(prev => ({
        totalFrames: prev.totalFrames + 1,
        threatsBlocked: data.status.includes('ADVERSARIAL') ? prev.threatsBlocked + 1 : prev.threatsBlocked,
        avgLatency: Number(((prev.avgLatency * prev.totalFrames + data.execution_time_ms) / (prev.totalFrames + 1)).toFixed(1)),
        currentRisk: data.risk_score
      }));

      const timestamp = new Date().toLocaleTimeString().slice(0, 8);

      setTelemetryHistory(prev => [
        ...prev.slice(-19), 
        { time: timestamp, risk: Number(data.risk_score.toFixed(1)) }
      ]);

      setAuditLogs(prev => [
        {
          id: Date.now() + Math.random(),
          time: timestamp,
          mission: selectedMission,
          attack: attackType.toUpperCase(),
          status: data.status,
          risk: data.risk_score.toFixed(1),
          latency: data.execution_time_ms.toFixed(1),
          terrain: data.terrain_complexity.toFixed(2)
        },
        ...prev.slice(0, 24)
      ]);

    } catch (err) {
      console.error("ISRO Telemetry Error:", err);
    }
  };

  const fetchLiveNASAFeed = async () => {
    try {
      setSelectedAttack('LIVE_NASA_GIBS');
      const response = await axios.get(`${API_BASE_URL}/live-feed?apply_sanitizer=${applySanitizer}`);
      const data = response.data;
      
      setAnalyzedData(data);
      setRawImage(`data:image/jpeg;base64,${data.heatmap_base64}`);

      const timestamp = new Date().toLocaleTimeString().slice(0, 8);

      setTelemetryHistory(prev => [
        ...prev.slice(-19), 
        { time: timestamp, risk: Number(data.risk_score.toFixed(1)) }
      ]);

      setAuditLogs(prev => [
        {
          id: Date.now() + Math.random(),
          time: timestamp,
          mission: "NASA-VIIRS",
          attack: "LIVE_NASA_GIBS",
          status: data.status,
          risk: data.risk_score.toFixed(1),
          latency: data.execution_time_ms.toFixed(1),
          terrain: data.terrain_complexity.toFixed(2)
        },
        ...prev.slice(0, 24)
      ]);
    } catch (err) {
      console.error("Live NASA Feed Error:", err);
    }
  };

  const triggerPreset = (attackType, targetBand = selectedBand, sanitizerState = applySanitizer) => {
    setSelectedAttack(attackType);
    const dataUrl = generateCyberEOFrame(attackType, targetBand, attackEpsilon);
    setRawImage(dataUrl);
    analyzeFrame(dataUrl, attackType, sanitizerState);
  };

  useEffect(() => {
    triggerPreset('clean', 'RGB', applySanitizer);
  }, []);

  const toggleStream = () => {
    if (isStreaming) {
      clearInterval(streamRef.current);
      setIsStreaming(false);
    } else {
      setIsStreaming(true);
      streamRef.current = setInterval(() => {
        const types = ['clean', 'fgsm', 'pgd', 'patch', 'seu'];
        const randomAttack = types[Math.floor(Math.random() * types.length)];
        triggerPreset(randomAttack);
      }, 2000);
    }
  };

  const clearAuditLogs = () => {
    setAuditLogs([]);
  };

  return (
    <div className="min-h-screen bg-[#02070e] text-cyan-400 font-mono text-xs p-3 border-4 border-cyan-900 select-none">
      
      {/* Top Banner */}
      <header className="border-2 border-cyan-500/60 bg-[#030d1a] p-2 mb-3 flex items-center justify-between shadow-[0_0_15px_rgba(0,240,255,0.15)]">
        <div className="flex items-center gap-3">
          <div className="border border-cyan-400 p-1 bg-cyan-950">
            <Lock size={16} />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-widest text-cyan-300">WY-SYS // MISS SHIELDS PROXY</h1>
            <p className="text-[10px] text-cyan-600">MISSION: COVENANT / SPACEBORNE THREAT INTERCEPTION ENGINE</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="border border-cyan-800 bg-[#020914] px-3 py-1 flex items-center gap-2">
            <RadioTower size={12} className="text-emerald-400 animate-pulse" />
            <span className="text-slate-500">ISTRAC LINK:</span>
            <span className="text-emerald-400 font-bold">ONLINE</span>
          </div>

          <div className="border border-cyan-800 bg-[#020914] px-3 py-1 flex items-center gap-2">
            <Orbit size={12} className="text-cyan-400" />
            <span className="text-slate-500">ORBIT:</span>
            <span className="text-cyan-400 font-bold">520.4 KM</span>
          </div>

          <button 
            onClick={toggleStream}
            className={`border-2 px-4 py-1 font-bold text-xs tracking-wider transition-all ${
              isStreaming 
                ? 'bg-rose-950 text-rose-400 border-rose-500 animate-pulse' 
                : 'bg-cyan-950 text-cyan-300 border-cyan-500 hover:bg-cyan-900'
            }`}
          >
            {isStreaming ? '[ HALT AUTO RUN ]' : '[ EXECUTE R&D SUITE ]'}
          </button>
        </div>
      </header>

      {/* KPI Display Keypad Tiles */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        <div className="border border-cyan-800 bg-[#010610] p-2 flex items-center justify-between">
          <div>
            <span className="text-[9px] text-cyan-600 block">DMA FRAMES</span>
            <span className="text-base font-black text-cyan-200">{metrics.totalFrames}</span>
          </div>
          <Activity size={16} className="text-cyan-500" />
        </div>
        <div className="border border-rose-800 bg-[#0f0206] p-2 flex items-center justify-between">
          <div>
            <span className="text-[9px] text-rose-500 block">QUARANTINED</span>
            <span className="text-base font-black text-rose-400">{metrics.threatsBlocked}</span>
          </div>
          <ShieldX size={16} className="text-rose-500" />
        </div>
        <div className="border border-emerald-800 bg-[#020f0a] p-2 flex items-center justify-between">
          <div>
            <span className="text-[9px] text-emerald-500 block">HARD LATENCY</span>
            <span className="text-base font-black text-emerald-400">{metrics.avgLatency} ms</span>
          </div>
          <Cpu size={16} className="text-emerald-500" />
        </div>
        <div className="border border-amber-800 bg-[#0f0c02] p-2 flex items-center justify-between">
          <div>
            <span className="text-[9px] text-amber-500 block">SPATIAL RISK</span>
            <span className="text-base font-black text-amber-400">{metrics.currentRisk.toFixed(1)}</span>
          </div>
          <AlertTriangle size={16} className="text-amber-500" />
        </div>
      </div>

      {/* Main Tactical Grid Layout */}
      <div className="grid grid-cols-12 gap-3">
        
        {/* Left Column: Live Visual Analysis Feed (Cols 1-8) */}
        <div className="col-span-12 lg:col-span-8 space-y-3">
          
          {/* Main Visual Frame Display */}
          <div className="border-2 border-cyan-500/50 bg-[#030c17] p-3 relative">
            <div className="flex items-center justify-between border-b border-cyan-800 pb-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="bg-cyan-500 text-black px-1.5 py-0.5 font-bold text-[10px]">A-01</span>
                <span className="font-bold text-cyan-200 uppercase tracking-widest">
                  {selectedMission} SENSOR MATRIX ({selectedBand})
                </span>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setViewMode('split')}
                  className={`px-2 py-0.5 border text-[10px] font-bold ${viewMode === 'split' ? 'bg-cyan-500 text-black border-cyan-400' : 'border-cyan-800 text-cyan-600'}`}
                >
                  SPLIT
                </button>
                <button 
                  onClick={() => setViewMode('sanitized')}
                  className={`px-2 py-0.5 border text-[10px] font-bold ${viewMode === 'sanitized' ? 'bg-cyan-500 text-black border-cyan-400' : 'border-cyan-800 text-cyan-600'}`}
                >
                  SANITIZED
                </button>
              </div>
            </div>

            {viewMode === 'split' ? (
              <div className="grid grid-cols-2 gap-2">
                <div className="border border-cyan-800 bg-[#01050a] h-64 relative overflow-hidden">
                  <ReticleFrame label="RAW OPTICAL PAYLOAD" code="RAW-01" />
                  {rawImage ? <img src={rawImage} className="w-full h-full object-cover" /> : null}
                </div>
                <div className="border border-cyan-800 bg-[#01050a] h-64 relative overflow-hidden">
                  <ReticleFrame label="2D DWT HH SPECTRAL HEATMAP" code="SSPI-DWT" />
                  {analyzedData ? <img src={`data:image/jpeg;base64,${analyzedData.heatmap_base64}`} className="w-full h-full object-cover" /> : null}
                </div>
              </div>
            ) : (
              <div className="border border-cyan-800 bg-[#01050a] h-64 relative overflow-hidden">
                <ReticleFrame label="WAVELET SANITIZED OUTPUT" code="SAN-02" />
                {analyzedData?.sanitized_base64 ? (
                  <img src={`data:image/jpeg;base64,${analyzedData.sanitized_base64}`} className="w-full h-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-cyan-700 font-bold">[ ENABLE WAVELET SANITIZER BOX ]</div>
                )}
              </div>
            )}

            {analyzedData && (
              <div className={`mt-2 p-2 border flex items-center justify-between text-[11px] ${
                analyzedData.status.includes('ADVERSARIAL') ? 'border-rose-500 bg-rose-950/40 text-rose-300' : 'border-cyan-500 bg-cyan-950/40 text-cyan-300'
              }`}>
                <span>STATUS: <strong>{analyzedData.status}</strong></span>
                <span>CCSDS APID: {analyzedData.ccsds?.apid}</span>
                <span>TERRAIN COMPLEXITY (Tc): {analyzedData.terrain_complexity.toFixed(2)}</span>
                <span>LATENCY: {analyzedData.execution_time_ms.toFixed(1)}MS</span>
              </div>
            )}
          </div>

          {/* Telemetry Chart & Log Section */}
          <div className="grid grid-cols-2 gap-3">
            <div className="border-2 border-cyan-500/50 bg-[#030c17] p-2 space-y-2">
              <div className="border-b border-cyan-800 pb-1 font-bold text-cyan-300 text-[10px] flex justify-between">
                <span>[B-01] REAL-TIME SSPI RISK INDEX</span>
                <span>THRES: {sensitivityThreshold}%</span>
              </div>
              <HUDChart history={telemetryHistory} threshold={sensitivityThreshold} />
              
              <div className="pt-1 border-t border-cyan-900 flex items-center justify-between text-[9px]">
                <span className="text-cyan-600">INTERCEPTION THRESHOLD:</span>
                <input 
                  type="range" 
                  min="30" 
                  max="90" 
                  value={sensitivityThreshold}
                  onChange={(e) => setSensitivityThreshold(parseInt(e.target.value))}
                  className="w-24 accent-rose-500 bg-slate-900 h-1 rounded cursor-pointer"
                />
              </div>
            </div>

            <div className="border-2 border-cyan-500/50 bg-[#030c17] p-2 space-y-2">
              <div className="border-b border-cyan-800 pb-1 font-bold text-cyan-300 text-[10px] flex justify-between items-center">
                <span>[B-02] INCIDENT AUDIT BUFFER</span>
                <button onClick={clearAuditLogs} className="text-cyan-600 hover:text-rose-400">
                  <Trash2 size={11} />
                </button>
              </div>
              <div className="h-36 overflow-y-auto border border-cyan-900 bg-[#01050a]">
                <table className="w-full text-left text-[10px]">
                  <thead className="bg-cyan-950 text-cyan-300 border-b border-cyan-800">
                    <tr>
                      <th className="p-1">TIME</th>
                      <th className="p-1">VECTOR</th>
                      <th className="p-1">VERDICT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cyan-950">
                    {auditLogs.slice(0, 5).map(log => (
                      <tr key={log.id}>
                        <td className="p-1 text-cyan-600">{log.time}</td>
                        <td className="p-1 font-bold">{log.attack}</td>
                        <td className={`p-1 font-bold ${log.status.includes('ADVERSARIAL') ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {log.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Keypad Controls & Tactical Parameters (Cols 9-12) */}
        <div className="col-span-12 lg:col-span-4 space-y-3">
          
          {/* Command Pad Grid */}
          <div className="border-2 border-cyan-500/50 bg-[#030c17] p-3 space-y-3">
            <div className="border-b border-cyan-800 pb-1 font-bold text-cyan-300 flex justify-between items-center">
              <span>[C-01] COMMAND MATRIX</span>
              <Terminal size={12} />
            </div>

            {/* Live Feed API Connector Button */}
            <div>
              <button 
                onClick={fetchLiveNASAFeed}
                className="w-full p-1.5 border-2 border-cyan-500 bg-cyan-950 text-cyan-300 font-bold hover:bg-cyan-900 flex items-center justify-center gap-2 tracking-wider"
              >
                <Globe size={13} className="animate-spin text-cyan-400" />
                FETCH LIVE NASA GIBS TILE
              </button>
            </div>

            {/* Platform Selection */}
            <div>
              <span className="text-[10px] text-cyan-600 block mb-1">SELECT SATELLITE PLATFORM</span>
              <div className="grid grid-cols-1 gap-1">
                {['CARTOSAT-3', 'EOS-06 (OCEANSAT)', 'GISAT-1'].map(m => (
                  <button
                    key={m}
                    onClick={() => setSelectedMission(m)}
                    className={`p-1 text-left border font-bold ${selectedMission === m ? 'bg-cyan-500 text-black border-cyan-300' : 'border-cyan-900 bg-[#010610] text-cyan-500 hover:border-cyan-600'}`}
                  >
                    ❯ {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Spectral Band Selection */}
            <div>
              <span className="text-[10px] text-cyan-600 block mb-1">SPECTRAL SPECTRUM BAND</span>
              <div className="grid grid-cols-2 gap-1">
                {['RGB', 'PAN', 'NIR', 'SWIR'].map(b => (
                  <button
                    key={b}
                    onClick={() => { setSelectedBand(b); triggerPreset(selectedAttack, b); }}
                    className={`p-1 text-center border font-bold ${selectedBand === b ? 'bg-cyan-500 text-black border-cyan-300' : 'border-cyan-900 bg-[#010610] text-cyan-500'}`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            {/* Attack Injection Buttons */}
            <div>
              <span className="text-[10px] text-rose-500 block mb-1">INJECT THREAT VECTOR</span>
              <div className="grid grid-cols-1 gap-1">
                <button onClick={() => triggerPreset('clean')} className="p-1 border border-emerald-800 bg-emerald-950/30 text-emerald-400 font-bold hover:bg-emerald-900/50 text-left px-2">❯ CLEAN TERRAIN</button>
                <button onClick={() => triggerPreset('fgsm')} className="p-1 border border-rose-800 bg-rose-950/30 text-rose-400 font-bold hover:bg-rose-900/50 text-left px-2">❯ FGSM NOISE (ε)</button>
                <button onClick={() => triggerPreset('pgd')} className="p-1 border border-rose-800 bg-rose-950/30 text-rose-400 font-bold hover:bg-rose-900/50 text-left px-2">❯ PGD ITERATIVE</button>
                <button onClick={() => triggerPreset('patch')} className="p-1 border border-rose-800 bg-rose-950/30 text-rose-400 font-bold hover:bg-rose-900/50 text-left px-2">❯ PHYSICAL PATCH</button>
                <button onClick={() => triggerPreset('seu')} className="p-1 border border-amber-800 bg-amber-950/30 text-amber-400 font-bold hover:bg-amber-900/50 text-left px-2">❯ COSMIC SEU BURST</button>
              </div>
            </div>

            {/* Epsilon Slider Controls */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-cyan-600">EPSILON INTENSITY (ε):</span>
                <span className="text-rose-400 font-bold">{Math.round(attackEpsilon * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="0.1" 
                max="1.0" 
                step="0.05" 
                value={attackEpsilon}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setAttackEpsilon(val);
                  triggerPreset(selectedAttack);
                }}
                className="w-full accent-rose-500 bg-slate-900 h-1.5 rounded cursor-pointer"
              />
            </div>

            {/* Wavelet Filter Checkbox */}
            <div className="pt-2 border-t border-cyan-900">
              <label className="flex items-center gap-2 text-cyan-300 cursor-pointer font-bold">
                <input 
                  type="checkbox" 
                  checked={applySanitizer} 
                  onChange={(e) => {
                    const isChecked = e.target.checked;
                    setApplySanitizer(isChecked);
                    triggerPreset(selectedAttack, selectedBand, isChecked);
                  }}
                  className="accent-cyan-400"
                />
                ENABLE WAVELET SANITIZER
              </label>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}