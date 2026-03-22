import { useState, useEffect, useRef, useCallback } from "react";

// ─── Data & Logic ────────────────────────────────────────────────────────────

const SEVERITY = { water: 40, road: 35, electricity: 30, sanitation: 25, garbage: 20, noise: 12, other: 10 };
const LOC_W = { "hospital zone": 20, "main road": 18, "school zone": 18, "market area": 15, "residential": 10, "industrial": 12, "park/public": 8 };
const ICONS = { water: "💧", road: "🛣️", electricity: "⚡", sanitation: "🚽", garbage: "🗑️", noise: "📢", other: "📋" };
const COLORS = { water: "#2196f3", road: "#ff9800", electricity: "#ffd600", sanitation: "#9c27b0", garbage: "#4caf50", noise: "#e91e63", other: "#607d8b" };

function calcScore(c) {
  const sev = SEVERITY[c.type] || 10;
  const rep = Math.min((c.reports || 1) * 3.5, 20);
  const loc = LOC_W[c.location] || 8;
  const age = Math.min((c.days || 0) * 4, 20);
  const weatherBonus = c.weatherRisk ? 10 : 0;
  return Math.min(100, Math.round(sev + rep + loc + age + weatherBonus));
}

function getPri(score) {
  if (score >= 80) return { label: "Critical", color: "#d32f2f", bg: "#ffebee", accent: "#ef5350", ring: "#d32f2f" };
  if (score >= 60) return { label: "High",     color: "#e65100", bg: "#fff3e0", accent: "#ff7043", ring: "#e65100" };
  if (score >= 40) return { label: "Medium",   color: "#f57f17", bg: "#fffde7", accent: "#ffca28", ring: "#f57f17" };
  return                  { label: "Low",      color: "#2e7d32", bg: "#e8f5e9", accent: "#66bb6a", ring: "#2e7d32" };
}

const STATUS = {
  pending:     { label: "Pending",     color: "#78909c", bg: "#eceff1", icon: "⏳" },
  "in-progress":{ label: "In Progress", color: "#1565c0", bg: "#e3f2fd", icon: "⚙️" },
  escalated:   { label: "Escalated",   color: "#c62828", bg: "#ffebee", icon: "🚨" },
  resolved:    { label: "Resolved",    color: "#2e7d32", bg: "#e8f5e9", icon: "✅" },
};

