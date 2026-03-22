import { useState, useEffect, useRef } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const SEVERITY = { water: 40, road: 35, electricity: 30, sanitation: 25, garbage: 20, noise: 12, other: 10 };
const LOC_W = { "hospital zone": 20, "main road": 18, "school zone": 18, "market area": 15, "residential": 10, "industrial": 12, "park/public": 8 };
const ICONS = { water: "💧", road: "🛣️", electricity: "⚡", sanitation: "🚽", garbage: "🗑️", noise: "📢", other: "📋" };
const COLORS = { water: "#2196f3", road: "#ff9800", electricity: "#f59e0b", sanitation: "#9c27b0", garbage: "#16a34a", noise: "#e91e63", other: "#607d8b" };

const USERS = {
  admin: { username: "admin", password: "admin123", role: "admin", name: "Admin Officer", dept: "Municipal Corporation", avatar: "👮" },
  citizen1: { username: "citizen", password: "citizen123", role: "citizen", name: "Rahul Sharma", area: "Sector 5", avatar: "👤" },
};

const STATUS_CFG = {
  pending:      { label: "Pending",     color: "#78909c", bg: "#eceff1", icon: "⏳" },
  "in-progress":{ label: "In Progress", color: "#1565c0", bg: "#e3f2fd", icon: "⚙️" },
  escalated:    { label: "Escalated",   color: "#c62828", bg: "#ffebee", icon: "🚨" },
  resolved:     { label: "Resolved",    color: "#2e7d32", bg: "#e8f5e9", icon: "✅" },
};

function calcScore(c) {
  return Math.min(100, Math.round(
    (SEVERITY[c.type] || 10) +
    Math.min((c.reports || 1) * 3.5, 20) +
    (LOC_W[c.location] || 8) +
    Math.min((c.days || 0) * 4, 20) +
    (c.weatherRisk ? 10 : 0)
  ));
}

function getPri(score) {
  if (score >= 80) return { label: "Critical", color: "#d32f2f", bg: "#ffebee", accent: "#ef5350", ring: "#d32f2f" };
  if (score >= 60) return { label: "High",     color: "#e65100", bg: "#fff3e0", accent: "#ff7043", ring: "#e65100" };
  if (score >= 40) return { label: "Medium",   color: "#b45309", bg: "#fffde7", accent: "#fbbf24", ring: "#b45309" };
  return                  { label: "Low",      color: "#2e7d32", bg: "#e8f5e9", accent: "#66bb6a", ring: "#2e7d32" };
}

const INIT_COMPLAINTS = [
  { id: 1, type: "water", description: "Major water pipe burst near District Hospital gate. Road flooding — ambulance access blocked.", location: "hospital zone", area: "Sector 5", reports: 14, days: 1, status: "escalated", votes: 32, weatherRisk: true, submittedBy: "Rahul Sharma", submittedAt: "2026-03-21T09:15:00", aiUrgency: "CRITICAL", aiReason: "Ambulance access blocked", aiRec: "Deploy emergency repair crew. Coordinate with hospital for alternate routes.", eta: 4, citizenUsername: "citizen" },
  { id: 2, type: "electricity", description: "Complete power outage for 2 days — no street lights, multiple road accidents reported.", location: "main road", area: "Sector 12", reports: 9, days: 2, status: "in-progress", votes: 21, weatherRisk: false, submittedBy: "Priya K.", submittedAt: "2026-03-20T14:30:00", aiUrgency: "HIGH", aiReason: "Accident risk after dark", aiRec: "Deploy temporary generator. Electrician team on-site within 6 hours.", eta: 12, citizenUsername: "citizen" },
  { id: 3, type: "road", description: "Deep pothole near City School — 3 children injured this week.", location: "school zone", area: "Sector 8", reports: 7, days: 5, status: "pending", votes: 45, weatherRisk: false, submittedBy: "Meera R.", submittedAt: "2026-03-17T08:00:00", aiUrgency: "HIGH", aiReason: "Child safety risk", aiRec: "Temporary barrier + patching within 24h.", eta: 24, citizenUsername: "other" },
  { id: 4, type: "garbage", description: "Garbage overflowing for 4 days in main market. Health department alerted.", location: "market area", area: "Market Zone", reports: 5, days: 4, status: "resolved", votes: 18, weatherRisk: false, submittedBy: "Rohan S.", submittedAt: "2026-03-18T11:00:00", aiUrgency: "MEDIUM", aiReason: "Hygiene risk", aiRec: "Emergency clearance. Daily collection for 2 weeks.", eta: 8, citizenUsername: "other" },
  { id: 5, type: "sanitation", description: "Sewer overflow on residential road causing health hazard.", location: "residential", area: "Sector 3", reports: 6, days: 3, status: "pending", votes: 12, weatherRisk: true, submittedBy: "Anita D.", submittedAt: "2026-03-19T16:00:00", aiUrgency: "HIGH", aiReason: "Public health hazard", aiRec: "Drain inspection required. Health advisory for residents.", eta: 16, citizenUsername: "other" },
];

// ─── Storage Helpers ──────────────────────────────────────────────────────────
function loadComplaints() {
  try {
    const d = sessionStorage.getItem("civic_complaints");
    return d ? JSON.parse(d) : INIT_COMPLAINTS.map(c => ({ ...c, score: calcScore(c) }));
  } catch { return INIT_COMPLAINTS.map(c => ({ ...c, score: calcScore(c) })); }
}
function saveComplaints(data) {
  try { sessionStorage.setItem("civic_complaints", JSON.stringify(data)); } catch {}
}
function loadSession() {
  try {
    const d = sessionStorage.getItem("civic_session");
    return d ? JSON.parse(d) : null;
  } catch { return null; }
}
function saveSession(user) {
  try { sessionStorage.setItem("civic_session", JSON.stringify(user)); } catch {}
}
function clearSession() {
  try { sessionStorage.removeItem("civic_session"); } catch {}
}

