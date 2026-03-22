import { useState, useEffect, useRef } from "react";

const SEVERITY_MAP = {
  water: 40,
  road: 35,
  electricity: 30,
  garbage: 20,
  other: 15,
};

const LOCATION_WEIGHT = {
  "main road": 20,
  hospital: 20,
  school: 18,
  market: 15,
  residential: 10,
  "side street": 5,
};

function calcPriority(complaint) {
  const severity = SEVERITY_MAP[complaint.type] || 15;
  const reports = Math.min(complaint.reports * 4, 20);
  const locW = LOCATION_WEIGHT[complaint.location] || 8;
  const days = Math.min(complaint.days * 5, 20);
  return Math.min(100, severity + reports + locW + days);
}

function getPriorityLabel(score) {
  if (score >= 80) return { label: "Critical", color: "#ff3b3b", bg: "#ff3b3b22", dot: "#ff3b3b" };
  if (score >= 60) return { label: "High", color: "#ff8c00", bg: "#ff8c0022", dot: "#ff8c00" };
  if (score >= 40) return { label: "Medium", color: "#f0c040", bg: "#f0c04022", dot: "#f0c040" };
  return { label: "Low", color: "#2ecc71", bg: "#2ecc7122", dot: "#2ecc71" };
}

const ISSUE_ICONS = {
  water: "💧",
  road: "🛣️",
  electricity: "⚡",
  garbage: "🗑️",
  other: "📋",
};

const STATUS_CONFIG = {
  pending: { label: "Pending", color: "#888", bg: "#88888820" },
  "in-progress": { label: "In Progress", color: "#4a9eff", bg: "#4a9eff20" },
  resolved: { label: "Resolved", color: "#2ecc71", bg: "#2ecc7120" },
};

const SAMPLE_COMPLAINTS = [
  {
    id: 1,
    type: "water",
    description: "Major water pipe burst near main hospital gate. Road flooding and people cannot access emergency.",
    location: "hospital",
    reports: 12,
    days: 1,
    status: "pending",
    submittedAt: "2026-03-21T09:15:00",
    aiUrgency: "CRITICAL - Hospital access blocked",
  },
  {
    id: 2,
    type: "electricity",
    description: "Power outage in entire sector for 2 days. No street lights at night causing accidents.",
    location: "main road",
    reports: 8,
    days: 2,
    status: "in-progress",
    submittedAt: "2026-03-20T14:30:00",
    aiUrgency: "HIGH - Safety risk at night",
  },
  {
    id: 3,
    type: "road",
    description: "Large pothole near school causing accidents. Children in danger every morning.",
    location: "school",
    reports: 6,
    days: 5,
    status: "pending",
    submittedAt: "2026-03-17T08:00:00",
    aiUrgency: "HIGH - Child safety risk",
  },
  {
    id: 4,
    type: "garbage",
    description: "Garbage pile overflowing for 3 days in market area. Stench and hygiene concern.",
    location: "market",
    reports: 4,
    days: 3,
    status: "pending",
    submittedAt: "2026-03-19T11:00:00",
    aiUrgency: "MEDIUM - Hygiene issue",
  },
  {
    id: 5,
    type: "road",
    description: "Broken sidewalk tiles near residential colony.",
    location: "residential",
    reports: 2,
    days: 7,
    status: "pending",
    submittedAt: "2026-03-15T16:00:00",
    aiUrgency: "LOW - Minor inconvenience",
  },
];