const INIT = [
  { id: 1, type: "water", description: "Major water pipe burst near District Hospital gate. Road flooding — ambulance access blocked for 6+ hours.", location: "hospital zone", reports: 14, days: 1, status: "escalated", votes: 32, weatherRisk: true, submittedBy: "Aarav M.", submittedAt: "2026-03-21T09:15:00", area: "Sector 5", aiUrgency: "CRITICAL", aiReason: "Ambulance access compromised", aiRec: "Deploy emergency repair crew immediately. Coordinate with hospital administration for alternate routes.", eta: 4 },
  { id: 2, type: "electricity", description: "Complete power outage for 2 days — no street lights, multiple road accidents reported after dark.", location: "main road", reports: 9, days: 2, status: "in-progress", votes: 21, weatherRisk: false, submittedBy: "Priya K.", submittedAt: "2026-03-20T14:30:00", area: "Sector 12", aiUrgency: "HIGH", aiReason: "Accident risk after dark", aiRec: "Deploy temporary generator units. Electrician team on-site within 6 hours.", eta: 12 },
  { id: 3, type: "road", description: "Deep pothole near City School entrance — 3 children injured this week, parents demanding action.", location: "school zone", reports: 7, days: 5, status: "pending", votes: 45, weatherRisk: false, submittedBy: "Meera R.", submittedAt: "2026-03-17T08:00:00", area: "Sector 8", aiUrgency: "HIGH", aiReason: "Child safety risk confirmed", aiRec: "Temporary barrier + patching within 24h. Permanent fix within 1 week.", eta: 24 },
  { id: 4, type: "garbage", description: "Garbage overflowing for 4 days in main market area. Health department alerted.", location: "market area", reports: 5, days: 4, status: "pending", votes: 18, weatherRisk: false, submittedBy: "Rohan S.", submittedAt: "2026-03-18T11:00:00", area: "Market Zone", aiUrgency: "MEDIUM", aiReason: "Hygiene & disease risk", aiRec: "Emergency garbage clearance. Schedule daily collection for next 2 weeks.", eta: 8 },
  { id: 5, type: "sanitation", description: "Sewer overflow on residential road causing foul smell and health hazard.", location: "residential", reports: 6, days: 3, status: "pending", votes: 12, weatherRisk: true, submittedBy: "Anita D.", submittedAt: "2026-03-19T16:00:00", area: "Sector 3", aiUrgency: "HIGH", aiReason: "Public health hazard", aiRec: "Drain inspection and clearing required. Health advisory for nearby residents.", eta: 16 },
  { id: 6, type: "road", description: "Broken sidewalk tiles along 200m stretch — elderly residents falling.", location: "residential", reports: 3, days: 10, status: "pending", votes: 8, weatherRisk: false, submittedBy: "Vikram P.", submittedAt: "2026-03-12T10:00:00", area: "Sector 2", aiUrgency: "MEDIUM", aiReason: "Elderly fall risk", aiRec: "Tile replacement to be scheduled in next maintenance cycle.", eta: 72 },
];

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [complaints, setComplaints] = useState(INIT.map(c => ({ ...c, score: calcScore(c) })).sort((a, b) => b.score - a.score));
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPri, setFilterPri] = useState("all");
  const [sortBy, setSortBy] = useState("score");
  const [form, setForm] = useState({ type: "water", description: "", location: "residential", area: "", reports: 1, days: 1, weatherRisk: false, submittedBy: "" });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [aiChat, setAiChat] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatRef = useRef(null);
  const [upvoted, setUpvoted] = useState(new Set());
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [liveCount, setLiveCount] = useState(complaints.length);
  const [resolvedToday, setResolvedToday] = useState(2);
  const [citizenView, setCitizenView] = useState(false);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [aiChat]);

  // Live ticker simulation
  useEffect(() => {
    const t = setInterval(() => {
      setLiveCount(n => n);
    }, 5000);
    return () => clearInterval(t);
  }, []);

  const liveStats = {
    total: complaints.length,
    critical: complaints.filter(c => c.score >= 80).length,
    high: complaints.filter(c => c.score >= 60 && c.score < 80).length,
    inProgress: complaints.filter(c => c.status === "in-progress").length,
    resolved: complaints.filter(c => c.status === "resolved").length,
    escalated: complaints.filter(c => c.status === "escalated").length,
    avgScore: complaints.length ? Math.round(complaints.reduce((a, c) => a + c.score, 0) / complaints.length) : 0,
  };

  const filtered = complaints
    .filter(c => {
      if (search && !c.description.toLowerCase().includes(search.toLowerCase()) && !c.area?.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterType !== "all" && c.type !== filterType) return false;
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (filterPri !== "all") {
        const s = c.score;
        if (filterPri === "critical" && s < 80) return false;
        if (filterPri === "high" && (s < 60 || s >= 80)) return false;
        if (filterPri === "medium" && (s < 40 || s >= 60)) return false;
        if (filterPri === "low" && s >= 40) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "score") return b.score - a.score;
      if (sortBy === "votes") return b.votes - a.votes;
      if (sortBy === "date") return new Date(b.submittedAt) - new Date(a.submittedAt);
      if (sortBy === "reports") return b.reports - a.reports;
      return 0;
    });

  const handleVote = (id) => {
    if (upvoted.has(id)) return;
    setUpvoted(s => new Set([...s, id]));
    setComplaints(prev => prev.map(c => c.id === id ? { ...c, votes: c.votes + 1 } : c));
    if (modal?.id === id) setModal(prev => ({ ...prev, votes: prev.votes + 1 }));
    showToast("👍 Your vote has been registered!");
  };

  const updateStatus = (id, status) => {
    setComplaints(prev => prev.map(c => c.id === id ? { ...c, status } : c));
    if (modal?.id === id) setModal(prev => ({ ...prev, status }));
    if (status === "resolved") setResolvedToday(n => n + 1);
    showToast(`Status updated → ${STATUS[status].label}`);
  };

  const handleSubmit = async () => {
    if (!form.description.trim()) { showToast("Please add a description", "error"); return; }
    setSubmitting(true);
    let aiData = { urgencyTag: "MEDIUM", shortReason: "Needs review", recommendation: "Please assess manually.", estimatedResolutionHours: 48 };
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: `You are a civic complaint triage AI. Analyze the complaint and return ONLY a valid JSON object (no markdown, no backticks) with:
- urgencyTag: "CRITICAL"|"HIGH"|"MEDIUM"|"LOW"
- shortReason: max 8 words
- recommendation: 1-2 action sentences for authorities
- estimatedResolutionHours: integer`,
          messages: [{ role: "user", content: `Type: ${form.type}\nDesc: ${form.description}\nLocation: ${form.location}\nArea: ${form.area}\nReports: ${form.reports}\nDays: ${form.days}\nWeather risk: ${form.weatherRisk}` }],
        }),
      });
      const d = await res.json();
      const text = d.content?.[0]?.text || "{}";
      aiData = JSON.parse(text.replace(/```json|```/g, "").trim());
    } catch (_) {}
    const score = calcScore(form);
    const newC = { ...form, id: Date.now(), score, status: score >= 80 ? "escalated" : "pending", votes: 0, submittedAt: new Date().toISOString(), aiUrgency: aiData.urgencyTag, aiReason: aiData.shortReason, aiRec: aiData.recommendation, eta: aiData.estimatedResolutionHours };
    setComplaints(prev => [...prev, newC].sort((a, b) => b.score - a.score));
    setForm({ type: "water", description: "", location: "residential", area: "", reports: 1, days: 1, weatherRisk: false, submittedBy: "" });
    setSubmitting(false);
    setDone(true);
    showToast(score >= 80 ? "🚨 Critical issue — auto-escalated!" : "✅ Complaint submitted & analyzed!");
    setTimeout(() => { setDone(false); setTab("dashboard"); }, 2000);
  };

  const sendChat = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setAiChat(prev => [...prev, { role: "user", text: userMsg }]);
    setChatLoading(true);
    const summary = complaints.slice(0, 8).map(c => `#${c.id} ${c.type}(${c.area}): score=${c.score}, status=${c.status}, votes=${c.votes}`).join("\n");
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: `You are CivicAI, an assistant for the Smart Complaint Prioritization System for city authorities. You help officers understand complaint data, suggest actions, and answer questions. Be concise, practical, and helpful. Current top complaints:\n${summary}`,
          messages: [{ role: "user", content: userMsg }],
        }),
      });
      const d = await res.json();
      const reply = d.content?.[0]?.text || "Sorry, I couldn't process that.";
      setAiChat(prev => [...prev, { role: "assistant", text: reply }]);
    } catch (_) {
      setAiChat(prev => [...prev, { role: "assistant", text: "Connection error. Please try again." }]);
    }
    setChatLoading(false);
  };

  const typeStats = Object.keys(SEVERITY).map(type => ({
    type,
    count: complaints.filter(c => c.type === type).length,
    avg: complaints.filter(c => c.type === type).length
      ? Math.round(complaints.filter(c => c.type === type).reduce((a, c) => a + c.score, 0) / complaints.filter(c => c.type === type).length)
      : 0,
  })).filter(t => t.count > 0).sort((a, b) => b.avg - a.avg);

  const areaStats = [...new Set(complaints.map(c => c.area).filter(Boolean))].map(area => ({
    area,
    count: complaints.filter(c => c.area === area).length,
    avg: Math.round(complaints.filter(c => c.area === area).reduce((a, c) => a + c.score, 0) / complaints.filter(c => c.area === area).length),
  })).sort((a, b) => b.avg - a.avg);

  const previewScore = calcScore(form);
  const previewPri = getPri(previewScore);

  return (
    <div style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: "#f5f6fa", minHeight: "100vh", color: "#1a1d2e" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700;800&family=DM+Serif+Display:ital@0;1&family=JetBrains+Mono:wght@400;600&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        :root{
          --bg:#f5f6fa;--surface:#ffffff;--surface2:#f0f2f8;--border:#e2e5f0;--border2:#d0d5e8;
          --text:#1a1d2e;--text2:#4a5068;--text3:#8891b0;
          --blue:#2563eb;--blue-light:#eff6ff;--blue-mid:#bfdbfe;
          --red:#dc2626;--red-light:#fef2f2;
          --green:#16a34a;--green-light:#f0fdf4;
          --amber:#d97706;--amber-light:#fffbeb;
          --shadow:0 1px 3px rgba(0,0,0,.08),0 4px 16px rgba(0,0,0,.05);
          --shadow-lg:0 4px 24px rgba(0,0,0,.1),0 1px 6px rgba(0,0,0,.06);
        }
        body{background:var(--bg)}
        ::-webkit-scrollbar{width:5px;height:5px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:#d0d5e8;border-radius:4px}
        .btn{cursor:pointer;border:none;border-radius:10px;font-family:'DM Sans',sans-serif;font-weight:600;transition:all .18s;outline:none}
        .btn:hover{filter:brightness(0.95);transform:translateY(-1px)}
        .btn:active{transform:translateY(0)}
        .card{background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow)}
        .card-hover{transition:all .2s}
        .card-hover:hover{box-shadow:var(--shadow-lg);border-color:var(--border2);transform:translateY(-1px)}
        input,select,textarea{background:#f8faff;border:1.5px solid var(--border);color:var(--text);border-radius:10px;font-family:'DM Sans',sans-serif;font-size:14px;padding:11px 14px;width:100%;outline:none;transition:border-color .2s,box-shadow .2s}
        input:focus,select:focus,textarea:focus{border-color:var(--blue);box-shadow:0 0 0 3px rgba(37,99,235,.12);background:#fff}
        select option{background:#fff}
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes pulse2{0%,100%{opacity:1}50%{opacity:.5}}
        @keyframes slideRight{from{width:0}to{width:var(--w)}}
        @keyframes scaleIn{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:scale(1)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        .anim{animation:fadeUp .4s ease both}
        .anim2{animation:fadeUp .4s .1s ease both}
        .anim3{animation:fadeUp .4s .2s ease both}
        .badge{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.3px}
        .nav-tab{padding:9px 18px;border-radius:10px;cursor:pointer;font-size:13px;font-weight:600;transition:all .18s;border:none;background:transparent;color:var(--text2);display:flex;align-items:center;gap:7px}
        .nav-tab.active{background:var(--blue);color:#fff;box-shadow:0 2px 8px rgba(37,99,235,.3)}
        .nav-tab:hover:not(.active){background:var(--surface2);color:var(--text)}
        .complaint-row{background:var(--surface);border:1.5px solid var(--border);border-radius:14px;padding:18px;cursor:pointer;transition:all .2s;position:relative;overflow:hidden}
        .complaint-row::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;border-radius:4px 0 0 4px}
        .complaint-row:hover{border-color:var(--blue-mid);box-shadow:var(--shadow-lg);transform:translateX(3px)}
        .modal-bg{position:fixed;inset:0;background:rgba(15,20,40,.45);backdrop-filter:blur(6px);z-index:200;display:flex;align-items:center;justify-content:center;padding:20px;animation:fadeIn .2s}
        .modal-box{background:var(--surface);border-radius:20px;width:100%;max-width:620px;max-height:92vh;overflow-y:auto;box-shadow:0 24px 80px rgba(0,0,0,.18);animation:scaleIn .22s}
        .toast{position:fixed;top:24px;right:24px;z-index:999;padding:13px 20px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:var(--shadow-lg);animation:fadeUp .25s}
        .stat-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:20px 22px;transition:all .2s;cursor:default}
        .stat-card:hover{box-shadow:var(--shadow-lg);transform:translateY(-2px)}
        .pill{padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.3px}
        .chat-bubble-user{background:var(--blue);color:#fff;border-radius:16px 16px 4px 16px;padding:10px 14px;font-size:13px;line-height:1.5;max-width:85%;align-self:flex-end}
        .chat-bubble-ai{background:var(--surface2);color:var(--text);border-radius:16px 16px 16px 4px;padding:10px 14px;font-size:13px;line-height:1.5;max-width:85%;align-self:flex-start;border:1px solid var(--border)}
        .tag{padding:3px 9px;border-radius:6px;font-size:11px;font-weight:600;display:inline-block}
        .progress-bar{height:6px;border-radius:4px;background:var(--surface2);overflow:hidden}
        .progress-fill{height:100%;border-radius:4px;transition:width 1s ease}
        .vote-btn{border:1.5px solid var(--border);background:var(--surface);border-radius:8px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:700;transition:all .18s;display:flex;align-items:center;gap:5px;color:var(--text2)}
        .vote-btn:hover{border-color:var(--blue);color:var(--blue);background:var(--blue-light)}
        .vote-btn.voted{border-color:var(--blue);color:var(--blue);background:var(--blue-light)}
        .live-dot{width:8px;height:8px;border-radius:50%;background:#16a34a;animation:pulse2 1.5s infinite;display:inline-block}
        .hero-gradient{background:linear-gradient(135deg,#1e3a8a 0%,#2563eb 40%,#7c3aed 100%)}
        .section-title{font-family:'DM Serif Display',serif;font-size:20px;color:var(--text);margin-bottom:16px}
        .mono{font-family:'JetBrains Mono',monospace}
        .flip-card{background:linear-gradient(135deg,var(--blue) 0%,#7c3aed 100%);color:#fff;border-radius:14px;padding:20px 22px}
      `}</style>

      {/* Toast */}
      {toast && (
        <div className="toast" style={{ background: toast.type === "error" ? "#fef2f2" : "#f0fdf4", color: toast.type === "error" ? "#dc2626" : "#16a34a", border: `1px solid ${toast.type === "error" ? "#fecaca" : "#bbf7d0"}` }}>
          {toast.msg}
        </div>
      )}

      {/* Modal Detail */}
      {modal && <ComplaintModal c={modal} onClose={() => setModal(null)} onStatus={updateStatus} onVote={handleVote} upvoted={upvoted} />}

      {/* ── Header ── */}
      <header style={{ background: "#fff", borderBottom: "1px solid var(--border)", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 8px rgba(0,0,0,.06)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="hero-gradient" style={{ width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>🏙️</div>
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, color: "#1a1d2e", lineHeight: 1.1 }}>CivicAI <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: "var(--blue)", background: "var(--blue-light)", padding: "2px 7px", borderRadius: 4, fontWeight: 700, verticalAlign: "middle" }}>PRO</span></div>
              <div style={{ fontSize: 10, color: "var(--text3)", letterSpacing: ".6px", fontWeight: 600 }}>SMART COMPLAINT PRIORITIZATION</div>
            </div>
          </div>
          <nav style={{ display: "flex", gap: 4 }}>
            {[["dashboard","📊","Dashboard"],["submit","➕","Submit"],["analytics","📈","Analytics"],["ai-assist","🤖","AI Assist"]].map(([v,ico,lbl]) => (
              <button key={v} className={`nav-tab${tab===v?" active":""}`} onClick={() => setTab(v)}>{ico} {lbl}</button>
            ))}
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text3)", fontWeight: 600 }}>
              <span className="live-dot" /> <span>{liveStats.total} active</span>
            </div>
            <button className="btn" onClick={() => setCitizenView(v => !v)} style={{ padding: "7px 14px", fontSize: 12, background: citizenView ? "var(--blue)" : "var(--surface2)", color: citizenView ? "#fff" : "var(--text2)", border: "1.5px solid var(--border)" }}>
              {citizenView ? "👮 Admin View" : "👤 Citizen View"}
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 24px" }}>

        {/* ══ DASHBOARD ══ */}
        {tab === "dashboard" && (
          <div>
            {/* Hero Stats Row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 12, marginBottom: 24 }}>
              {[
                { l: "Total Issues",  v: liveStats.total,      c: "#2563eb", bg: "#eff6ff",  i: "📋" },
                { l: "Critical",      v: liveStats.critical,   c: "#dc2626", bg: "#fef2f2",  i: "🚨" },
                { l: "High Priority", v: liveStats.high,       c: "#e65100", bg: "#fff3e0",  i: "🔴" },
                { l: "In Progress",   v: liveStats.inProgress, c: "#1565c0", bg: "#e3f2fd",  i: "⚙️" },
                { l: "Escalated",     v: liveStats.escalated,  c: "#c62828", bg: "#ffebee",  i: "⬆️" },
                { l: "Resolved Today",v: resolvedToday,        c: "#2e7d32", bg: "#e8f5e9",  i: "✅" },
              ].map(s => (
                <div className="stat-card anim" key={s.l} style={{ background: s.bg, border: `1px solid ${s.c}22` }}>
                  <div style={{ fontSize: 11, color: s.c, fontWeight: 700, letterSpacing: .5, marginBottom: 8 }}>{s.l.toUpperCase()}</div>
                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
                    <div style={{ fontSize: 30, fontWeight: 800, color: s.c, lineHeight: 1 }}>{s.v}</div>
                    <div style={{ fontSize: 22 }}>{s.i}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 20 }}>
              {/* Left: Queue */}
              <div>
                {/* Filters Bar */}
                <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 18px", marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍  Search complaints, areas..." style={{ flex: 1, minWidth: 160 }} />
                  <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{ width: "auto", fontSize: 12 }}>
                    <option value="all">All Types</option>
                    {Object.keys(SEVERITY).map(t => <option key={t} value={t} style={{ textTransform: "capitalize" }}>{ICONS[t]} {t}</option>)}
                  </select>
                  <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: "auto", fontSize: 12 }}>
                    <option value="all">All Status</option>
                    {Object.entries(STATUS).map(([s, c]) => <option key={s} value={s}>{c.label}</option>)}
                  </select>
                  <select value={filterPri} onChange={e => setFilterPri(e.target.value)} style={{ width: "auto", fontSize: 12 }}>
                    <option value="all">All Priority</option>
                    <option value="critical">🔴 Critical</option>
                    <option value="high">🟠 High</option>
                    <option value="medium">🟡 Medium</option>
                    <option value="low">🟢 Low</option>
                  </select>
                  <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ width: "auto", fontSize: 12 }}>
                    <option value="score">Sort: Priority</option>
                    <option value="votes">Sort: Votes</option>
                    <option value="date">Sort: Newest</option>
                    <option value="reports">Sort: Reports</option>
                  </select>
                  <div style={{ fontSize: 12, color: "var(--text3)", fontWeight: 600, whiteSpace: "nowrap" }}>{filtered.length} shown</div>
                </div>

                {/* List */}
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {filtered.map((c, i) => {
                    const pri = getPri(c.score);
                    const st = STATUS[c.status];
                    return (
                      <div key={c.id} className="complaint-row" onClick={() => setModal(c)}
                        style={{ "--pri-color": pri.ring, borderLeftColor: pri.ring }}
                      >
                        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: pri.ring, borderRadius: "4px 0 0 4px" }} />
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 14, paddingLeft: 8 }}>
                          <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 700, minWidth: 22, paddingTop: 2 }}>#{i + 1}</div>
                          <div style={{ fontSize: 26 }}>{ICONS[c.type]}</div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 14, color: "var(--text)", fontWeight: 600, marginBottom: 5, lineHeight: 1.4 }}>{c.description}</div>
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                              <span style={{ fontSize: 12, color: "var(--text2)" }}>📍 {c.area || c.location}</span>
                              <span style={{ fontSize: 12, color: "var(--text3)" }}>👥 {c.reports}</span>
                              <span style={{ fontSize: 12, color: "var(--text3)" }}>📅 {c.days}d ago</span>
                              {c.weatherRisk && <span className="tag" style={{ background: "#e3f2fd", color: "#1565c0" }}>🌧 Weather Risk</span>}
                              {c.aiUrgency && <span className="tag" style={{ background: getPri(c.score).bg, color: pri.color }}>🤖 {c.aiUrgency}</span>}
                            </div>
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 7, flexShrink: 0 }}>
                            <ScoreRing score={c.score} size={50} />
                            <span className="pill" style={{ background: st.bg, color: st.color }}>{st.icon} {st.label}</span>
                          </div>
                        </div>
                        <div style={{ marginTop: 12, paddingLeft: 46 }}>
                          <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${c.score}%`, background: `linear-gradient(90deg, ${pri.accent}88, ${pri.accent})` }} />
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                              <button className={`vote-btn${upvoted.has(c.id) ? " voted" : ""}`} onClick={e => { e.stopPropagation(); handleVote(c.id); }}>
                                👆 {c.votes} upvotes
                              </button>
                              {c.eta && <span style={{ fontSize: 11, color: "var(--text3)" }}>⏱ ETA: {c.eta}h</span>}
                            </div>
                            <span style={{ fontSize: 11, color: "var(--text3)", fontFamily: "JetBrains Mono,monospace" }}>Score: {c.score}/100</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filtered.length === 0 && (
                    <div style={{ textAlign: "center", padding: "48px", color: "var(--text3)", background: "#fff", borderRadius: 14, border: "1.5px dashed var(--border)" }}>
                      <div style={{ fontSize: 36 }}>🔍</div>
                      <div style={{ marginTop: 10, fontWeight: 600 }}>No complaints match filters</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Sidebar */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Top 5 Critical */}
                <div className="card" style={{ padding: 20 }}>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 14, color: "var(--text)" }}>🚨 Top 5 Critical</div>
                  {complaints.slice(0, 5).map((c, i) => {
                    const pri = getPri(c.score);
                    return (
                      <div key={c.id} onClick={() => setModal(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: i < 4 ? "1px solid var(--border)" : "none", cursor: "pointer" }}>
                        <div style={{ fontSize: 16, fontWeight: 900, color: i < 2 ? "#dc2626" : "#e65100", width: 22 }}>{i + 1}</div>
                        <div style={{ fontSize: 20 }}>{ICONS[c.type]}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.description}</div>
                          <div style={{ fontSize: 11, color: pri.color, fontWeight: 700, marginTop: 2 }}>Score {c.score} · {pri.label} · 👆{c.votes}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Actions */}
                <div className="card" style={{ padding: 20 }}>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 14 }}>⚡ Quick Actions</div>
                  {[
                    { label: "Export Report", icon: "📄", action: () => showToast("📄 Report exported!") },
                    { label: "Send Bulk Alert", icon: "📨", action: () => showToast("📨 Alerts sent to field teams!") },
                    { label: "Auto-Assign Teams", icon: "👷", action: () => showToast("👷 Teams auto-assigned!") },
                    { label: "Escalate Critical", icon: "🚨", action: () => { setComplaints(prev => prev.map(c => c.score >= 80 ? { ...c, status: "escalated" } : c)); showToast("🚨 All critical issues escalated!"); } },
                  ].map(a => (
                    <button key={a.label} className="btn" onClick={a.action} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", marginBottom: 8, background: "var(--surface2)", color: "var(--text)", fontSize: 13, textAlign: "left" }}>
                      <span style={{ fontSize: 18 }}>{a.icon}</span> {a.label}
                    </button>
                  ))}
                </div>

                {/* Resolution Rate */}
                <div className="flip-card">
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: .5, opacity: .8, marginBottom: 8 }}>SYSTEM HEALTH</div>
                  <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -1 }}>
                    {liveStats.total ? Math.round((liveStats.resolved / liveStats.total) * 100) : 0}%
                  </div>
                  <div style={{ fontSize: 13, opacity: .8, marginTop: 4 }}>Resolution Rate</div>
                  <div style={{ marginTop: 14, background: "rgba(255,255,255,.2)", borderRadius: 8, height: 8, overflow: "hidden" }}>
                    <div style={{ height: "100%", background: "#fff", borderRadius: 8, width: `${liveStats.total ? (liveStats.resolved / liveStats.total) * 100 : 0}%`, transition: "width 1s" }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, fontSize: 11, opacity: .7 }}>
                    <span>Avg Score: {liveStats.avgScore}</span>
                    <span>{resolvedToday} resolved today</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══ SUBMIT ══ */}
        {tab === "submit" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 24 }}>
            <div>
              <div style={{ marginBottom: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 26, marginBottom: 6 }}>File a Complaint</div>
                <div style={{ fontSize: 14, color: "var(--text2)" }}>AI will analyze, score, and prioritize your complaint automatically.</div>
              </div>
              <div className="card" style={{ padding: 28 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                  <div>
                    <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>ISSUE TYPE</label>
                    <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                      {Object.keys(SEVERITY).map(t => <option key={t} value={t}>{ICONS[t]} {t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>LOCATION TYPE</label>
                    <select value={form.location} onChange={e => setForm({ ...form, location: e.target.value })}>
                      {Object.keys(LOC_W).map(l => <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                  <div>
                    <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>AREA / SECTOR</label>
                    <input value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} placeholder="e.g. Sector 5, Main Market" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>YOUR NAME (optional)</label>
                    <input value={form.submittedBy} onChange={e => setForm({ ...form, submittedBy: e.target.value })} placeholder="Anonymous" />
                  </div>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>DESCRIPTION <span style={{ color: "var(--red)", fontWeight: 900 }}>*</span></label>
                  <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={5} placeholder="Describe the issue clearly — include exact location, impact on residents, duration, and any safety concerns. Better descriptions = more accurate AI prioritization." style={{ resize: "vertical" }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 20 }}>
                  <div>
                    <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>REPORTS FILED</label>
                    <input type="number" min="1" max="100" value={form.reports} onChange={e => setForm({ ...form, reports: +e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>DAYS SINCE ISSUE</label>
                    <input type="number" min="0" max="60" value={form.days} onChange={e => setForm({ ...form, days: +e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>WEATHER RISK?</label>
                    <select value={form.weatherRisk ? "yes" : "no"} onChange={e => setForm({ ...form, weatherRisk: e.target.value === "yes" })}>
                      <option value="no">No</option>
                      <option value="yes">Yes — worsens in rain</option>
                    </select>
                  </div>
                </div>
                <button className="btn" onClick={handleSubmit} disabled={submitting || done}
                  style={{ width: "100%", padding: 15, fontSize: 15, background: done ? "#e8f5e9" : "linear-gradient(135deg,#1e40af,#2563eb)", color: done ? "#16a34a" : "#fff", boxShadow: done ? "none" : "0 4px 16px rgba(37,99,235,.35)" }}>
                  {submitting ? "🤖 Analyzing with AI..." : done ? "✅ Submitted! Redirecting..." : "🚀 Submit & AI-Analyze Complaint"}
                </button>
              </div>
            </div>

            {/* Preview Panel */}
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, marginBottom: 16, color: "var(--text)" }}>Live Preview</div>
              <div className="card" style={{ padding: 22, marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
                  <ScoreRing score={previewScore} size={72} />
                  <div>
                    <div style={{ fontSize: 12, color: "var(--text3)", fontWeight: 700, letterSpacing: .5 }}>ESTIMATED PRIORITY</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: previewPri.color, marginTop: 2 }}>{previewPri.label}</div>
                    <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 2 }}>Score: {previewScore}/100</div>
                  </div>
                </div>
                <div className="progress-bar" style={{ marginBottom: 12 }}>
                  <div className="progress-fill" style={{ width: `${previewScore}%`, background: `linear-gradient(90deg,${previewPri.accent}88,${previewPri.accent})` }} />
                </div>
                <div style={{ fontSize: 12, color: "var(--text2)", background: "var(--surface2)", padding: "10px 14px", borderRadius: 8 }}>
                  AI will refine this score by analyzing your description for keywords like <em>urgent, danger, blocked, children</em>, etc.
                </div>
              </div>

              {/* Score Breakdown */}
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, color: "var(--text)" }}>Score Breakdown</div>
                {[
                  { l: "Severity (type)", v: SEVERITY[form.type] || 10, max: 40 },
                  { l: "No. of Reports", v: Math.min((form.reports || 1) * 3.5, 20), max: 20 },
                  { l: "Location Impact", v: LOC_W[form.location] || 8, max: 20 },
                  { l: "Age of Issue", v: Math.min((form.days || 0) * 4, 20), max: 20 },
                  { l: "Weather Risk", v: form.weatherRisk ? 10 : 0, max: 10 },
                ].map(row => (
                  <div key={row.l} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                      <span style={{ fontSize: 12, color: "var(--text2)" }}>{row.l}</span>
                      <span style={{ fontSize: 12, fontFamily: "JetBrains Mono,monospace", color: "var(--text)", fontWeight: 700 }}>{Math.round(row.v)}/{row.max}</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${(row.v / row.max) * 100}%`, background: "var(--blue)" }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ══ ANALYTICS ══ */}
        {tab === "analytics" && (
          <div>
            <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 26, marginBottom: 24 }}>Analytics & Insights</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 20, marginBottom: 20 }}>

              {/* Issue Type Distribution */}
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>By Issue Type</div>
                {typeStats.map(t => (
                  <div key={t.type} style={{ marginBottom: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, alignItems: "center" }}>
                      <span style={{ fontSize: 13, fontWeight: 600, textTransform: "capitalize", color: "var(--text)" }}>{ICONS[t.type]} {t.type}</span>
                      <div style={{ display: "flex", gap: 6 }}>
                        <span className="pill" style={{ background: "#eff6ff", color: "#2563eb", fontSize: 11 }}>{t.count}</span>
                        <span className="pill" style={{ background: getPri(t.avg).bg, color: getPri(t.avg).color, fontSize: 11 }}>avg {t.avg}</span>
                      </div>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${(t.count / complaints.length) * 100}%`, background: COLORS[t.type] || "#2563eb" }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Priority Distribution */}
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>Priority Breakdown</div>
                {[["Critical",80,100],["High",60,79],["Medium",40,59],["Low",0,39]].map(([lbl,min,max]) => {
                  const cnt = complaints.filter(c => c.score >= min && c.score <= max).length;
                  const pct = complaints.length ? Math.round((cnt/complaints.length)*100) : 0;
                  const pri = getPri(min+1);
                  return (
                    <div key={lbl} style={{ marginBottom: 18 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <span className="pill" style={{ background: pri.bg, color: pri.color }}>{lbl}</span>
                        <span style={{ fontSize: 12, color: "var(--text2)", fontFamily: "JetBrains Mono,monospace", fontWeight: 700 }}>{cnt} ({pct}%)</span>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${pct}%`, background: pri.accent }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Status Funnel */}
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>Resolution Funnel</div>
                {Object.entries(STATUS).map(([s, cfg]) => {
                  const cnt = complaints.filter(c => c.status === s).length;
                  const pct = complaints.length ? Math.round((cnt/complaints.length)*100) : 0;
                  return (
                    <div key={s} style={{ marginBottom: 16, padding: "12px 14px", borderRadius: 10, background: cfg.bg, border: `1px solid ${cfg.color}22` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 13, color: cfg.color, fontWeight: 700 }}>{cfg.icon} {cfg.label}</span>
                        <span style={{ fontSize: 20, fontWeight: 800, color: cfg.color }}>{cnt}</span>
                      </div>
                      <div style={{ fontSize: 11, color: cfg.color, opacity: .7, marginTop: 2 }}>{pct}% of total complaints</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Area Heatmap */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>📍 Area Hotspots</div>
                {areaStats.map((a, i) => {
                  const pri = getPri(a.avg);
                  return (
                    <div key={a.area} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 10, background: i % 2 === 0 ? "var(--surface2)" : "transparent", marginBottom: 4 }}>
                      <div style={{ width: 28, height: 28, borderRadius: "50%", background: pri.bg, border: `2px solid ${pri.ring}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, color: pri.color }}>{i+1}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{a.area}</div>
                        <div style={{ fontSize: 11, color: "var(--text3)" }}>{a.count} issue{a.count > 1 ? "s" : ""}</div>
                      </div>
                      <span className="pill" style={{ background: pri.bg, color: pri.color }}>avg {a.avg}</span>
                    </div>
                  );
                })}
              </div>

              {/* Before vs After */}
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>📊 Resolution Impact</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                  {[
                    { l: "Avg Response Time", v: "6.2h", delta: "-34%", good: true },
                    { l: "Citizen Satisfaction", v: "87%", delta: "+12%", good: true },
                    { l: "Critical Backlog", v: liveStats.critical, delta: liveStats.critical > 3 ? "+2" : "-1", good: liveStats.critical <= 3 },
                    { l: "Duplicate Complaints", v: "18%", delta: "-8%", good: true },
                  ].map(m => (
                    <div key={m.l} style={{ background: "var(--surface2)", borderRadius: 10, padding: "14px 16px" }}>
                      <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 700, letterSpacing: .4, marginBottom: 6 }}>{m.l.toUpperCase()}</div>
                      <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text)", lineHeight: 1 }}>{m.v}</div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: m.good ? "#16a34a" : "#dc2626", marginTop: 4 }}>{m.delta} vs last month</div>
                    </div>
                  ))}
                </div>
                <div style={{ background: "linear-gradient(135deg,#1e3a8a,#2563eb)", borderRadius: 12, padding: "16px 18px", color: "#fff" }}>
                  <div style={{ fontSize: 12, opacity: .8, marginBottom: 6 }}>AI PRIORITIZATION IMPACT</div>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>3.4× faster resolution</div>
                  <div style={{ fontSize: 12, opacity: .75, marginTop: 4 }}>for critical & high-priority issues since deployment</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══ AI ASSIST ══ */}
        {tab === "ai-assist" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 24 }}>
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 26, marginBottom: 6 }}>AI Command Center</div>
              <div style={{ fontSize: 14, color: "var(--text2)", marginBottom: 20 }}>Ask CivicAI anything about complaints, priorities, and recommendations.</div>
              <div className="card" style={{ display: "flex", flexDirection: "column", height: 520 }}>
                <div ref={chatRef} style={{ flex: 1, overflow: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                  {aiChat.length === 0 && (
                    <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text3)" }}>
                      <div style={{ fontSize: 40, marginBottom: 12 }}>🤖</div>
                      <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>CivicAI Assistant</div>
                      <div style={{ fontSize: 13 }}>Ask me about complaints, priorities, or what to focus on today.</div>
                    </div>
                  )}
                  {aiChat.map((m, i) => (
                    <div key={i} className={m.role === "user" ? "chat-bubble-user" : "chat-bubble-ai"} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start" }}>
                      {m.text}
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="chat-bubble-ai" style={{ alignSelf: "flex-start" }}>
                      <span style={{ animation: "pulse2 1s infinite", display: "inline-block" }}>🤖 Analyzing...</span>
                    </div>
                  )}
                </div>
                <div style={{ padding: "14px 16px", borderTop: "1px solid var(--border)", display: "flex", gap: 10 }}>
                  <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendChat()} placeholder="Ask about complaints, priorities, or actions..." />
                  <button className="btn" onClick={sendChat} disabled={chatLoading} style={{ padding: "0 20px", background: "var(--blue)", color: "#fff", flexShrink: 0, fontSize: 18 }}>↑</button>
                </div>
              </div>
            </div>

            {/* Suggested Prompts */}
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, marginBottom: 16 }}>Suggested Prompts</div>
              {[
                "What are the most urgent complaints to resolve today?",
                "Which areas have the most unresolved issues?",
                "Summarize all critical water complaints",
                "What should I tell the field team this morning?",
                "How many complaints are older than 5 days?",
                "Give me a priority action plan for this week",
              ].map(p => (
                <button key={p} className="btn" onClick={() => { setChatInput(p); }} style={{ display: "block", width: "100%", padding: "11px 14px", marginBottom: 8, background: "var(--surface)", color: "var(--text)", border: "1.5px solid var(--border)", fontSize: 13, textAlign: "left", borderRadius: 10 }}>
                  💬 {p}
                </button>
              ))}

              <div className="card" style={{ padding: 18, marginTop: 8, background: "#fffbeb", border: "1px solid #fde68a" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#92400e", marginBottom: 8 }}>📊 Live Stats for AI</div>
                {[
                  ["Total", liveStats.total],
                  ["Critical", liveStats.critical],
                  ["In Progress", liveStats.inProgress],
                  ["Avg Score", liveStats.avgScore],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "4px 0", color: "#78350f" }}>
                    <span>{k}</span>
                    <span style={{ fontFamily: "JetBrains Mono,monospace", fontWeight: 700 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ─── Score Ring ───────────────────────────────────────────────────────────────
function ScoreRing({ score, size }) {
  const pri = getPri(score);
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={pri.bg} strokeWidth={size < 50 ? 4 : 5} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={pri.ring} strokeWidth={size < 50 ? 4 : 5} strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size < 50 ? 12 : 15, fontWeight: 800, color: pri.color, fontFamily: "JetBrains Mono,monospace" }}>{score}</div>
    </div>
  );
}

// ─── Complaint Modal ──────────────────────────────────────────────────────────
function ComplaintModal({ c, onClose, onStatus, onVote, upvoted }) {
  const pri = getPri(c.score);
  const st = STATUS[c.status];
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{ padding: "24px 28px 20px", borderBottom: "1px solid var(--border)", background: pri.bg, borderRadius: "20px 20px 0 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
              <div style={{ fontSize: 36 }}>{ICONS[c.type]}</div>
              <div>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 20, color: "var(--text)" }}>
                  {c.type.charAt(0).toUpperCase() + c.type.slice(1)} Issue
                </div>
                <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 3 }}>
                  ID #{c.id} · {c.area || c.location} · {new Date(c.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </div>
                {c.submittedBy && <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>👤 {c.submittedBy}</div>}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
              <ScoreRing score={c.score} size={64} />
              <button onClick={onClose} style={{ border: "none", background: "transparent", fontSize: 18, cursor: "pointer", color: "var(--text3)" }}>✕</button>
            </div>
          </div>
        </div>

        <div style={{ padding: "24px 28px" }}>
          {/* Description */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 700, letterSpacing: .5, marginBottom: 8 }}>DESCRIPTION</div>
            <div style={{ fontSize: 14, lineHeight: 1.7, color: "var(--text)", background: "var(--surface2)", padding: "14px 16px", borderRadius: 10, border: "1px solid var(--border)" }}>{c.description}</div>
          </div>

          {/* AI Analysis */}
          {c.aiUrgency && (
            <div style={{ marginBottom: 20, background: "#fffbeb", border: "1.5px solid #fde68a", borderRadius: 12, padding: 16 }}>
              <div style={{ fontSize: 11, color: "#92400e", fontWeight: 700, letterSpacing: .5, marginBottom: 10 }}>🤖 AI ANALYSIS</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <span className="pill" style={{ background: getPri(c.score).bg, color: getPri(c.score).color }}>{c.aiUrgency}</span>
                <span style={{ fontSize: 13, color: "#78350f", fontWeight: 600 }}>{c.aiReason}</span>
              </div>
              {c.aiRec && <div style={{ fontSize: 13, color: "#92400e", lineHeight: 1.6, background: "#fff", padding: "10px 14px", borderRadius: 8 }}>📋 <strong>Recommendation:</strong> {c.aiRec}</div>}
              {c.eta && <div style={{ fontSize: 12, color: "#1565c0", marginTop: 8, fontWeight: 600 }}>⏱ Estimated Resolution: {c.eta} hours</div>}
            </div>
          )}

          {/* Meta Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
            {[
              ["Location", c.location],
              ["Reports", c.reports + " filed"],
              ["Duration", c.days + " day(s)"],
              ["Votes", c.votes + " upvotes"],
              ["Weather Risk", c.weatherRisk ? "⚠️ Yes" : "No"],
              ["Priority", getPri(c.score).label],
            ].map(([k, v]) => (
              <div key={k} style={{ background: "var(--surface2)", borderRadius: 10, padding: "12px 14px", border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 10, color: "var(--text3)", letterSpacing: .5, fontWeight: 700, marginBottom: 4 }}>{k.toUpperCase()}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", textTransform: "capitalize" }}>{v}</div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
            <button className={`vote-btn${upvoted.has(c.id) ? " voted" : ""}`} onClick={() => onVote(c.id)} style={{ padding: "10px 18px", fontSize: 13 }}>
              👆 Upvote ({c.votes})
            </button>
            <div style={{ display: "flex", gap: 8 }}>
              {Object.entries(STATUS).map(([s, cfg]) => (
                <button key={s} className="btn" onClick={() => onStatus(c.id, s)}
                  style={{ padding: "9px 14px", fontSize: 12, background: c.status === s ? cfg.bg : "var(--surface2)", color: c.status === s ? cfg.color : "var(--text2)", border: `1.5px solid ${c.status === s ? cfg.color + "44" : "var(--border)"}` }}>
                  {cfg.icon} {cfg.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