// ══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [currentUser, setCurrentUser] = useState(() => loadSession());
  const [complaints, setComplaints] = useState(() => loadComplaints());
  const [toast, setToast] = useState(null);

  useEffect(() => { saveComplaints(complaints); }, [complaints]);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const login = (user) => { saveSession(user); setCurrentUser(user); };
  const logout = () => { clearSession(); setCurrentUser(null); };

  const addComplaint = (c) => setComplaints(prev => [...prev, c].sort((a, b) => b.score - a.score));
  const updateStatus = (id, status) => setComplaints(prev => prev.map(c => c.id === id ? { ...c, status } : c));
  const upvoteComplaint = (id) => setComplaints(prev => prev.map(c => c.id === id ? { ...c, votes: c.votes + 1 } : c));

  return (
    <div style={{ fontFamily: "'DM Sans','Segoe UI',sans-serif", minHeight: "100vh" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700;800&family=DM+Serif+Display:ital@0;1&family=JetBrains+Mono:wght@400;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        :root{
          --bg:#f4f6fb;--surface:#fff;--surface2:#f0f3fa;--border:#e2e7f3;
          --text:#1a1d2e;--text2:#4a5068;--text3:#8891b0;
          --blue:#2563eb;--blue-l:#eff6ff;--blue-m:#bfdbfe;
          --red:#dc2626;--red-l:#fef2f2;
          --green:#16a34a;--green-l:#f0fdf4;
          --amber:#d97706;--amber-l:#fffbeb;
          --shadow:0 1px 4px rgba(0,0,0,.07),0 4px 16px rgba(0,0,0,.04);
          --shadow-lg:0 8px 32px rgba(0,0,0,.12);
        }
        body{background:var(--bg)}
        ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-thumb{background:#d0d5e8;border-radius:4px}
        .btn{cursor:pointer;border:none;border-radius:10px;font-family:'DM Sans',sans-serif;font-weight:600;transition:all .18s;outline:none}
        .btn:hover{filter:brightness(.94);transform:translateY(-1px)}
        .btn:active{transform:translateY(0)}
        .card{background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:var(--shadow)}
        input,select,textarea{background:#f8faff;border:1.5px solid var(--border);color:var(--text);border-radius:10px;font-family:'DM Sans',sans-serif;font-size:14px;padding:10px 14px;width:100%;outline:none;transition:all .2s}
        input:focus,select:focus,textarea:focus{border-color:var(--blue);box-shadow:0 0 0 3px rgba(37,99,235,.1);background:#fff}
        @keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes scaleIn{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:scale(1)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
        .anim{animation:fadeUp .35s ease both}
        .badge{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700}
        .pill{padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;display:inline-block}
        .progress-bar{height:6px;border-radius:4px;background:var(--surface2);overflow:hidden}
        .progress-fill{height:100%;border-radius:4px;transition:width .8s ease}
        .toast{position:fixed;top:20px;right:20px;z-index:999;padding:13px 20px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:var(--shadow-lg);animation:fadeUp .2s}
        .nav-tab{padding:9px 18px;border-radius:10px;cursor:pointer;font-size:13px;font-weight:600;transition:all .18s;border:none;background:transparent;color:var(--text2);display:flex;align-items:center;gap:7px}
        .nav-tab.active{background:var(--blue);color:#fff;box-shadow:0 2px 10px rgba(37,99,235,.3)}
        .nav-tab:hover:not(.active){background:var(--surface2);color:var(--text)}
        .complaint-row{background:var(--surface);border:1.5px solid var(--border);border-radius:14px;padding:18px 18px 14px;cursor:pointer;transition:all .2s;position:relative}
        .complaint-row:hover{border-color:#bfdbfe;box-shadow:var(--shadow-lg);transform:translateX(3px)}
        .modal-bg{position:fixed;inset:0;background:rgba(15,20,40,.5);backdrop-filter:blur(6px);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px;animation:fadeIn .18s}
        .modal-box{background:var(--surface);border-radius:20px;width:100%;max-width:600px;max-height:92vh;overflow-y:auto;box-shadow:0 32px 80px rgba(0,0,0,.2);animation:scaleIn .2s}
        .stat-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;transition:all .2s}
        .stat-card:hover{box-shadow:var(--shadow-lg);transform:translateY(-2px)}
        .live-dot{width:8px;height:8px;border-radius:50%;background:#16a34a;animation:pulse 1.5s infinite;display:inline-block}
        .mono{font-family:'JetBrains Mono',monospace}
      `}</style>

      {toast && (
        <div className="toast" style={{ background: toast.type === "error" ? "#fef2f2" : "#f0fdf4", color: toast.type === "error" ? "#dc2626" : "#16a34a", border: `1px solid ${toast.type === "error" ? "#fecaca" : "#bbf7d0"}` }}>
          {toast.msg}
        </div>
      )}

      {!currentUser
        ? <LoginPage onLogin={login} />
        : currentUser.role === "admin"
          ? <AdminDashboard user={currentUser} complaints={complaints} onLogout={logout} onStatusUpdate={updateStatus} showToast={showToast} />
          : <CitizenDashboard user={currentUser} complaints={complaints} onLogout={logout} onAdd={addComplaint} onVote={upvoteComplaint} showToast={showToast} />
      }
    </div>
  );
}

// ══ LOGIN PAGE ════════════════════════════════════════════════════════════════
function LoginPage({ onLogin }) {
  const [mode, setMode] = useState("choose"); // choose | admin | citizen | register
  const [form, setForm] = useState({ username: "", password: "" });
  const [regForm, setRegForm] = useState({ name: "", username: "", password: "", area: "" });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = () => {
    setErr("");
    setLoading(true);
    setTimeout(() => {
      const user = Object.values(USERS).find(u => u.username === form.username && u.password === form.password && u.role === mode);
      if (user) { onLogin(user); }
      else { setErr("Invalid credentials. Please try again."); }
      setLoading(false);
    }, 700);
  };

  const handleRegister = () => {
    if (!regForm.name || !regForm.username || !regForm.password) { setErr("All fields required"); return; }
    if (regForm.password.length < 6) { setErr("Password must be 6+ characters"); return; }
    const newUser = { username: regForm.username, password: regForm.password, role: "citizen", name: regForm.name, area: regForm.area || "General", avatar: "👤" };
    USERS[regForm.username] = newUser;
    onLogin(newUser);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "linear-gradient(135deg,#0f172a 0%,#1e3a8a 50%,#1e1b4b 100%)", position: "relative", overflow: "hidden" }}>
      {/* BG decoration */}
      {[...Array(6)].map((_, i) => (
        <div key={i} style={{ position: "absolute", borderRadius: "50%", background: "rgba(255,255,255,.03)", width: 200 + i * 80, height: 200 + i * 80, top: `${10 + i * 12}%`, left: `${-5 + i * 18}%`, pointerEvents: "none" }} />
      ))}

      <div style={{ margin: "auto", width: "100%", maxWidth: 440, padding: 24, position: "relative", zIndex: 1 }}>
        {/* Logo */}
        <div className="anim" style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ width: 64, height: 64, background: "linear-gradient(135deg,#3b82f6,#6366f1)", borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, margin: "0 auto 14px", boxShadow: "0 8px 32px rgba(99,102,241,.4)" }}>🏙️</div>
          <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 30, color: "#fff", letterSpacing: -.5 }}>CivicAI</div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,.5)", letterSpacing: 1.5, fontWeight: 600, marginTop: 4 }}>SMART COMPLAINT SYSTEM</div>
        </div>

        {mode === "choose" && (
          <div className="anim" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ textAlign: "center", color: "rgba(255,255,255,.6)", fontSize: 14, marginBottom: 8 }}>Choose how you want to sign in</p>
            <button className="btn" onClick={() => setMode("admin")} style={{ padding: "18px 24px", background: "rgba(255,255,255,.08)", border: "1.5px solid rgba(255,255,255,.15)", color: "#fff", fontSize: 15, display: "flex", alignItems: "center", gap: 14, backdropFilter: "blur(8px)" }}>
              <span style={{ fontSize: 28, background: "rgba(239,68,68,.2)", padding: "8px 10px", borderRadius: 12 }}>👮</span>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontWeight: 700 }}>Admin / Officer Login</div>
                <div style={{ fontSize: 12, opacity: .6, fontWeight: 400, marginTop: 2 }}>Municipal authority access</div>
              </div>
              <span style={{ marginLeft: "auto", opacity: .5 }}>→</span>
            </button>
            <button className="btn" onClick={() => setMode("citizen")} style={{ padding: "18px 24px", background: "rgba(255,255,255,.08)", border: "1.5px solid rgba(255,255,255,.15)", color: "#fff", fontSize: 15, display: "flex", alignItems: "center", gap: 14, backdropFilter: "blur(8px)" }}>
              <span style={{ fontSize: 28, background: "rgba(34,197,94,.2)", padding: "8px 10px", borderRadius: 12 }}>👤</span>
              <div style={{ textAlign: "left" }}>
                <div style={{ fontWeight: 700 }}>Citizen Login</div>
                <div style={{ fontSize: 12, opacity: .6, fontWeight: 400, marginTop: 2 }}>Submit & track complaints</div>
              </div>
              <span style={{ marginLeft: "auto", opacity: .5 }}>→</span>
            </button>
            <button className="btn" onClick={() => setMode("register")} style={{ padding: "14px", background: "transparent", border: "1.5px dashed rgba(255,255,255,.2)", color: "rgba(255,255,255,.5)", fontSize: 13 }}>
              + New Citizen? Register here
            </button>

            {/* Demo credentials hint */}
            <div style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, padding: "14px 16px", marginTop: 4 }}>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,.4)", fontWeight: 700, letterSpacing: .5, marginBottom: 8 }}>DEMO CREDENTIALS</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,.6)", display: "flex", gap: 20 }}>
                <div><span style={{ opacity: .5 }}>Admin:</span> admin / admin123</div>
                <div><span style={{ opacity: .5 }}>Citizen:</span> citizen / citizen123</div>
              </div>
            </div>
          </div>
        )}

        {(mode === "admin" || mode === "citizen") && (
          <div className="anim" style={{ background: "rgba(255,255,255,.07)", border: "1.5px solid rgba(255,255,255,.12)", borderRadius: 20, padding: 28, backdropFilter: "blur(16px)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
              <button onClick={() => { setMode("choose"); setErr(""); setForm({ username: "", password: "" }); }} style={{ background: "rgba(255,255,255,.1)", border: "none", color: "#fff", borderRadius: 8, padding: "6px 10px", cursor: "pointer", fontSize: 13 }}>← Back</button>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>{mode === "admin" ? "👮 Admin Login" : "👤 Citizen Login"}</div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, color: "rgba(255,255,255,.5)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>USERNAME</label>
              <input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} placeholder={mode === "admin" ? "admin" : "citizen"} style={{ background: "rgba(255,255,255,.08)", border: "1.5px solid rgba(255,255,255,.15)", color: "#fff" }} />
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, color: "rgba(255,255,255,.5)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>PASSWORD</label>
              <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} onKeyDown={e => e.key === "Enter" && handleLogin()} placeholder="••••••••" style={{ background: "rgba(255,255,255,.08)", border: "1.5px solid rgba(255,255,255,.15)", color: "#fff" }} />
            </div>
            {err && <div style={{ background: "rgba(220,38,38,.15)", border: "1px solid rgba(220,38,38,.3)", borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#fca5a5", marginBottom: 14 }}>⚠️ {err}</div>}
            <button className="btn" onClick={handleLogin} style={{ width: "100%", padding: 14, fontSize: 15, background: mode === "admin" ? "linear-gradient(135deg,#dc2626,#ef4444)" : "linear-gradient(135deg,#16a34a,#22c55e)", color: "#fff", boxShadow: "0 4px 16px rgba(0,0,0,.3)" }}>
              {loading ? "Signing in..." : `Sign in as ${mode === "admin" ? "Admin" : "Citizen"}`}
            </button>
          </div>
        )}

        {mode === "register" && (
          <div className="anim" style={{ background: "rgba(255,255,255,.07)", border: "1.5px solid rgba(255,255,255,.12)", borderRadius: 20, padding: 28, backdropFilter: "blur(16px)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
              <button onClick={() => { setMode("choose"); setErr(""); }} style={{ background: "rgba(255,255,255,.1)", border: "none", color: "#fff", borderRadius: 8, padding: "6px 10px", cursor: "pointer", fontSize: 13 }}>← Back</button>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>📝 Citizen Registration</div>
            </div>
            {[["Full Name", "name", "text", "Rahul Sharma"], ["Username", "username", "text", "rahul123"], ["Password", "password", "password", "••••••••"], ["Area / Sector", "area", "text", "Sector 5"]].map(([lbl, key, type, ph]) => (
              <div key={key} style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, color: "rgba(255,255,255,.5)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 7 }}>{lbl.toUpperCase()}</label>
                <input type={type} value={regForm[key]} onChange={e => setRegForm({ ...regForm, [key]: e.target.value })} placeholder={ph} style={{ background: "rgba(255,255,255,.08)", border: "1.5px solid rgba(255,255,255,.15)", color: "#fff" }} />
              </div>
            ))}
            {err && <div style={{ background: "rgba(220,38,38,.15)", border: "1px solid rgba(220,38,38,.3)", borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#fca5a5", marginBottom: 14 }}>⚠️ {err}</div>}
            <button className="btn" onClick={handleRegister} style={{ width: "100%", padding: 14, fontSize: 15, background: "linear-gradient(135deg,#2563eb,#6366f1)", color: "#fff", boxShadow: "0 4px 16px rgba(0,0,0,.3)" }}>
              Create Account & Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ══ ADMIN DASHBOARD ═══════════════════════════════════════════════════════════
function AdminDashboard({ user, complaints, onLogout, onStatusUpdate, showToast }) {
  const [tab, setTab] = useState("overview");
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [sortBy, setSortBy] = useState("score");
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatRef = useRef(null);

  useEffect(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; }, [chatMsgs]);

  const stats = {
    total: complaints.length,
    critical: complaints.filter(c => c.score >= 80).length,
    inProgress: complaints.filter(c => c.status === "in-progress").length,
    escalated: complaints.filter(c => c.status === "escalated").length,
    resolved: complaints.filter(c => c.status === "resolved").length,
    avgScore: complaints.length ? Math.round(complaints.reduce((a, c) => a + c.score, 0) / complaints.length) : 0,
  };

  const filtered = complaints.filter(c => {
    if (search && !c.description.toLowerCase().includes(search.toLowerCase()) && !(c.area || "").toLowerCase().includes(search.toLowerCase())) return false;
    if (filterType !== "all" && c.type !== filterType) return false;
    if (filterStatus !== "all" && c.status !== filterStatus) return false;
    return true;
  }).sort((a, b) => sortBy === "score" ? b.score - a.score : sortBy === "votes" ? b.votes - a.votes : new Date(b.submittedAt) - new Date(a.submittedAt));

  const sendChat = async () => {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim(); setChatInput("");
    setChatMsgs(p => [...p, { role: "user", text: msg }]);
    setChatLoading(true);
    const summary = complaints.slice(0, 8).map(c => `[${c.type}] ${c.area}: score=${c.score}, status=${c.status}`).join("; ");
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 800,
          system: `You are CivicAI, assistant for municipal admin officers. Be concise and action-focused. Current top complaints: ${summary}`,
          messages: [{ role: "user", content: msg }] }),
      });
      const d = await res.json();
      setChatMsgs(p => [...p, { role: "ai", text: d.content?.[0]?.text || "Unable to respond." }]);
    } catch { setChatMsgs(p => [...p, { role: "ai", text: "Connection error. Please try again." }]); }
    setChatLoading(false);
  };

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh" }}>
      {/* Admin Header */}
      <header style={{ background: "#fff", borderBottom: "1px solid var(--border)", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 8px rgba(0,0,0,.05)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px", height: 58, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, background: "linear-gradient(135deg,#dc2626,#ef4444)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🏙️</div>
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, color: "var(--text)", lineHeight: 1 }}>CivicAI <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: "#dc2626", background: "#fef2f2", padding: "2px 7px", borderRadius: 4, fontWeight: 700 }}>ADMIN</span></div>
              <div style={{ fontSize: 10, color: "var(--text3)", letterSpacing: .8, fontWeight: 600 }}>MUNICIPAL CONTROL PANEL</div>
            </div>
          </div>
          <nav style={{ display: "flex", gap: 4 }}>
            {[["overview","📊","Overview"],["complaints","📋","Complaints"],["analytics","📈","Analytics"],["ai-assist","🤖","AI Assist"]].map(([v,i,l]) => (
              <button key={v} className={`nav-tab${tab===v?" active":""}`} onClick={() => setTab(v)}>{i} {l}</button>
            ))}
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "6px 12px" }}>
              <span style={{ fontSize: 16 }}>{user.avatar}</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#dc2626" }}>{user.name}</div>
                <div style={{ fontSize: 10, color: "#78909c" }}>{user.dept}</div>
              </div>
            </div>
            <button className="btn" onClick={onLogout} style={{ padding: "7px 14px", fontSize: 12, background: "var(--surface2)", color: "var(--text2)", border: "1.5px solid var(--border)" }}>Logout</button>
          </div>
        </div>
      </header>

      {modal && <ComplaintModal c={modal} onClose={() => setModal(null)} onStatus={(id, s) => { onStatusUpdate(id, s); showToast(`Status → ${STATUS_CFG[s].label}`); }} isAdmin />}

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "24px" }}>

        {tab === "overview" && (
          <div>
            {/* Welcome Banner */}
            <div className="anim" style={{ background: "linear-gradient(135deg,#7f1d1d,#dc2626)", borderRadius: 18, padding: "24px 28px", marginBottom: 24, color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24 }}>Good morning, {user.name.split(" ")[0]} 👋</div>
                <div style={{ fontSize: 14, opacity: .8, marginTop: 6 }}>{stats.critical} critical issues need your attention today.</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 42, fontWeight: 800, lineHeight: 1 }}>{stats.critical}</div>
                <div style={{ fontSize: 12, opacity: .7 }}>Critical Issues</div>
              </div>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 12, marginBottom: 24 }}>
              {[
                { l: "Total",      v: stats.total,      c: "#2563eb", bg: "#eff6ff", i: "📋" },
                { l: "Critical",   v: stats.critical,   c: "#dc2626", bg: "#fef2f2", i: "🚨" },
                { l: "In Progress",v: stats.inProgress, c: "#1565c0", bg: "#e3f2fd", i: "⚙️" },
                { l: "Escalated",  v: stats.escalated,  c: "#c62828", bg: "#ffebee", i: "⬆️" },
                { l: "Resolved",   v: stats.resolved,   c: "#2e7d32", bg: "#e8f5e9", i: "✅" },
              ].map(s => (
                <div className="stat-card anim" key={s.l} style={{ background: s.bg, border: `1px solid ${s.c}22` }}>
                  <div style={{ fontSize: 11, color: s.c, fontWeight: 700, letterSpacing: .5, marginBottom: 8 }}>{s.l.toUpperCase()}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                    <div style={{ fontSize: 30, fontWeight: 800, color: s.c, lineHeight: 1 }}>{s.v}</div>
                    <div style={{ fontSize: 22 }}>{s.i}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Top Critical + Quick Actions */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 20 }}>
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, marginBottom: 16 }}>🔴 Highest Priority Queue</div>
                {complaints.filter(c => c.status !== "resolved").slice(0, 6).map((c, i) => {
                  const pri = getPri(c.score);
                  return (
                    <div key={c.id} onClick={() => setModal(c)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: i < 5 ? "1px solid var(--border)" : "none", cursor: "pointer" }}>
                      <div style={{ fontSize: 15, fontWeight: 900, color: i < 2 ? "#dc2626" : "#e65100", width: 22 }}>#{i + 1}</div>
                      <div style={{ fontSize: 20 }}>{ICONS[c.type]}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.description}</div>
                        <div style={{ fontSize: 11, color: pri.color, fontWeight: 700, marginTop: 2 }}>Score {c.score} · {c.area} · 👆{c.votes}</div>
                      </div>
                      <span className="pill" style={{ background: pri.bg, color: pri.color, flexShrink: 0 }}>{pri.label}</span>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="card" style={{ padding: 20 }}>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 14 }}>⚡ Quick Actions</div>
                  {[
                    { l: "Escalate All Critical", i: "🚨", fn: () => { showToast("🚨 All critical issues escalated!"); } },
                    { l: "Export Daily Report",   i: "📄", fn: () => showToast("📄 Report exported!") },
                    { l: "Send Field Alert",      i: "📨", fn: () => showToast("📨 Alert sent to field teams!") },
                    { l: "Auto-Assign Teams",     i: "👷", fn: () => showToast("👷 Teams auto-assigned!") },
                  ].map(a => (
                    <button key={a.l} className="btn" onClick={a.fn} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", marginBottom: 8, background: "var(--surface2)", color: "var(--text)", fontSize: 13, textAlign: "left" }}>
                      <span style={{ fontSize: 18 }}>{a.i}</span> {a.l}
                    </button>
                  ))}
                </div>
                <div style={{ background: "linear-gradient(135deg,#1e3a8a,#2563eb)", borderRadius: 14, padding: "18px 20px", color: "#fff" }}>
                  <div style={{ fontSize: 11, opacity: .7, letterSpacing: .5, marginBottom: 8 }}>SYSTEM HEALTH</div>
                  <div style={{ fontSize: 34, fontWeight: 800 }}>{stats.total ? Math.round((stats.resolved / stats.total) * 100) : 0}%</div>
                  <div style={{ fontSize: 13, opacity: .8 }}>Resolution Rate</div>
                  <div style={{ background: "rgba(255,255,255,.2)", borderRadius: 6, height: 6, overflow: "hidden", marginTop: 12 }}>
                    <div style={{ height: "100%", background: "#fff", width: `${stats.total ? (stats.resolved / stats.total) * 100 : 0}%`, transition: "width 1s" }} />
                  </div>
                  <div style={{ fontSize: 11, opacity: .6, marginTop: 8 }}>Avg Priority Score: {stats.avgScore}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "complaints" && (
          <div>
            <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, marginBottom: 20 }}>All Complaints</div>
            {/* Filter bar */}
            <div style={{ background: "#fff", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 18px", marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search complaints..." style={{ flex: 1, minWidth: 160 }} />
              <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{ width: "auto", fontSize: 12 }}>
                <option value="all">All Types</option>
                {Object.keys(SEVERITY).map(t => <option key={t} value={t}>{ICONS[t]} {t}</option>)}
              </select>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: "auto", fontSize: 12 }}>
                <option value="all">All Status</option>
                {Object.entries(STATUS_CFG).map(([s, c]) => <option key={s} value={s}>{c.label}</option>)}
              </select>
              <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ width: "auto", fontSize: 12 }}>
                <option value="score">Sort: Priority</option>
                <option value="votes">Sort: Votes</option>
                <option value="date">Sort: Newest</option>
              </select>
              <span style={{ fontSize: 12, color: "var(--text3)", fontWeight: 600 }}>{filtered.length} results</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {filtered.map((c, i) => {
                const pri = getPri(c.score); const st = STATUS_CFG[c.status];
                return (
                  <div key={c.id} className="complaint-row" onClick={() => setModal(c)}>
                    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: pri.ring, borderRadius: "4px 0 0 4px" }} />
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 14, paddingLeft: 8 }}>
                      <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 700, minWidth: 22, paddingTop: 2 }}>#{i+1}</div>
                      <div style={{ fontSize: 24 }}>{ICONS[c.type]}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 5, lineHeight: 1.4 }}>{c.description}</div>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 12, color: "var(--text2)" }}>📍 {c.area}</span>
                          <span style={{ fontSize: 12, color: "var(--text3)" }}>👤 {c.submittedBy}</span>
                          <span style={{ fontSize: 12, color: "var(--text3)" }}>👥 {c.reports} reports</span>
                          <span style={{ fontSize: 12, color: "var(--text3)" }}>👆 {c.votes} votes</span>
                          {c.weatherRisk && <span className="pill" style={{ background: "#e3f2fd", color: "#1565c0" }}>🌧 Weather Risk</span>}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 7, flexShrink: 0 }}>
                        <ScoreRing score={c.score} size={48} />
                        <span className="pill" style={{ background: st.bg, color: st.color }}>{st.icon} {st.label}</span>
                      </div>
                    </div>
                    <div style={{ marginTop: 10, paddingLeft: 46 }}>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${c.score}%`, background: `linear-gradient(90deg,${pri.accent}88,${pri.accent})` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "analytics" && (
          <div>
            <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, marginBottom: 24 }}>Analytics & Insights</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 20, marginBottom: 20 }}>
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>By Issue Type</div>
                {Object.keys(SEVERITY).map(type => {
                  const cnt = complaints.filter(c => c.type === type).length;
                  if (!cnt) return null;
                  const pct = Math.round((cnt / complaints.length) * 100);
                  return (
                    <div key={type} style={{ marginBottom: 13 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                        <span style={{ fontSize: 13, fontWeight: 600, textTransform: "capitalize" }}>{ICONS[type]} {type}</span>
                        <span style={{ fontSize: 12, color: "var(--text3)", fontFamily: "JetBrains Mono,monospace" }}>{cnt} ({pct}%)</span>
                      </div>
                      <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%`, background: COLORS[type] }} /></div>
                    </div>
                  );
                })}
              </div>
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>Priority Breakdown</div>
                {[["Critical",80,100],["High",60,79],["Medium",40,59],["Low",0,39]].map(([lbl,min,max]) => {
                  const cnt = complaints.filter(c => c.score >= min && c.score <= max).length;
                  const pct = complaints.length ? Math.round((cnt/complaints.length)*100) : 0;
                  const pri = getPri(min+1);
                  return (
                    <div key={lbl} style={{ marginBottom: 16 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <span className="pill" style={{ background: pri.bg, color: pri.color }}>{lbl}</span>
                        <span style={{ fontSize: 12, fontFamily: "JetBrains Mono,monospace", color: "var(--text2)", fontWeight: 700 }}>{cnt} · {pct}%</span>
                      </div>
                      <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%`, background: pri.accent }} /></div>
                    </div>
                  );
                })}
              </div>
              <div className="card" style={{ padding: 22 }}>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 16 }}>Resolution Status</div>
                {Object.entries(STATUS_CFG).map(([s, cfg]) => {
                  const cnt = complaints.filter(c => c.status === s).length;
                  return (
                    <div key={s} style={{ marginBottom: 12, padding: "12px 14px", borderRadius: 10, background: cfg.bg, border: `1px solid ${cfg.color}22`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: cfg.color }}>{cfg.icon} {cfg.label}</span>
                      <span style={{ fontSize: 22, fontWeight: 800, color: cfg.color }}>{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === "ai-assist" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 24 }}>
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, marginBottom: 6 }}>AI Command Center</div>
              <div style={{ fontSize: 14, color: "var(--text2)", marginBottom: 20 }}>Ask CivicAI about complaints, priorities, and action plans.</div>
              <div className="card" style={{ display: "flex", flexDirection: "column", height: 520 }}>
                <div ref={chatRef} style={{ flex: 1, overflow: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                  {chatMsgs.length === 0 && (
                    <div style={{ textAlign: "center", padding: "48px 20px", color: "var(--text3)" }}>
                      <div style={{ fontSize: 40, marginBottom: 12 }}>🤖</div>
                      <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>CivicAI Admin Assistant</div>
                      <div style={{ fontSize: 13 }}>Ask me about complaints or what to prioritize today.</div>
                    </div>
                  )}
                  {chatMsgs.map((m, i) => (
                    <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", background: m.role === "user" ? "#2563eb" : "var(--surface2)", color: m.role === "user" ? "#fff" : "var(--text)", borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px", padding: "10px 14px", fontSize: 13, lineHeight: 1.6, maxWidth: "85%", border: m.role === "ai" ? "1px solid var(--border)" : "none" }}>
                      {m.text}
                    </div>
                  ))}
                  {chatLoading && <div style={{ alignSelf: "flex-start", background: "var(--surface2)", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", fontSize: 13, color: "var(--text3)", border: "1px solid var(--border)" }}>🤖 Analyzing...</div>}
                </div>
                <div style={{ padding: "14px 16px", borderTop: "1px solid var(--border)", display: "flex", gap: 10 }}>
                  <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendChat()} placeholder="Ask about complaints or priorities..." />
                  <button className="btn" onClick={sendChat} disabled={chatLoading} style={{ padding: "0 20px", background: "#2563eb", color: "#fff", flexShrink: 0, fontSize: 18 }}>↑</button>
                </div>
              </div>
            </div>
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, marginBottom: 14 }}>Suggested Prompts</div>
              {["What are today's most urgent complaints?", "Which area has the most problems?", "How many critical issues are unresolved?", "What should field teams focus on today?", "Give me a weekly action plan"].map(p => (
                <button key={p} className="btn" onClick={() => setChatInput(p)} style={{ display: "block", width: "100%", padding: "10px 14px", marginBottom: 8, background: "#fff", color: "var(--text)", border: "1.5px solid var(--border)", fontSize: 12, textAlign: "left", borderRadius: 10 }}>
                  💬 {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ══ CITIZEN DASHBOARD ══════════════════════════════════════════════════════════
function CitizenDashboard({ user, complaints, onLogout, onAdd, onVote, showToast }) {
  const [tab, setTab] = useState("feed");
  const [modal, setModal] = useState(null);
  const [upvoted, setUpvoted] = useState(new Set());
  const [form, setForm] = useState({ type: "water", description: "", location: "residential", area: user.area || "", reports: 1, days: 1, weatherRisk: false });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const myComplaints = complaints.filter(c => c.citizenUsername === user.username);
  const allPublic = [...complaints].sort((a, b) => b.score - a.score);

  const handleVote = (id) => {
    if (upvoted.has(id)) { showToast("Already upvoted!", "error"); return; }
    setUpvoted(s => new Set([...s, id]));
    onVote(id);
    showToast("👆 Vote registered!");
  };

  const handleSubmit = async () => {
    if (!form.description.trim()) { showToast("Please add a description", "error"); return; }
    setSubmitting(true);
    let aiData = { urgencyTag: "MEDIUM", shortReason: "Needs review", recommendation: "Will be assessed by authorities.", estimatedResolutionHours: 48 };
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 600,
          system: `You are a civic complaint triage AI. Return ONLY valid JSON (no markdown) with: urgencyTag ("CRITICAL"|"HIGH"|"MEDIUM"|"LOW"), shortReason (max 8 words), recommendation (1-2 sentences), estimatedResolutionHours (integer).`,
          messages: [{ role: "user", content: `Type: ${form.type}\nDesc: ${form.description}\nLocation: ${form.location}\nArea: ${form.area}\nDays: ${form.days}` }] }),
      });
      const d = await res.json();
      aiData = JSON.parse((d.content?.[0]?.text || "{}").replace(/```json|```/g, "").trim());
    } catch {}
    const score = calcScore(form);
    const newC = { ...form, id: Date.now(), score, status: score >= 80 ? "escalated" : "pending", votes: 0, submittedBy: user.name, submittedAt: new Date().toISOString(), citizenUsername: user.username, aiUrgency: aiData.urgencyTag, aiReason: aiData.shortReason, aiRec: aiData.recommendation, eta: aiData.estimatedResolutionHours };
    onAdd(newC);
    setForm({ type: "water", description: "", location: "residential", area: user.area || "", reports: 1, days: 1, weatherRisk: false });
    setSubmitting(false); setDone(true);
    showToast(score >= 80 ? "🚨 Critical — auto-escalated to authorities!" : "✅ Complaint submitted successfully!");
    setTimeout(() => { setDone(false); setTab("my-complaints"); }, 2000);
  };

  const previewScore = calcScore(form);
  const previewPri = getPri(previewScore);

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh" }}>
      {/* Citizen Header */}
      <header style={{ background: "#fff", borderBottom: "1px solid var(--border)", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 8px rgba(0,0,0,.05)" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", height: 58, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, background: "linear-gradient(135deg,#16a34a,#22c55e)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🏙️</div>
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, color: "var(--text)", lineHeight: 1 }}>CivicAI <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: "#16a34a", background: "#f0fdf4", padding: "2px 7px", borderRadius: 4, fontWeight: 700 }}>CITIZEN</span></div>
              <div style={{ fontSize: 10, color: "var(--text3)", letterSpacing: .8, fontWeight: 600 }}>COMPLAINT PORTAL</div>
            </div>
          </div>
          <nav style={{ display: "flex", gap: 4 }}>
            {[["feed","🏘️","Community Feed"],["submit","➕","File Complaint"],["my-complaints","📋","My Complaints"],["track","📍","Track Status"]].map(([v,i,l]) => (
              <button key={v} className={`nav-tab${tab===v?" active":""}`} style={tab===v?{ background:"#16a34a" }:{}} onClick={() => setTab(v)}>{i} {l}</button>
            ))}
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 8, padding: "6px 12px" }}>
              <span style={{ fontSize: 16 }}>{user.avatar}</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#16a34a" }}>{user.name}</div>
                <div style={{ fontSize: 10, color: "#78909c" }}>{user.area}</div>
              </div>
            </div>
            <button className="btn" onClick={onLogout} style={{ padding: "7px 14px", fontSize: 12, background: "var(--surface2)", color: "var(--text2)", border: "1.5px solid var(--border)" }}>Logout</button>
          </div>
        </div>
      </header>

      {modal && <ComplaintModal c={modal} onClose={() => setModal(null)} onVote={handleVote} upvoted={upvoted} isAdmin={false} />}

      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "24px" }}>

        {/* ── Community Feed ── */}
        {tab === "feed" && (
          <div>
            <div className="anim" style={{ background: "linear-gradient(135deg,#14532d,#16a34a)", borderRadius: 18, padding: "22px 28px", marginBottom: 24, color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 22 }}>Welcome, {user.name.split(" ")[0]}! 👋</div>
                <div style={{ fontSize: 13, opacity: .85, marginTop: 6 }}>Your voice matters. Vote on issues affecting your community.</div>
              </div>
              <div style={{ display: "flex", gap: 20, textAlign: "center" }}>
                <div><div style={{ fontSize: 28, fontWeight: 800 }}>{myComplaints.length}</div><div style={{ fontSize: 11, opacity: .7 }}>My Complaints</div></div>
                <div><div style={{ fontSize: 28, fontWeight: 800 }}>{complaints.filter(c => c.status === "resolved").length}</div><div style={{ fontSize: 11, opacity: .7 }}>Resolved</div></div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 20 }}>
              <div>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, marginBottom: 16 }}>📣 Community Complaints</div>
                {allPublic.map(c => {
                  const pri = getPri(c.score); const st = STATUS_CFG[c.status];
                  return (
                    <div key={c.id} className="complaint-row" style={{ marginBottom: 10 }} onClick={() => setModal(c)}>
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: pri.ring, borderRadius: "4px 0 0 4px" }} />
                      <div style={{ display: "flex", gap: 14, paddingLeft: 10 }}>
                        <div style={{ fontSize: 26 }}>{ICONS[c.type]}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 5, lineHeight: 1.4 }}>{c.description}</div>
                          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                            <span style={{ fontSize: 12, color: "var(--text2)" }}>📍 {c.area}</span>
                            <span className="pill" style={{ background: pri.bg, color: pri.color }}>{pri.label}</span>
                            <span className="pill" style={{ background: st.bg, color: st.color }}>{st.icon} {st.label}</span>
                            {c.citizenUsername === user.username && <span className="pill" style={{ background: "#eff6ff", color: "#2563eb" }}>✏️ Mine</span>}
                          </div>
                        </div>
                        <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
                          <ScoreRing score={c.score} size={46} />
                          <button className="btn" onClick={e => { e.stopPropagation(); handleVote(c.id); }}
                            style={{ padding: "5px 12px", fontSize: 12, background: upvoted.has(c.id) ? "#eff6ff" : "var(--surface2)", color: upvoted.has(c.id) ? "#2563eb" : "var(--text2)", border: `1.5px solid ${upvoted.has(c.id) ? "#bfdbfe" : "var(--border)"}` }}>
                            👆 {c.votes}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <div className="card" style={{ padding: 20, marginBottom: 14 }}>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 14 }}>📊 City Status</div>
                  {[
                    { l: "Open Issues", v: complaints.filter(c => c.status !== "resolved").length, c: "#e65100" },
                    { l: "In Progress", v: complaints.filter(c => c.status === "in-progress").length, c: "#1565c0" },
                    { l: "Resolved", v: complaints.filter(c => c.status === "resolved").length, c: "#16a34a" },
                  ].map(s => (
                    <div key={s.l} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                      <span style={{ fontSize: 13, color: "var(--text2)" }}>{s.l}</span>
                      <span style={{ fontSize: 16, fontWeight: 800, color: s.c }}>{s.v}</span>
                    </div>
                  ))}
                </div>
                <div className="card" style={{ padding: 20 }}>
                  <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 17, marginBottom: 14 }}>🔥 Trending Issues</div>
                  {complaints.sort((a, b) => b.votes - a.votes).slice(0, 4).map((c, i) => (
                    <div key={c.id} onClick={() => setModal(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: i < 3 ? "1px solid var(--border)" : "none", cursor: "pointer" }}>
                      <span style={{ fontSize: 18 }}>{ICONS[c.type]}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.description}</div>
                        <div style={{ fontSize: 11, color: "var(--text3)" }}>👆 {c.votes} votes · {c.area}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Submit Complaint ── */}
        {tab === "submit" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 24 }}>
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, marginBottom: 6 }}>File a New Complaint</div>
              <div style={{ fontSize: 14, color: "var(--text2)", marginBottom: 20 }}>AI will analyze your complaint and auto-assign a priority score.</div>
              <div className="card" style={{ padding: 26 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
                  <div>
                    <label style={{ fontSize: 11, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 6 }}>ISSUE TYPE</label>
                    <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                      {Object.keys(SEVERITY).map(t => <option key={t} value={t}>{ICONS[t]} {t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 6 }}>LOCATION TYPE</label>
                    <select value={form.location} onChange={e => setForm({ ...form, location: e.target.value })}>
                      {Object.keys(LOC_W).map(l => <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ fontSize: 11, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 6 }}>AREA / SECTOR</label>
                  <input value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} placeholder="e.g. Sector 5, Market Road" />
                </div>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ fontSize: 11, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 6 }}>DESCRIPTION <span style={{ color: "#dc2626" }}>*</span></label>
                  <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={4} placeholder="Describe the issue clearly — exact location, impact on people, how long it's been there..." style={{ resize: "vertical" }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 20 }}>
                  <div>
                    <label style={{ fontSize: 11, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 6 }}>REPORTS FILED</label>
                    <input type="number" min="1" max="100" value={form.reports} onChange={e => setForm({ ...form, reports: +e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 6 }}>DAYS SINCE ISSUE</label>
                    <input type="number" min="0" max="60" value={form.days} onChange={e => setForm({ ...form, days: +e.target.value })} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "var(--text2)", fontWeight: 700, letterSpacing: .5, display: "block", marginBottom: 6 }}>WEATHER RISK?</label>
                    <select value={form.weatherRisk ? "yes" : "no"} onChange={e => setForm({ ...form, weatherRisk: e.target.value === "yes" })}>
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </div>
                </div>
                <button className="btn" onClick={handleSubmit} disabled={submitting || done}
                  style={{ width: "100%", padding: 14, fontSize: 15, background: done ? "#f0fdf4" : "linear-gradient(135deg,#15803d,#16a34a)", color: done ? "#16a34a" : "#fff", border: done ? "1.5px solid #bbf7d0" : "none", boxShadow: done ? "none" : "0 4px 16px rgba(22,163,74,.3)" }}>
                  {submitting ? "🤖 AI is analyzing..." : done ? "✅ Submitted! Redirecting..." : "🚀 Submit Complaint"}
                </button>
              </div>
            </div>

            {/* Score Preview */}
            <div>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, marginBottom: 14 }}>Live Score Preview</div>
              <div className="card" style={{ padding: 22, marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
                  <ScoreRing score={previewScore} size={68} />
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 700, letterSpacing: .5 }}>PRIORITY ESTIMATE</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: previewPri.color, marginTop: 2 }}>{previewPri.label}</div>
                    <div style={{ fontSize: 11, color: "var(--text3)" }}>Score: {previewScore}/100</div>
                  </div>
                </div>
                <div className="progress-bar" style={{ marginBottom: 10 }}>
                  <div className="progress-fill" style={{ width: `${previewScore}%`, background: `linear-gradient(90deg,${previewPri.accent}88,${previewPri.accent})` }} />
                </div>
              </div>
              <div className="card" style={{ padding: 20 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Score Factors</div>
                {[
                  { l: "Issue Severity", v: SEVERITY[form.type] || 10, max: 40 },
                  { l: "No. of Reports", v: Math.min((form.reports || 1) * 3.5, 20), max: 20 },
                  { l: "Location Impact", v: LOC_W[form.location] || 8, max: 20 },
                  { l: "Age of Issue", v: Math.min((form.days || 0) * 4, 20), max: 20 },
                  { l: "Weather Risk", v: form.weatherRisk ? 10 : 0, max: 10 },
                ].map(row => (
                  <div key={row.l} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontSize: 12, color: "var(--text2)" }}>{row.l}</span>
                      <span style={{ fontSize: 12, fontFamily: "JetBrains Mono,monospace", fontWeight: 700 }}>{Math.round(row.v)}/{row.max}</span>
                    </div>
                    <div className="progress-bar"><div className="progress-fill" style={{ width: `${(row.v / row.max) * 100}%`, background: "#16a34a" }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── My Complaints ── */}
        {tab === "my-complaints" && (
          <div>
            <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, marginBottom: 20 }}>My Complaints</div>
            {myComplaints.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px", background: "#fff", borderRadius: 16, border: "1.5px dashed var(--border)" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
                <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>No complaints yet</div>
                <div style={{ fontSize: 14, color: "var(--text2)", marginBottom: 20 }}>File your first complaint to help improve your area.</div>
                <button className="btn" onClick={() => setTab("submit")} style={{ padding: "12px 24px", background: "#16a34a", color: "#fff", fontSize: 14 }}>+ File a Complaint</button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {myComplaints.map(c => {
                  const pri = getPri(c.score); const st = STATUS_CFG[c.status];
                  return (
                    <div key={c.id} className="card card-hover" style={{ padding: 20, cursor: "pointer" }} onClick={() => setModal(c)}>
                      <div style={{ display: "flex", gap: 14 }}>
                        <div style={{ fontSize: 28 }}>{ICONS[c.type]}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6, lineHeight: 1.4 }}>{c.description}</div>
                          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                            <span style={{ fontSize: 12, color: "var(--text2)" }}>📍 {c.area}</span>
                            <span className="pill" style={{ background: st.bg, color: st.color }}>{st.icon} {st.label}</span>
                            <span className="pill" style={{ background: pri.bg, color: pri.color }}>{pri.label}</span>
                            <span style={{ fontSize: 12, color: "var(--text3)" }}>🗓 {new Date(c.submittedAt).toLocaleDateString("en-IN")}</span>
                          </div>
                          {c.aiRec && (
                            <div style={{ fontSize: 12, background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "8px 12px", color: "#92400e" }}>
                              🤖 <strong>AI Note:</strong> {c.aiRec}
                            </div>
                          )}
                        </div>
                        <div style={{ flexShrink: 0, textAlign: "right" }}>
                          <ScoreRing score={c.score} size={52} />
                          {c.eta && <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 6 }}>⏱ ETA: {c.eta}h</div>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Track Status ── */}
        {tab === "track" && (
          <div>
            <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, marginBottom: 6 }}>Track Status</div>
            <div style={{ fontSize: 14, color: "var(--text2)", marginBottom: 24 }}>Live status updates on all active complaints in your city.</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 24 }}>
              {Object.entries(STATUS_CFG).map(([s, cfg]) => {
                const cnt = complaints.filter(c => c.status === s).length;
                return (
                  <div className="stat-card" key={s} style={{ background: cfg.bg, border: `1px solid ${cfg.color}22` }}>
                    <div style={{ fontSize: 24 }}>{cfg.icon}</div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: cfg.color, marginTop: 8, lineHeight: 1 }}>{cnt}</div>
                    <div style={{ fontSize: 12, color: cfg.color, fontWeight: 700, marginTop: 4 }}>{cfg.label}</div>
                  </div>
                );
              })}
            </div>

            {/* Timeline for my complaints */}
            <div className="card" style={{ padding: 24 }}>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 18, marginBottom: 20 }}>📍 Your Complaint Timeline</div>
              {myComplaints.length === 0 ? (
                <div style={{ textAlign: "center", padding: "30px", color: "var(--text3)" }}>No complaints to track yet.</div>
              ) : myComplaints.map((c, i) => {
                const st = STATUS_CFG[c.status];
                const pri = getPri(c.score);
                const steps = ["pending", "in-progress", "resolved"];
                const currentStep = steps.indexOf(c.status === "escalated" ? "in-progress" : c.status);
                return (
                  <div key={c.id} style={{ marginBottom: i < myComplaints.length - 1 ? 28 : 0 }}>
                    <div style={{ display: "flex", gap: 14, marginBottom: 12 }}>
                      <div style={{ fontSize: 22 }}>{ICONS[c.type]}</div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{c.description.slice(0, 70)}...</div>
                        <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>Filed {new Date(c.submittedAt).toLocaleDateString("en-IN")} · Score: {c.score}</div>
                      </div>
                      <span className="pill" style={{ background: st.bg, color: st.color, marginLeft: "auto", height: "fit-content", flexShrink: 0 }}>{st.icon} {st.label}</span>
                    </div>
                    {/* Progress Steps */}
                    <div style={{ display: "flex", alignItems: "center", gap: 0, paddingLeft: 36 }}>
                      {["Filed", "In Progress", "Resolved"].map((step, si) => (
                        <div key={step} style={{ display: "flex", alignItems: "center", flex: si < 2 ? 1 : "none" }}>
                          <div style={{ width: 28, height: 28, borderRadius: "50%", background: si <= currentStep ? pri.ring : "var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: si <= currentStep ? "#fff" : "var(--text3)", fontWeight: 700, flexShrink: 0, boxShadow: si === currentStep ? `0 0 0 4px ${pri.ring}22` : "none" }}>
                            {si < currentStep ? "✓" : si + 1}
                          </div>
                          <div style={{ flex: 1, height: 3, background: si < currentStep ? pri.ring : "var(--border)", margin: "0 4px" }} />
                          {si === 2 && <div style={{ width: 28, height: 28, borderRadius: "50%", background: currentStep >= 2 ? pri.ring : "var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: currentStep >= 2 ? "#fff" : "var(--text3)", fontWeight: 700 }}>✓</div>}
                        </div>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 0, paddingLeft: 36, marginTop: 6 }}>
                      {["Filed","In Progress","Resolved"].map((step, si) => (
                        <div key={step} style={{ flex: si < 2 ? 1 : "none", fontSize: 10, color: si <= currentStep ? "var(--text2)" : "var(--text3)", fontWeight: si === currentStep ? 700 : 400, paddingRight: 8 }}>{step}</div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ── Shared Components ─────────────────────────────────────────────────────────
function ScoreRing({ score, size }) {
  const pri = getPri(score);
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={pri.bg} strokeWidth={size < 52 ? 4 : 5} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={pri.ring} strokeWidth={size < 52 ? 4 : 5} strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size < 52 ? 11 : 14, fontWeight: 800, color: pri.color, fontFamily: "JetBrains Mono,monospace" }}>{score}</div>
    </div>
  );
}

function ComplaintModal({ c, onClose, onStatus, onVote, upvoted, isAdmin }) {
  const pri = getPri(c.score); const st = STATUS_CFG[c.status];
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div style={{ padding: "22px 26px 18px", borderBottom: "1px solid var(--border)", background: pri.bg, borderRadius: "20px 20px 0 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ fontSize: 34 }}>{ICONS[c.type]}</div>
              <div>
                <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 20 }}>{c.type.charAt(0).toUpperCase() + c.type.slice(1)} Issue</div>
                <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 2 }}>#{c.id} · {c.area} · {new Date(c.submittedAt).toLocaleDateString("en-IN")}</div>
                {c.submittedBy && <div style={{ fontSize: 11, color: "var(--text2)", marginTop: 2 }}>👤 {c.submittedBy}</div>}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <ScoreRing score={c.score} size={56} />
              <button onClick={onClose} style={{ border: "none", background: "rgba(0,0,0,.06)", width: 32, height: 32, borderRadius: "50%", cursor: "pointer", fontSize: 16, color: "var(--text2)" }}>✕</button>
            </div>
          </div>
        </div>
        <div style={{ padding: "22px 26px" }}>
          <div style={{ fontSize: 14, lineHeight: 1.7, color: "var(--text)", background: "var(--surface2)", padding: "14px 16px", borderRadius: 10, marginBottom: 18, border: "1px solid var(--border)" }}>{c.description}</div>
          {c.aiUrgency && (
            <div style={{ background: "#fffbeb", border: "1.5px solid #fde68a", borderRadius: 12, padding: "14px 16px", marginBottom: 18 }}>
              <div style={{ fontSize: 11, color: "#92400e", fontWeight: 700, letterSpacing: .5, marginBottom: 8 }}>🤖 AI ANALYSIS</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                <span className="pill" style={{ background: pri.bg, color: pri.color }}>{c.aiUrgency}</span>
                <span style={{ fontSize: 13, color: "#78350f", fontWeight: 600 }}>{c.aiReason}</span>
              </div>
              {c.aiRec && <div style={{ fontSize: 13, color: "#92400e", lineHeight: 1.6 }}>📋 {c.aiRec}</div>}
              {c.eta && <div style={{ fontSize: 12, color: "#1565c0", marginTop: 8, fontWeight: 600 }}>⏱ ETA: {c.eta} hours</div>}
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
            {[["Location", c.location], ["Reports", c.reports], ["Days Old", c.days], ["Votes", c.votes], ["Weather Risk", c.weatherRisk ? "Yes ⚠️" : "No"], ["Priority", pri.label]].map(([k, v]) => (
              <div key={k} style={{ background: "var(--surface2)", borderRadius: 10, padding: "10px 14px", border: "1px solid var(--border)" }}>
                <div style={{ fontSize: 10, color: "var(--text3)", fontWeight: 700, letterSpacing: .5, marginBottom: 4 }}>{k.toUpperCase()}</div>
                <div style={{ fontSize: 13, fontWeight: 600, textTransform: "capitalize" }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            {!isAdmin && (
              <button className="btn" onClick={() => onVote?.(c.id)}
                style={{ padding: "10px 18px", fontSize: 13, background: upvoted?.has(c.id) ? "#eff6ff" : "var(--surface2)", color: upvoted?.has(c.id) ? "#2563eb" : "var(--text2)", border: `1.5px solid ${upvoted?.has(c.id) ? "#bfdbfe" : "var(--border)"}` }}>
                👆 Upvote ({c.votes})
              </button>
            )}
            {isAdmin && onStatus && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {Object.entries(STATUS_CFG).map(([s, cfg]) => (
                  <button key={s} className="btn" onClick={() => onStatus(c.id, s)}
                    style={{ padding: "8px 12px", fontSize: 12, background: c.status === s ? cfg.bg : "var(--surface2)", color: c.status === s ? cfg.color : "var(--text2)", border: `1.5px solid ${c.status === s ? cfg.color + "44" : "var(--border)"}` }}>
                    {cfg.icon} {cfg.label}
                  </button>
                ))}
              </div>
            )}
            <span className="pill" style={{ background: st.bg, color: st.color, marginLeft: "auto" }}>{st.icon} {st.label}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