export default function App() {
  const [view, setView] = useState("dashboard");
  const [complaints, setComplaints] = useState(
    SAMPLE_COMPLAINTS.map((c) => ({ ...c, score: calcPriority(c) })).sort((a, b) => b.score - a.score)
  );
  const [form, setForm] = useState({
    type: "water",
    description: "",
    location: "residential",
    reports: 1,
    days: 1,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [notification, setNotification] = useState(null);

  const showNotification = (msg, type = "success") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  const analyzeWithAI = async (complaint) => {
    setAiLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: `You are a civic complaint triage AI for a smart city management system. 
Analyze complaints and return ONLY a JSON object with these fields:
- urgencyTag: one of "CRITICAL", "HIGH", "MEDIUM", "LOW"
- shortReason: max 8 words explaining urgency
- recommendation: 1-2 sentences on what authorities should do
- estimatedResolutionHours: realistic integer
Do not include any markdown or extra text.`,
          messages: [
            {
              role: "user",
              content: `Complaint Type: ${complaint.type}
Description: ${complaint.description}
Location Type: ${complaint.location}
Reports Filed: ${complaint.reports}
Days Since Filed: ${complaint.days}

Analyze urgency and return JSON only.`,
            },
          ],
        }),
      });
      const data = await res.json();
      const text = data.content?.[0]?.text || "{}";
      const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
      return parsed;
    } catch (e) {
      return { urgencyTag: "MEDIUM", shortReason: "Unable to analyze", recommendation: "Please review manually.", estimatedResolutionHours: 48 };
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!form.description.trim()) {
      showNotification("Please provide a description", "error");
      return;
    }
    setSubmitting(true);
    const aiResult = await analyzeWithAI(form);
    const score = calcPriority(form);
    const newComplaint = {
      ...form,
      id: Date.now(),
      score,
      status: "pending",
      submittedAt: new Date().toISOString(),
      aiUrgency: `${aiResult.urgencyTag} - ${aiResult.shortReason}`,
      aiRecommendation: aiResult.recommendation,
      estimatedResolutionHours: aiResult.estimatedResolutionHours,
    };
    setComplaints((prev) => [...prev, newComplaint].sort((a, b) => b.score - a.score));
    setForm({ type: "water", description: "", location: "residential", reports: 1, days: 1 });
    setSubmitting(false);
    setSubmitted(true);
    showNotification(score >= 80 ? "🚨 Critical complaint filed & escalated!" : "✅ Complaint submitted successfully!");
    setTimeout(() => { setSubmitted(false); setView("dashboard"); }, 2000);
  };

  const updateStatus = (id, status) => {
    setComplaints((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
    showNotification(`Status updated to "${STATUS_CONFIG[status].label}"`);
    if (selectedComplaint?.id === id) setSelectedComplaint((p) => ({ ...p, status }));
  };

  const filtered = complaints.filter((c) => {
    if (filterType !== "all" && c.type !== filterType) return false;
    if (filterStatus !== "all" && c.status !== filterStatus) return false;
    return true;
  });

  const stats = {
    total: complaints.length,
    critical: complaints.filter((c) => c.score >= 80).length,
    inProgress: complaints.filter((c) => c.status === "in-progress").length,
    resolved: complaints.filter((c) => c.status === "resolved").length,
  };

  return (
    <div style={{ fontFamily: "'IBM Plex Mono', 'Courier New', monospace", background: "#0a0c10", minHeight: "100vh", color: "#c9d1d9" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: #0a0c10; } ::-webkit-scrollbar-thumb { background: #30363d; border-radius: 2px; }
        .btn { cursor: pointer; border: none; border-radius: 6px; font-family: 'IBM Plex Mono', monospace; font-weight: 600; transition: all 0.15s; }
        .btn:hover { transform: translateY(-1px); filter: brightness(1.1); }
        .btn:active { transform: translateY(0); }
        .card { background: #0d1117; border: 1px solid #21262d; border-radius: 12px; transition: border-color 0.2s; }
        .card:hover { border-color: #30363d; }
        input, select, textarea { background: #161b22; border: 1px solid #30363d; color: #c9d1d9; border-radius: 8px; font-family: 'IBM Plex Mono', monospace; padding: 10px 14px; width: 100%; outline: none; transition: border-color 0.2s; }
        input:focus, select:focus, textarea:focus { border-color: #4a9eff; }
        select option { background: #161b22; }
        @keyframes slideIn { from { transform: translateY(-20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        .nav-btn { background: transparent; border: 1px solid transparent; color: #8b949e; padding: 8px 18px; border-radius: 8px; cursor: pointer; font-family: 'IBM Plex Mono', monospace; font-size: 13px; font-weight: 600; letter-spacing: 0.5px; transition: all 0.2s; }
        .nav-btn.active { background: #161b22; border-color: #30363d; color: #e6edf3; }
        .nav-btn:hover:not(.active) { color: #c9d1d9; background: #161b2240; }
        .stat-card { background: #0d1117; border: 1px solid #21262d; border-radius: 10px; padding: 20px; }
        .badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; }
        .complaint-row { background: #0d1117; border: 1px solid #21262d; border-radius: 10px; padding: 16px; cursor: pointer; transition: all 0.2s; }
        .complaint-row:hover { border-color: #4a9eff44; background: #0d111799; transform: translateX(2px); }
        .modal-overlay { position: fixed; inset: 0; background: #000000cc; backdrop-filter: blur(4px); z-index: 100; display: flex; align-items: center; justify-content: center; padding: 20px; }
        .modal { background: #0d1117; border: 1px solid #30363d; border-radius: 16px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; animation: slideIn 0.2s ease; }
        .form-label { font-size: 12px; color: #8b949e; margin-bottom: 6px; display: block; text-transform: uppercase; letter-spacing: 0.8px; }
        .score-ring { position: relative; display: inline-flex; align-items: center; justify-content: center; }
        .notif { position: fixed; top: 20px; right: 20px; z-index: 200; padding: 14px 20px; border-radius: 10px; font-size: 13px; font-weight: 600; animation: slideIn 0.2s ease; max-width: 300px; }
        .priority-bar { height: 6px; border-radius: 3px; transition: width 0.8s ease; }
        .top-5-item { padding: 12px 16px; border-radius: 8px; border: 1px solid #21262d; display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
      `}</style>

      {/* Notification */}
      {notification && (
        <div className="notif" style={{ background: notification.type === "error" ? "#ff3b3b22" : "#2ecc7122", border: `1px solid ${notification.type === "error" ? "#ff3b3b44" : "#2ecc7144"}`, color: notification.type === "error" ? "#ff3b3b" : "#2ecc71" }}>
          {notification.msg}
        </div>
      )}

      {/* Modal Detail */}
      {selectedComplaint && (
        <div className="modal-overlay" onClick={() => setSelectedComplaint(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: "24px", borderBottom: "1px solid #21262d" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontSize: "24px", marginBottom: "4px" }}>{ISSUE_ICONS[selectedComplaint.type]}</div>
                  <div style={{ fontSize: "16px", fontWeight: "700", color: "#e6edf3", textTransform: "capitalize" }}>{selectedComplaint.type} Issue</div>
                  <div style={{ fontSize: "11px", color: "#8b949e", marginTop: "4px" }}>ID #{selectedComplaint.id} · {new Date(selectedComplaint.submittedAt).toLocaleDateString()}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <ScoreRing score={selectedComplaint.score} size={60} />
                </div>
              </div>
            </div>
            <div style={{ padding: "24px" }}>
              <div style={{ marginBottom: "20px" }}>
                <div className="form-label">Description</div>
                <div style={{ fontSize: "14px", lineHeight: "1.6", color: "#c9d1d9", background: "#161b22", padding: "12px", borderRadius: "8px", border: "1px solid #21262d" }}>{selectedComplaint.description}</div>
              </div>
              {selectedComplaint.aiUrgency && (
                <div style={{ marginBottom: "20px", background: "#ff8c0015", border: "1px solid #ff8c0030", borderRadius: "8px", padding: "14px" }}>
                  <div style={{ fontSize: "11px", color: "#ff8c00", fontWeight: "700", marginBottom: "6px", letterSpacing: "0.8px" }}>🤖 AI ANALYSIS</div>
                  <div style={{ fontSize: "13px", color: "#c9d1d9", fontWeight: "600" }}>{selectedComplaint.aiUrgency}</div>
                  {selectedComplaint.aiRecommendation && <div style={{ fontSize: "12px", color: "#8b949e", marginTop: "8px", lineHeight: "1.5" }}>{selectedComplaint.aiRecommendation}</div>}
                  {selectedComplaint.estimatedResolutionHours && <div style={{ fontSize: "11px", color: "#4a9eff", marginTop: "8px" }}>⏱ Estimated Resolution: {selectedComplaint.estimatedResolutionHours}h</div>}
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
                {[["Location", selectedComplaint.location], ["Reports", selectedComplaint.reports + " filed"], ["Duration", selectedComplaint.days + " day(s)"], ["Priority", getPriorityLabel(selectedComplaint.score).label]].map(([k, v]) => (
                  <div key={k} style={{ background: "#161b22", borderRadius: "8px", padding: "12px", border: "1px solid #21262d" }}>
                    <div style={{ fontSize: "10px", color: "#8b949e", letterSpacing: "0.8px", marginBottom: "4px" }}>{k.toUpperCase()}</div>
                    <div style={{ fontSize: "13px", fontWeight: "600", color: "#e6edf3", textTransform: "capitalize" }}>{v}</div>
                  </div>
                ))}
              </div>
              <div>
                <div className="form-label">Update Status</div>
                <div style={{ display: "flex", gap: "8px" }}>
                  {Object.entries(STATUS_CONFIG).map(([s, cfg]) => (
                    <button key={s} className="btn" onClick={() => updateStatus(selectedComplaint.id, s)} style={{ padding: "8px 14px", fontSize: "12px", background: selectedComplaint.status === s ? cfg.bg : "#161b22", color: selectedComplaint.status === s ? cfg.color : "#8b949e", border: `1px solid ${selectedComplaint.status === s ? cfg.color + "44" : "#30363d"}` }}>
                      {cfg.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ borderBottom: "1px solid #21262d", padding: "0 24px", background: "#0d1117" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: "58px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #4a9eff, #7c3aed)", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px" }}>🏙️</div>
            <div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: "#e6edf3", letterSpacing: "0.3px" }}>CivicAI</div>
              <div style={{ fontSize: "10px", color: "#8b949e", letterSpacing: "0.5px" }}>SMART COMPLAINT SYSTEM</div>
            </div>
          </div>
          <nav style={{ display: "flex", gap: "4px" }}>
            {[["dashboard", "📊 Dashboard"], ["submit", "➕ Submit"], ["analytics", "📈 Analytics"]].map(([v, l]) => (
              <button key={v} className={`nav-btn ${view === v ? "active" : ""}`} onClick={() => setView(v)}>{l}</button>
            ))}
          </nav>
        </div>
      </div>

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "28px 24px" }}>

        {/* DASHBOARD */}
        {view === "dashboard" && (
          <div>
            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "28px" }}>
              {[
                { label: "Total Complaints", value: stats.total, color: "#4a9eff", icon: "📋" },
                { label: "Critical Issues", value: stats.critical, color: "#ff3b3b", icon: "🚨" },
                { label: "In Progress", value: stats.inProgress, color: "#ff8c00", icon: "⚙️" },
                { label: "Resolved", value: stats.resolved, color: "#2ecc71", icon: "✅" },
              ].map((s) => (
                <div className="stat-card" key={s.label}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontSize: "11px", color: "#8b949e", letterSpacing: "0.8px", marginBottom: "8px" }}>{s.label.toUpperCase()}</div>
                      <div style={{ fontSize: "32px", fontWeight: "700", color: s.color, lineHeight: 1 }}>{s.value}</div>
                    </div>
                    <div style={{ fontSize: "22px" }}>{s.icon}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "20px" }}>
              {/* Main List */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <div style={{ fontSize: "14px", fontWeight: "700", color: "#e6edf3" }}>Complaint Queue <span style={{ color: "#8b949e", fontWeight: "400" }}>({filtered.length})</span></div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <select value={filterType} onChange={(e) => setFilterType(e.target.value)} style={{ fontSize: "12px", padding: "6px 10px", width: "auto" }}>
                      <option value="all">All Types</option>
                      {Object.keys(SEVERITY_MAP).map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} style={{ fontSize: "12px", padding: "6px 10px", width: "auto" }}>
                      <option value="all">All Status</option>
                      {Object.entries(STATUS_CONFIG).map(([s, c]) => <option key={s} value={s}>{c.label}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {filtered.map((c, i) => {
                    const pr = getPriorityLabel(c.score);
                    const st = STATUS_CONFIG[c.status];
                    return (
                      <div key={c.id} className="complaint-row" onClick={() => setSelectedComplaint(c)}>
                        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                          <div style={{ fontSize: "11px", color: "#8b949e", width: "18px", textAlign: "center", fontWeight: "700" }}>#{i + 1}</div>
                          <div style={{ fontSize: "22px" }}>{ISSUE_ICONS[c.type]}</div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: "13px", color: "#e6edf3", fontWeight: "600", marginBottom: "4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.description}</div>
                            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                              <span style={{ fontSize: "11px", color: "#8b949e", textTransform: "capitalize" }}>📍 {c.location}</span>
                              <span style={{ fontSize: "11px", color: "#8b949e" }}>👥 {c.reports} reports</span>
                              <span style={{ fontSize: "11px", color: "#8b949e" }}>📅 {c.days}d ago</span>
                            </div>
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
                            <span className="badge" style={{ background: pr.bg, color: pr.color, border: `1px solid ${pr.color}33` }}>{pr.label}</span>
                            <span className="badge" style={{ background: st.bg, color: st.color, border: `1px solid ${st.color}33` }}>{st.label}</span>
                          </div>
                          <div style={{ width: "44px", textAlign: "right" }}>
                            <ScoreRing score={c.score} size={44} />
                          </div>
                        </div>
                        <div style={{ marginTop: "10px", paddingLeft: "54px" }}>
                          <div style={{ height: "4px", background: "#21262d", borderRadius: "2px", overflow: "hidden" }}>
                            <div className="priority-bar" style={{ width: `${c.score}%`, background: `linear-gradient(90deg, ${pr.dot}88, ${pr.dot})` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {filtered.length === 0 && (
                    <div style={{ textAlign: "center", padding: "40px", color: "#8b949e", fontSize: "13px" }}>No complaints match the filter</div>
                  )}
                </div>
              </div>

              {/* Top 5 Sidebar */}
              <div>
                <div style={{ fontSize: "14px", fontWeight: "700", color: "#e6edf3", marginBottom: "16px" }}>🚨 Top 5 Critical Issues</div>
                {complaints.slice(0, 5).map((c, i) => {
                  const pr = getPriorityLabel(c.score);
                  return (
                    <div key={c.id} className="top-5-item" onClick={() => setSelectedComplaint(c)} style={{ cursor: "pointer" }}>
                      <div style={{ fontSize: "18px", fontWeight: "900", color: i < 2 ? "#ff3b3b" : "#ff8c00", width: "24px" }}>{i + 1}</div>
                      <div style={{ fontSize: "18px" }}>{ISSUE_ICONS[c.type]}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "12px", color: "#c9d1d9", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.description}</div>
                        <div style={{ fontSize: "10px", color: pr.color, marginTop: "2px", fontWeight: "700" }}>Score: {c.score} · {pr.label}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SUBMIT */}
        {view === "submit" && (
          <div style={{ maxWidth: "580px", margin: "0 auto" }}>
            <div style={{ marginBottom: "24px" }}>
              <div style={{ fontSize: "22px", fontWeight: "700", color: "#e6edf3", marginBottom: "6px" }}>Submit a Complaint</div>
              <div style={{ fontSize: "13px", color: "#8b949e" }}>AI will analyze and assign a priority score automatically.</div>
            </div>
            <div className="card" style={{ padding: "28px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
                <div>
                  <label className="form-label">Issue Type</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    {Object.keys(SEVERITY_MAP).map((t) => <option key={t} value={t} style={{ textTransform: "capitalize" }}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Location Type</label>
                  <select value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}>
                    {Object.keys(LOCATION_WEIGHT).map((l) => <option key={l} value={l} style={{ textTransform: "capitalize" }}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: "16px" }}>
                <label className="form-label">Description</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} placeholder="Describe the issue in detail. Include specific location, severity, and impact on residents..." style={{ resize: "vertical" }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
                <div>
                  <label className="form-label">Number of Reports</label>
                  <input type="number" min="1" max="50" value={form.reports} onChange={(e) => setForm({ ...form, reports: +e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Days Since Occurred</label>
                  <input type="number" min="0" max="30" value={form.days} onChange={(e) => setForm({ ...form, days: +e.target.value })} />
                </div>
              </div>

              {/* Preview Score */}
              <div style={{ background: "#161b22", border: "1px solid #21262d", borderRadius: "10px", padding: "16px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "16px" }}>
                <ScoreRing score={calcPriority(form)} size={56} />
                <div>
                  <div style={{ fontSize: "11px", color: "#8b949e", letterSpacing: "0.8px" }}>ESTIMATED PRIORITY SCORE</div>
                  <div style={{ fontSize: "20px", fontWeight: "700", color: getPriorityLabel(calcPriority(form)).color, marginTop: "2px" }}>{getPriorityLabel(calcPriority(form)).label}</div>
                  <div style={{ fontSize: "11px", color: "#8b949e", marginTop: "2px" }}>AI will refine this after submission</div>
                </div>
              </div>

              <button className="btn" onClick={handleSubmit} disabled={submitting || submitted} style={{ width: "100%", padding: "14px", fontSize: "14px", background: submitted ? "#2ecc7120" : "linear-gradient(135deg, #4a9eff, #7c3aed)", color: submitted ? "#2ecc71" : "#fff", border: submitted ? "1px solid #2ecc7144" : "none" }}>
                {submitting ? "🤖 Analyzing with AI..." : submitted ? "✅ Complaint Submitted!" : "Submit & Analyze Complaint"}
              </button>
            </div>
          </div>
        )}

        {/* ANALYTICS */}
        {view === "analytics" && (
          <div>
            <div style={{ fontSize: "22px", fontWeight: "700", color: "#e6edf3", marginBottom: "24px" }}>Analytics & Insights</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
              {/* By Type */}
              <div className="card" style={{ padding: "24px" }}>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#e6edf3", marginBottom: "20px" }}>Issues by Type</div>
                {Object.entries(SEVERITY_MAP).map(([type]) => {
                  const count = complaints.filter((c) => c.type === type).length;
                  const pct = complaints.length ? (count / complaints.length) * 100 : 0;
                  return (
                    <div key={type} style={{ marginBottom: "14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                        <span style={{ fontSize: "12px", color: "#c9d1d9", textTransform: "capitalize" }}>{ISSUE_ICONS[type]} {type}</span>
                        <span style={{ fontSize: "12px", color: "#8b949e" }}>{count}</span>
                      </div>
                      <div style={{ height: "6px", background: "#21262d", borderRadius: "3px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg, #4a9eff, #7c3aed)", borderRadius: "3px", transition: "width 0.8s ease" }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* By Priority */}
              <div className="card" style={{ padding: "24px" }}>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#e6edf3", marginBottom: "20px" }}>By Priority Level</div>
                {[["Critical", 80, 100], ["High", 60, 79], ["Medium", 40, 59], ["Low", 0, 39]].map(([label, min, max]) => {
                  const count = complaints.filter((c) => c.score >= min && c.score <= max).length;
                  const pr = getPriorityLabel(min + 1);
                  const pct = complaints.length ? (count / complaints.length) * 100 : 0;
                  return (
                    <div key={label} style={{ marginBottom: "14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                        <span className="badge" style={{ background: pr.bg, color: pr.color, border: `1px solid ${pr.color}33`, fontSize: "11px" }}>{label}</span>
                        <span style={{ fontSize: "12px", color: "#8b949e" }}>{count} ({Math.round(pct)}%)</span>
                      </div>
                      <div style={{ height: "6px", background: "#21262d", borderRadius: "3px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${pct}%`, background: pr.dot, borderRadius: "3px", transition: "width 0.8s ease" }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Resolution Rate */}
              <div className="card" style={{ padding: "24px" }}>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#e6edf3", marginBottom: "20px" }}>Resolution Status</div>
                <div style={{ display: "flex", gap: "16px", justifyContent: "space-around" }}>
                  {Object.entries(STATUS_CONFIG).map(([s, cfg]) => {
                    const count = complaints.filter((c) => c.status === s).length;
                    const pct = complaints.length ? Math.round((count / complaints.length) * 100) : 0;
                    return (
                      <div key={s} style={{ textAlign: "center" }}>
                        <div style={{ fontSize: "36px", fontWeight: "800", color: cfg.color }}>{pct}%</div>
                        <div style={{ fontSize: "11px", color: "#8b949e", marginTop: "4px" }}>{cfg.label}</div>
                        <div style={{ fontSize: "10px", color: "#8b949e" }}>{count} issues</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Location Heatmap */}
              <div className="card" style={{ padding: "24px" }}>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#e6edf3", marginBottom: "20px" }}>Problem Zone Heatmap</div>
                {Object.keys(LOCATION_WEIGHT).map((loc) => {
                  const locComplaints = complaints.filter((c) => c.location === loc);
                  const avgScore = locComplaints.length ? Math.round(locComplaints.reduce((a, c) => a + c.score, 0) / locComplaints.length) : 0;
                  if (!locComplaints.length) return null;
                  const pr = getPriorityLabel(avgScore);
                  return (
                    <div key={loc} style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px", padding: "8px 12px", background: "#161b22", borderRadius: "8px", border: "1px solid #21262d" }}>
                      <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: pr.dot, flexShrink: 0 }} />
                      <div style={{ flex: 1, fontSize: "12px", color: "#c9d1d9", textTransform: "capitalize" }}>{loc}</div>
                      <div style={{ fontSize: "11px", color: "#8b949e" }}>{locComplaints.length} issues</div>
                      <div style={{ fontSize: "11px", color: pr.color, fontWeight: "700" }}>Avg: {avgScore}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ScoreRing({ score, size }) {
  const pr = getPriorityLabel(score);
  const r = (size / 2) - 4;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#21262d" strokeWidth="3" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={pr.dot} strokeWidth="3" strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size < 50 ? "11px" : "14px", fontWeight: "800", color: pr.color }}>{score}</div>
    </div>
  );
}
