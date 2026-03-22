import { useState, useEffect, useRef, useCallback } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const SEVERITY = { water:40, road:35, electricity:30, sanitation:25, garbage:20, noise:12, other:10 };
const LOC_W = { "hospital zone":20, "main road":18, "school zone":18, "market area":15, "residential":10, "industrial":12, "park/public":8 };
const ICONS = { water:"💧", road:"🛣️", electricity:"⚡", sanitation:"🚽", garbage:"🗑️", noise:"📢", other:"📋" };
const TYPE_COLORS = { water:"#2196f3", road:"#ff9800", electricity:"#f59e0b", sanitation:"#9c27b0", garbage:"#16a34a", noise:"#e91e63", other:"#607d8b" };
const FIELD_TEAMS = ["Team Alpha", "Team Beta", "Team Gamma", "Team Delta", "Team Omega"];
const DEPARTMENTS = ["Water Dept", "Roads Dept", "Electricity Dept", "Sanitation Dept", "Parks Dept"];

const STATUS_CFG = {
  pending:      { label:"Pending",     color:"#64748b", bg:"#f1f5f9", icon:"⏳", step:0 },
  "in-progress":{ label:"In Progress", color:"#1d4ed8", bg:"#eff6ff", icon:"⚙️", step:1 },
  escalated:    { label:"Escalated",   color:"#b91c1c", bg:"#fef2f2", icon:"🚨", step:1 },
  resolved:     { label:"Resolved",    color:"#15803d", bg:"#f0fdf4", icon:"✅", step:2 },
  rejected:     { label:"Rejected",    color:"#78716c", bg:"#fafaf9", icon:"❌", step:-1 },
};

const BADGES = [
  { id:"first", label:"First Reporter", icon:"🌟", desc:"Filed your first complaint", condition: n => n >= 1 },
  { id:"active", label:"Active Citizen", icon:"🏆", desc:"Filed 3+ complaints", condition: n => n >= 3 },
  { id:"champion", label:"City Champion", icon:"🥇", desc:"Filed 5+ complaints", condition: n => n >= 5 },
  { id:"voter", label:"Community Voice", icon:"📣", desc:"Earned 10+ upvotes", condition: (n,v) => v >= 10 },
];

function calcScore(c) {
  return Math.min(100, Math.round(
    (SEVERITY[c.type]||10) + Math.min((c.reports||1)*3.5,20) +
    (LOC_W[c.location]||8) + Math.min((c.days||0)*4,20) + (c.weatherRisk?10:0)
  ));
}
function getPri(score) {
  if(score>=80) return {label:"Critical",color:"#dc2626",bg:"#fef2f2",accent:"#ef4444",ring:"#dc2626",text:"#991b1b"};
  if(score>=60) return {label:"High",    color:"#ea580c",bg:"#fff7ed",accent:"#f97316",ring:"#ea580c",text:"#9a3412"};
  if(score>=40) return {label:"Medium",  color:"#ca8a04",bg:"#fefce8",accent:"#eab308",ring:"#ca8a04",text:"#854d0e"};
  return              {label:"Low",      color:"#16a34a",bg:"#f0fdf4",accent:"#22c55e",ring:"#16a34a",text:"#14532d"};
}

// Storage
const SS = {
  get: k => { try { const d=sessionStorage.getItem(k); return d?JSON.parse(d):null; } catch{ return null; } },
  set: (k,v) => { try { sessionStorage.setItem(k,JSON.stringify(v)); } catch{} },
  del: k => { try { sessionStorage.removeItem(k); } catch{} },
};

const INIT_COMPLAINTS = [
  { id:1, type:"water", description:"Major water pipe burst near District Hospital gate. Road flooding — ambulance access blocked.", location:"hospital zone", area:"Sector 5", reports:14, days:1, status:"escalated", votes:32, weatherRisk:true, submittedBy:"Rahul Sharma", submittedAt:"2026-03-21T09:15:00", citizenUsername:"citizen", aiUrgency:"CRITICAL", aiReason:"Ambulance access blocked", aiRec:"Deploy emergency repair crew immediately.", eta:4, assignedTo:"Team Alpha", department:"Water Dept", comments:[{user:"Admin Officer",text:"Team dispatched. ETA 2 hours.",time:"2026-03-21T11:00:00",role:"admin"},{user:"Rahul Sharma",text:"Still not fixed, situation worsening.",time:"2026-03-21T12:00:00",role:"citizen"}], photos:[], rating:null },
  { id:2, type:"electricity", description:"Complete power outage for 2 days — no street lights, multiple road accidents reported.", location:"main road", area:"Sector 12", reports:9, days:2, status:"in-progress", votes:21, weatherRisk:false, submittedBy:"Priya K.", submittedAt:"2026-03-20T14:30:00", citizenUsername:"citizen", aiUrgency:"HIGH", aiReason:"Accident risk after dark", aiRec:"Deploy temporary generator units.", eta:12, assignedTo:"Team Beta", department:"Electricity Dept", comments:[{user:"Admin Officer",text:"Generator being arranged.",time:"2026-03-20T16:00:00",role:"admin"}], photos:[], rating:null },
  { id:3, type:"road", description:"Deep pothole near City School — 3 children injured this week.", location:"school zone", area:"Sector 8", reports:7, days:5, status:"pending", votes:45, weatherRisk:false, submittedBy:"Meera R.", submittedAt:"2026-03-17T08:00:00", citizenUsername:"other", aiUrgency:"HIGH", aiReason:"Child safety risk", aiRec:"Temporary barrier + patching within 24h.", eta:24, assignedTo:null, department:null, comments:[], photos:[], rating:null },
  { id:4, type:"garbage", description:"Garbage overflowing for 4 days in main market. Health dept alerted.", location:"market area", area:"Market Zone", reports:5, days:4, status:"resolved", votes:18, weatherRisk:false, submittedBy:"Rohan S.", submittedAt:"2026-03-18T11:00:00", citizenUsername:"other", aiUrgency:"MEDIUM", aiReason:"Hygiene risk", aiRec:"Emergency clearance + daily collection.", eta:8, assignedTo:"Team Gamma", department:"Sanitation Dept", comments:[{user:"Admin Officer",text:"Issue resolved. Area cleaned.",time:"2026-03-20T10:00:00",role:"admin"}], photos:[], rating:4 },
  { id:5, type:"sanitation", description:"Sewer overflow on residential road causing health hazard.", location:"residential", area:"Sector 3", reports:6, days:3, status:"pending", votes:12, weatherRisk:true, submittedBy:"Anita D.", submittedAt:"2026-03-19T16:00:00", citizenUsername:"other", aiUrgency:"HIGH", aiReason:"Public health hazard", aiRec:"Drain inspection required.", eta:16, assignedTo:null, department:null, comments:[], photos:[], rating:null },
];

const INIT_ANNOUNCEMENTS = [
  { id:1, title:"Scheduled Water Maintenance - Sector 7", body:"Water supply will be interrupted on March 25 from 10am-4pm for pipe maintenance.", type:"maintenance", postedAt:"2026-03-22T08:00:00", postedBy:"Admin Officer" },
  { id:2, title:"New Road Repair Drive Launched", body:"Municipal corporation has launched a city-wide pothole repair drive. All road complaints will be addressed within 48 hours.", type:"update", postedAt:"2026-03-21T10:00:00", postedBy:"Admin Officer" },
];

// ══ ROOT ══════════════════════════════════════════════════════════════════════
export default function App() {
  const [user, setUser] = useState(() => SS.get("civic_user"));
  const [complaints, setComplaints] = useState(() => SS.get("civic_complaints") || INIT_COMPLAINTS.map(c=>({...c,score:calcScore(c)})));
  const [announcements, setAnnouncements] = useState(() => SS.get("civic_announcements") || INIT_ANNOUNCEMENTS);
  const [notifications, setNotifications] = useState(() => SS.get("civic_notifs") || []);
  const [darkMode, setDarkMode] = useState(() => SS.get("civic_dark") || false);
  const [toast, setToast] = useState(null);
  const [globalSearch, setGlobalSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => { SS.set("civic_complaints", complaints); }, [complaints]);
  useEffect(() => { SS.set("civic_announcements", announcements); }, [announcements]);
  useEffect(() => { SS.set("civic_notifs", notifications); }, [notifications]);
  useEffect(() => { SS.set("civic_dark", darkMode); }, [darkMode]);

  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3200); };

  const pushNotif = (msg, icon="🔔", forUser=null) => {
    const n = { id:Date.now(), msg, icon, time:new Date().toISOString(), read:false, forUser };
    setNotifications(p=>[n,...p.slice(0,29)]);
  };

  const login = (u) => { SS.set("civic_user",u); setUser(u); pushNotif(`Welcome back, ${u.name}!`, "👋"); };
  const logout = () => { SS.del("civic_user"); setUser(null); };

  const updateComplaint = (id, patch) => {
    setComplaints(p => p.map(c => c.id===id ? {...c,...patch} : c));
  };
  const addComplaint = (c) => {
    setComplaints(p => [...p, c].sort((a,b)=>b.score-a.score));
    pushNotif(`New ${c.type} complaint filed in ${c.area}`, ICONS[c.type]);
  };
  const addComment = (id, comment) => {
    setComplaints(p => p.map(c => c.id===id ? {...c, comments:[...(c.comments||[]),comment]} : c));
  };
  const upvote = (id, username) => {
    setComplaints(p => p.map(c => c.id===id ? {...c, votes:c.votes+1} : c));
  };
  const rateResolution = (id, rating) => {
    updateComplaint(id, {rating});
    showToast("⭐ Thank you for your feedback!");
  };
  const addAnnouncement = (a) => {
    setAnnouncements(p => [a,...p]);
    pushNotif(`📢 New announcement: ${a.title}`, "📢");
  };

  const unreadCount = notifications.filter(n=>!n.read && (!n.forUser || n.forUser===(user&&user.username))).length;
  const markAllRead = () => setNotifications(p=>p.map(n=>({...n,read:true})));

  const dm = darkMode;
  const css = dm ? {
    bg:"#0f172a", surface:"#1e293b", surface2:"#334155", border:"#475569",
    text:"#f1f5f9", text2:"#94a3b8", text3:"#64748b", shadow:"0 4px 16px rgba(0,0,0,.4)"
  } : {
    bg:"#f4f7ff", surface:"#ffffff", surface2:"#f1f5f9", border:"#e2e8f0",
    text:"#0f172a", text2:"#475569", text3:"#94a3b8", shadow:"0 2px 8px rgba(0,0,0,.06)"
  };

  const searchResults = globalSearch.length > 1 ? complaints.filter(c =>
    c.description.toLowerCase().includes(globalSearch.toLowerCase()) ||
    (c.area||"").toLowerCase().includes(globalSearch.toLowerCase()) ||
    c.type.toLowerCase().includes(globalSearch.toLowerCase())
  ) : [];

  return (
    <div style={{fontFamily:"'DM Sans','Segoe UI',sans-serif", background:css.bg, minHeight:"100vh", color:css.text, transition:"background .3s,color .3s"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300..800;1,9..40,300..800&family=Fraunces:ital,opsz,wght@0,9..144,100..900;1,9..144,100..900&family=JetBrains+Mono:wght@400;500;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:4px;height:4px}
        ::-webkit-scrollbar-thumb{background:#94a3b8;border-radius:4px}
        ::-webkit-scrollbar-track{background:transparent}
        .btn{cursor:pointer;border:none;border-radius:10px;font-family:'DM Sans',sans-serif;font-weight:600;transition:all .18s;outline:none;display:inline-flex;align-items:center;justify-content:center;gap:6px}
        .btn:hover:not(:disabled){filter:brightness(.93);transform:translateY(-1px)}
        .btn:active{transform:translateY(0) !important}
        .btn:disabled{opacity:.5;cursor:not-allowed;transform:none !important}
        @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes scaleIn{from{opacity:0;transform:scale(.93)}to{opacity:1;transform:scale(1)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
        @keyframes bounceIn{0%{transform:scale(0)}60%{transform:scale(1.15)}100%{transform:scale(1)}}
        .anim{animation:fadeUp .3s ease both}
        .anim2{animation:fadeUp .3s .08s ease both}
        .anim3{animation:fadeUp .3s .16s ease both}
        .pill{padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px}
        .card-hover{transition:all .2s}
        .card-hover:hover{transform:translateY(-2px)}
        .toast{position:fixed;top:20px;right:20px;z-index:9999;padding:12px 18px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:0 8px 32px rgba(0,0,0,.15);animation:fadeUp .2s;max-width:320px}
        .modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(8px);z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;animation:fadeIn .15s}
        .modal-box{border-radius:20px;width:100%;max-width:660px;max-height:94vh;overflow-y:auto;animation:scaleIn .18s;box-shadow:0 40px 100px rgba(0,0,0,.25)}
        .nav-tab{padding:8px 16px;border-radius:9px;cursor:pointer;font-size:13px;font-weight:600;transition:all .15s;border:none;background:transparent;display:flex;align-items:center;gap:6px;white-space:nowrap}
        .c-row{border-radius:14px;padding:16px 18px;cursor:pointer;transition:all .2s;position:relative;overflow:hidden}
        .c-row:hover{transform:translateX(3px)}
        .star-btn{background:none;border:none;cursor:pointer;font-size:22px;transition:transform .15s;padding:2px}
        .star-btn:hover{transform:scale(1.2)}
        .progress-bar{height:6px;border-radius:4px;overflow:hidden}
        .progress-fill{height:100%;border-radius:4px;transition:width .8s ease}
        input,select,textarea{font-family:'DM Sans',sans-serif;font-size:14px;padding:10px 14px;border-radius:10px;outline:none;transition:all .2s;width:100%}
        input:focus,select:focus,textarea:focus{box-shadow:0 0 0 3px rgba(99,102,241,.15)}
        .search-result{padding:10px 14px;cursor:pointer;border-radius:8px;transition:background .15s;display:flex;gap:10px;align-items:center}
        .search-result:hover{background:rgba(99,102,241,.08)}
        .notif-item{padding:12px 14px;border-radius:8px;transition:background .15s;border-bottom:1px solid}
        .badge-card{border-radius:12px;padding:14px;text-align:center;transition:all .2s}
        .badge-card:hover{transform:translateY(-3px)}
        .heatmap-cell{border-radius:4px;transition:all .2s;cursor:pointer}
        .heatmap-cell:hover{transform:scale(1.15)}
        .tab-underline{border:none;background:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-weight:600;font-size:13px;padding:10px 16px;border-bottom:2px solid transparent;transition:all .2s;color:#94a3b8}
        .tab-underline.active{color:#6366f1;border-bottom-color:#6366f1}
      `}</style>

      {toast && (
        <div className="toast" style={{background:toast.type==="error"?"#fef2f2":toast.type==="warn"?"#fffbeb":"#f0fdf4", color:toast.type==="error"?"#dc2626":toast.type==="warn"?"#92400e":"#15803d", border:`1px solid ${toast.type==="error"?"#fecaca":toast.type==="warn"?"#fde68a":"#bbf7d0"}`}}>
          {toast.msg}
        </div>
      )}

      {!user
        ? <LoginPage dm={dm} css={css} onLogin={login} />
        : user.role==="admin"
          ? <AdminApp user={user} complaints={complaints} announcements={announcements} notifications={notifications} unreadCount={unreadCount} dm={dm} css={css}
              onLogout={logout} onUpdate={updateComplaint} onComment={addComment} showToast={showToast} pushNotif={pushNotif}
              toggleDark={()=>setDarkMode(d=>!d)} markAllRead={markAllRead} onAnnounce={addAnnouncement}
              globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} showSearch={showSearch} setShowSearch={setShowSearch} searchResults={searchResults} />
          : <CitizenApp user={user} complaints={complaints} announcements={announcements} notifications={notifications} unreadCount={unreadCount} dm={dm} css={css}
              onLogout={logout} onAdd={addComplaint} onVote={upvote} onComment={addComment} showToast={showToast} pushNotif={pushNotif}
              toggleDark={()=>setDarkMode(d=>!d)} markAllRead={markAllRead} onRate={rateResolution}
              globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} showSearch={showSearch} setShowSearch={setShowSearch} searchResults={searchResults} />
      }
    </div>
  );
}

// ══ LOGIN ════════════════════════════════════════════════════════════════════
const REGISTERED_USERS_KEY = "civic_registered_users";

function getRegisteredUsers() {
  try {
    const d = sessionStorage.getItem(REGISTERED_USERS_KEY);
    return d ? JSON.parse(d) : {
      admin: { username:"admin", password:"admin123", role:"admin", name:"Admin Officer", dept:"Municipal Corp", avatar:"👮", points:0, email:"admin@civicai.gov", phone:"", city:"New Delhi", joinedAt:"2025-01-01" },
      citizen: { username:"citizen", password:"citizen123", role:"citizen", name:"Rahul Sharma", area:"Sector 5", avatar:"👤", points:120, badges:["first","active"], email:"rahul@email.com", phone:"9876543210", city:"New Delhi", joinedAt:"2025-06-15" },
    };
  } catch { return {}; }
}
function saveRegisteredUsers(users) {
  try { sessionStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users)); } catch {}
}

function LoginPage({dm, css, onLogin}) {
  const [screen, setScreen] = useState("landing"); // landing | login | register | forgot
  const [role, setRole] = useState("citizen"); // citizen | admin
  const [loginForm, setLoginForm] = useState({ username:"", password:"", rememberMe:false });
  const [regForm, setRegForm] = useState({ name:"", username:"", email:"", phone:"", password:"", confirm:"", area:"", city:"", avatar:"👤", agreeTerms:false });
  const [forgotEmail, setForgotEmail] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [err, setErr] = useState({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [regStep, setRegStep] = useState(1); // 1 = personal, 2 = account, 3 = location
  const [touched, setTouched] = useState({});
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [locked, setLocked] = useState(false);
  const [lockTimer, setLockTimer] = useState(0);

  // Lock timer countdown
  useEffect(() => {
    if (lockTimer > 0) {
      const t = setTimeout(() => setLockTimer(t => t - 1), 1000);
      return () => clearTimeout(t);
    } else if (lockTimer === 0 && locked) {
      setLocked(false);
      setLoginAttempts(0);
    }
  }, [lockTimer, locked]);

  // Password strength
  const pwStrength = (pw) => {
    if (!pw) return { score:0, label:"", color:"" };
    let score = 0;
    if (pw.length >= 6) score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    const levels = [
      { score:0, label:"", color:"" },
      { score:1, label:"Very Weak", color:"#ef4444" },
      { score:2, label:"Weak", color:"#f97316" },
      { score:3, label:"Fair", color:"#eab308" },
      { score:4, label:"Strong", color:"#22c55e" },
      { score:5, label:"Very Strong", color:"#10b981" },
    ];
    return levels[score] || levels[4];
  };
  const strength = pwStrength(regForm.password);

  // Validate login
  const validateLogin = () => {
    const e = {};
    if (!loginForm.username.trim()) e.username = "Username is required";
    if (!loginForm.password) e.password = "Password is required";
    return e;
  };

  // Validate register step
  const validateStep = (step) => {
    const e = {};
    if (step === 1) {
      if (!regForm.name.trim()) e.name = "Full name is required";
      else if (regForm.name.trim().length < 3) e.name = "Name must be at least 3 characters";
      if (!regForm.email.trim()) e.email = "Email is required";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regForm.email)) e.email = "Enter a valid email address";
      if (regForm.phone && !/^[6-9]\d{9}$/.test(regForm.phone)) e.phone = "Enter a valid 10-digit mobile number";
    }
    if (step === 2) {
      if (!regForm.username.trim()) e.username = "Username is required";
      else if (regForm.username.length < 4) e.username = "Username must be 4+ characters";
      else if (!/^[a-zA-Z0-9_]+$/.test(regForm.username)) e.username = "Only letters, numbers, underscore";
      else {
        const users = getRegisteredUsers();
        if (users[regForm.username.toLowerCase()]) e.username = "Username already taken";
      }
      if (!regForm.password) e.password = "Password is required";
      else if (regForm.password.length < 6) e.password = "Minimum 6 characters";
      if (!regForm.confirm) e.confirm = "Please confirm your password";
      else if (regForm.password !== regForm.confirm) e.confirm = "Passwords do not match";
    }
    if (step === 3) {
      if (!regForm.city.trim()) e.city = "City is required";
      if (!regForm.agreeTerms) e.agreeTerms = "You must agree to the terms";
    }
    return e;
  };

  const doLogin = () => {
    if (locked) return;
    const e = validateLogin();
    if (Object.keys(e).length) { setErr(e); return; }
    setErr({}); setLoading(true);
    setTimeout(() => {
      const users = getRegisteredUsers();
      const u = users[loginForm.username.toLowerCase()];
      if (u && u.password === loginForm.password && u.role === role) {
        setLoginAttempts(0);
        onLogin(u);
      } else {
        const newAttempts = loginAttempts + 1;
        setLoginAttempts(newAttempts);
        if (newAttempts >= 3) {
          setLocked(true);
          setLockTimer(30);
          setErr({ global: "Too many failed attempts. Account locked for 30 seconds." });
        } else {
          setErr({ global: `Invalid credentials. ${3 - newAttempts} attempt(s) remaining.` });
        }
      }
      setLoading(false);
    }, 700);
  };

  const nextStep = () => {
    const e = validateStep(regStep);
    const allTouched = {};
    Object.keys(regStep === 1 ? { name:1, email:1, phone:1 } : regStep === 2 ? { username:1, password:1, confirm:1 } : { city:1, agreeTerms:1 }).forEach(k => { allTouched[k] = true; });
    setTouched(t => ({ ...t, ...allTouched }));
    if (Object.keys(e).length) { setErr(e); return; }
    setErr({});
    if (regStep < 3) { setRegStep(s => s + 1); }
    else { doRegister(); }
  };

  const doRegister = () => {
    setLoading(true);
    setTimeout(() => {
      const users = getRegisteredUsers();
      const newUser = {
        username: regForm.username.toLowerCase(),
        password: regForm.password,
        role: "citizen",
        name: regForm.name.trim(),
        email: regForm.email.trim(),
        phone: regForm.phone.trim(),
        area: regForm.area.trim() || "General",
        city: regForm.city.trim(),
        avatar: regForm.avatar || "👤",
        points: 0,
        badges: [],
        joinedAt: new Date().toISOString().split("T")[0],
      };
      users[newUser.username] = newUser;
      saveRegisteredUsers(users);
      setLoading(false);
      setSuccess("Account created successfully! Welcome to CivicAI.");
      setTimeout(() => onLogin(newUser), 1200);
    }, 800);
  };

  const doForgot = () => {
    if (!forgotEmail.trim()) { setErr({ forgotEmail: "Enter your email" }); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail)) { setErr({ forgotEmail: "Enter a valid email" }); return; }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSuccess("Password reset link sent! Check your email inbox.");
    }, 900);
  };

  const touch = (field) => setTouched(t => ({ ...t, [field]: true }));
  const fieldErr = (f) => touched[f] && err[f];

  const inputStyle = (field) => ({
    background: "rgba(255,255,255,.07)",
    border: `1.5px solid ${fieldErr(field) ? "#ef4444" : "rgba(255,255,255,.14)"}`,
    color: "#f1f5f9",
    borderRadius: 10,
    padding: "11px 14px",
    width: "100%",
    fontFamily: "'DM Sans',sans-serif",
    fontSize: 14,
    outline: "none",
    transition: "border-color .2s, box-shadow .2s",
  });

  const labelStyle = {
    fontSize: 11, color: "rgba(255,255,255,.45)", fontWeight: 700,
    letterSpacing: .8, display: "block", marginBottom: 6,
  };

  const errMsg = (field) => fieldErr(field) ? (
    <div style={{ fontSize: 11, color: "#fca5a5", marginTop: 5, display: "flex", alignItems: "center", gap: 4 }}>
      <span>⚠</span> {err[field]}
    </div>
  ) : null;

  // Animated floating particles
  const particles = [
    { size:240, top:"8%",  left:"-5%",  opacity:.04 },
    { size:180, top:"55%", left:"75%",  opacity:.05 },
    { size:320, top:"30%", left:"60%",  opacity:.03 },
    { size:140, top:"75%", left:"10%",  opacity:.06 },
    { size:100, top:"15%", left:"80%",  opacity:.04 },
    { size:200, top:"85%", left:"50%",  opacity:.03 },
  ];

  // Stats ticker
  const stats = [
    { icon:"🏙️", val:"12,400+", label:"Complaints Resolved" },
    { icon:"⚡", val:"4.2h", label:"Avg Response Time" },
    { icon:"👥", val:"85,000+", label:"Active Citizens" },
    { icon:"⭐", val:"4.7/5", label:"Satisfaction Rate" },
  ];

  return (
    <div style={{ minHeight:"100vh", display:"flex", background:"#060b18", fontFamily:"'DM Sans',sans-serif", overflow:"hidden", position:"relative" }}>
      <style>{`
        @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-18px)} }
        @keyframes rotate { to{transform:rotate(360deg)} }
        @keyframes ticker { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }
        @keyframes glow { 0%,100%{opacity:.5} 50%{opacity:1} }
        @keyframes slideLeft { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
        @keyframes slideRight { from{opacity:0;transform:translateX(-20px)} to{opacity:1;transform:translateX(0)} }
        .login-input:focus { border-color:#818cf8 !important; box-shadow:0 0 0 3px rgba(129,140,248,.15) !important; }
        .login-input::placeholder { color:rgba(255,255,255,.22); }
        .login-input { transition: all .2s; }
        .role-card { transition: all .22s; cursor:pointer; }
        .role-card:hover { transform:translateY(-3px); }
        .role-card.selected { border-color:#818cf8 !important; box-shadow:0 0 0 3px rgba(129,140,248,.2) !important; }
        .step-dot { transition: all .3s; }
        .cred-pill { cursor:pointer; transition:all .18s; }
        .cred-pill:hover { background:rgba(255,255,255,.12) !important; transform:scale(1.02); }
        .back-btn { cursor:pointer; transition:all .18s; }
        .back-btn:hover { background:rgba(255,255,255,.12) !important; }
        .check-box { width:18px; height:18px; border-radius:5px; border:1.5px solid rgba(255,255,255,.25); background:transparent; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all .18s; flex-shrink:0; }
        .check-box.checked { background:#6366f1; border-color:#6366f1; }
        .forgot-link { cursor:pointer; color:rgba(129,140,248,.8); font-size:12px; text-decoration:none; transition:color .15s; background:none; border:none; font-family:'DM Sans',sans-serif; }
        .forgot-link:hover { color:#818cf8; }
      `}</style>

      {/* Animated BG blobs */}
      {particles.map((p,i) => (
        <div key={i} style={{ position:"absolute", width:p.size, height:p.size, borderRadius:"50%", background:`radial-gradient(circle, rgba(99,102,241,${p.opacity}) 0%, transparent 70%)`, top:p.top, left:p.left, animation:`float ${5+i*1.3}s ease-in-out infinite`, animationDelay:`${i*0.7}s`, pointerEvents:"none" }} />
      ))}
      {/* Grid lines */}
      <div style={{ position:"absolute", inset:0, backgroundImage:"linear-gradient(rgba(255,255,255,.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.015) 1px, transparent 1px)", backgroundSize:"48px 48px", pointerEvents:"none" }} />

      {/* LEFT PANEL — hero/brand */}
      <div style={{ width:"45%", display:"flex", flexDirection:"column", justifyContent:"space-between", padding:"40px 48px", position:"relative", borderRight:"1px solid rgba(255,255,255,.06)" }}>
        {/* Logo */}
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ width:42, height:42, background:"linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius:12, display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, boxShadow:"0 4px 20px rgba(99,102,241,.4)" }}>🏙️</div>
          <div>
            <div style={{ fontFamily:"'Fraunces',serif", fontSize:22, color:"#f1f5f9", lineHeight:1 }}>CivicAI <span style={{ fontStyle:"italic", color:"#a5b4fc" }}>Pro</span></div>
            <div style={{ fontSize:10, color:"rgba(255,255,255,.3)", letterSpacing:1.5, fontWeight:600 }}>SMART CITY PLATFORM</div>
          </div>
        </div>

        {/* Hero text */}
        <div>
          <div style={{ fontFamily:"'Fraunces',serif", fontSize:42, color:"#f1f5f9", lineHeight:1.15, marginBottom:18, letterSpacing:-.5 }}>
            Your city,<br/>
            <span style={{ background:"linear-gradient(90deg,#818cf8,#c084fc)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>your voice.</span>
          </div>
          <div style={{ fontSize:15, color:"rgba(255,255,255,.5)", lineHeight:1.7, maxWidth:340, marginBottom:32 }}>
            AI-powered civic complaint management. File issues, track progress, and hold authorities accountable — all in one platform.
          </div>
          {/* Feature pills */}
          {[
            { icon:"🤖", text:"AI Priority Scoring" },
            { icon:"📍", text:"Real-time Heatmaps" },
            { icon:"🏆", text:"Citizen Rewards & Badges" },
            { icon:"📢", text:"Official Announcements" },
          ].map(f => (
            <div key={f.text} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
              <div style={{ width:28, height:28, borderRadius:8, background:"rgba(99,102,241,.15)", border:"1px solid rgba(99,102,241,.3)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, flexShrink:0 }}>{f.icon}</div>
              <span style={{ fontSize:13, color:"rgba(255,255,255,.6)", fontWeight:500 }}>{f.text}</span>
            </div>
          ))}
        </div>

        {/* Stats ticker */}
        <div style={{ overflow:"hidden", maskImage:"linear-gradient(90deg,transparent,black 15%,black 85%,transparent)" }}>
          <div style={{ display:"flex", gap:24, animation:"ticker 12s linear infinite", width:"max-content" }}>
            {[...stats,...stats].map((s,i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 18px", background:"rgba(255,255,255,.04)", border:"1px solid rgba(255,255,255,.07)", borderRadius:12, flexShrink:0 }}>
                <span style={{ fontSize:18 }}>{s.icon}</span>
                <div>
                  <div style={{ fontSize:15, fontWeight:800, color:"#f1f5f9", lineHeight:1 }}>{s.val}</div>
                  <div style={{ fontSize:10, color:"rgba(255,255,255,.4)", marginTop:2 }}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT PANEL — forms */}
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", padding:"32px 40px", overflowY:"auto" }}>
        <div style={{ width:"100%", maxWidth:420 }}>

          {/* ── LANDING ── */}
          {screen === "landing" && (
            <div style={{ animation:"slideLeft .3s ease" }}>
              <div style={{ marginBottom:24, textAlign:"center" }}>
                <div style={{ fontFamily:"'Fraunces',serif", fontSize:28, color:"#f1f5f9", marginBottom:6 }}>Welcome to CivicAI</div>
                <div style={{ fontSize:14, color:"rgba(255,255,255,.4)" }}>Select your role to continue</div>
              </div>

              {/* Role selector */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:20 }}>
                {[
                  { r:"citizen", icon:"👤", lbl:"Citizen", sub:"File & track issues", color:"#16a34a", glow:"rgba(22,163,74,.25)", badge:"PUBLIC ACCESS" },
                  { r:"admin",   icon:"👮", lbl:"Admin",   sub:"Manage & resolve",  color:"#dc2626", glow:"rgba(220,38,38,.25)", badge:"OFFICIAL ONLY" },
                ].map(c => (
                  <div key={c.r} className={`role-card${role===c.r?" selected":""}`} onClick={() => setRole(c.r)}
                    style={{ padding:"18px 14px", borderRadius:16, border:`1.5px solid ${role===c.r?c.color+"66":"rgba(255,255,255,.09)"}`, background:role===c.r?`rgba(${c.r==="citizen"?"22,163,74":"220,38,38"},.08)`:"rgba(255,255,255,.03)", textAlign:"center", boxShadow:role===c.r?`0 0 20px ${c.glow}`:"none", position:"relative", overflow:"hidden" }}>
                    {role===c.r && <div style={{ position:"absolute", top:7, right:8, fontSize:9, fontWeight:800, color:c.color, letterSpacing:.5 }}>✓ SELECTED</div>}
                    <div style={{ fontSize:30, marginBottom:8 }}>{c.icon}</div>
                    <div style={{ fontSize:14, fontWeight:700, color:"#f1f5f9", marginBottom:3 }}>{c.lbl}</div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,.35)", marginBottom:6 }}>{c.sub}</div>
                    <div style={{ fontSize:9, fontWeight:700, letterSpacing:.6, color:c.color, background:`${c.color}18`, padding:"2px 7px", borderRadius:10, display:"inline-block" }}>{c.badge}</div>
                  </div>
                ))}
              </div>

              <button className="btn" onClick={() => { setScreen("login"); setErr({}); setTouched({}); }}
                style={{ width:"100%", padding:"14px", fontSize:15, background:role==="admin"?"linear-gradient(135deg,#991b1b,#dc2626)":"linear-gradient(135deg,#4f46e5,#7c3aed)", color:"#fff", marginBottom:10, boxShadow:"0 4px 24px rgba(99,102,241,.35)", borderRadius:12 }}>
                Sign In as {role === "citizen" ? "Citizen 👤" : "Admin 👮"}
              </button>
              <button className="btn" onClick={() => { setScreen("register"); setRegStep(1); setErr({}); setTouched({}); }}
                style={{ width:"100%", padding:"13px", fontSize:14, background:"rgba(255,255,255,.05)", color:"rgba(255,255,255,.7)", border:"1.5px solid rgba(255,255,255,.1)", borderRadius:12 }}>
                ✨ New citizen? Create a free account
              </button>

              {/* What you get */}
              <div style={{ marginTop:20, padding:"14px 16px", background:"rgba(255,255,255,.03)", border:"1px solid rgba(255,255,255,.07)", borderRadius:12, marginBottom:16 }}>
                <div style={{ fontSize:10, color:"rgba(255,255,255,.3)", fontWeight:700, letterSpacing:.8, marginBottom:10 }}>✅ WHAT YOU GET</div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
                  {["File complaints","Track status","Upvote issues","Earn badges","Get AI analysis","City heatmaps"].map(f=>(
                    <div key={f} style={{ fontSize:11, color:"rgba(255,255,255,.45)", display:"flex", alignItems:"center", gap:5 }}>
                      <span style={{ color:"#818cf8", fontSize:10 }}>●</span>{f}
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick-fill demo creds */}
              <div style={{ padding:"14px 16px", background:"rgba(255,255,255,.03)", border:"1px solid rgba(255,255,255,.07)", borderRadius:12 }}>
                <div style={{ fontSize:10, color:"rgba(255,255,255,.3)", fontWeight:700, letterSpacing:.8, marginBottom:10 }}>⚡ QUICK DEMO LOGIN</div>
                <div style={{ display:"flex", gap:8 }}>
                  {[{ lbl:"👮 Admin", u:"admin", p:"admin123", r:"admin" }, { lbl:"👤 Citizen", u:"citizen", p:"citizen123", r:"citizen" }].map(d => (
                    <div key={d.u} className="cred-pill" onClick={() => { setRole(d.r); setLoginForm({ username:d.u, password:d.p, rememberMe:false }); setScreen("login"); }}
                      style={{ flex:1, padding:"9px 12px", background:"rgba(255,255,255,.06)", border:"1px solid rgba(255,255,255,.1)", borderRadius:10, cursor:"pointer", textAlign:"center" }}>
                      <div style={{ fontSize:13, fontWeight:700, color:"rgba(255,255,255,.8)" }}>{d.lbl}</div>
                      <div style={{ fontSize:10, color:"rgba(255,255,255,.35)", marginTop:2, fontFamily:"'JetBrains Mono',monospace" }}>{d.u} / {d.p}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── LOGIN ── */}
          {screen === "login" && (
            <div style={{ animation:"slideLeft .3s ease" }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:24 }}>
                <button className="back-btn" onClick={() => { setScreen("landing"); setErr({}); }} style={{ padding:"7px 13px", background:"rgba(255,255,255,.07)", border:"1px solid rgba(255,255,255,.1)", color:"rgba(255,255,255,.7)", borderRadius:9, fontSize:13, cursor:"pointer" }}>← Back</button>
                <div>
                  <div style={{ fontFamily:"'Fraunces',serif", fontSize:22, color:"#f1f5f9" }}>{role==="admin"?"Admin Login":"Citizen Login"}</div>
                  <div style={{ fontSize:12, color:"rgba(255,255,255,.35)", marginTop:1 }}>Sign in to your {role} account</div>
                </div>
                <div style={{ marginLeft:"auto", fontSize:24 }}>{role==="admin"?"👮":"👤"}</div>
              </div>

              {err.global && (
                <div style={{ background:"rgba(239,68,68,.12)", border:"1px solid rgba(239,68,68,.3)", borderRadius:10, padding:"11px 14px", fontSize:13, color:"#fca5a5", marginBottom:16, display:"flex", gap:8, alignItems:"center" }}>
                  <span>🔒</span> {err.global}
                  {locked && <span style={{ marginLeft:"auto", fontFamily:"'JetBrains Mono',monospace", color:"#f87171", fontWeight:700 }}>{lockTimer}s</span>}
                </div>
              )}

              {/* Username */}
              <div style={{ marginBottom:14 }}>
                <label style={labelStyle}>USERNAME</label>
                <input className="login-input" style={inputStyle("username")} value={loginForm.username} placeholder="Enter your username"
                  onChange={e => setLoginForm({...loginForm, username:e.target.value})}
                  onBlur={() => touch("username")}
                  onKeyDown={e => e.key==="Enter" && doLogin()} />
                {errMsg("username")}
              </div>

              {/* Password */}
              <div style={{ marginBottom:6 }}>
                <label style={labelStyle}>PASSWORD</label>
                <div style={{ position:"relative" }}>
                  <input className="login-input" style={inputStyle("password")} type={showPass?"text":"password"} value={loginForm.password} placeholder="Enter your password"
                    onChange={e => setLoginForm({...loginForm, password:e.target.value})}
                    onBlur={() => touch("password")}
                    onKeyDown={e => e.key==="Enter" && doLogin()} />
                  <button onClick={() => setShowPass(s=>!s)} style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", color:"rgba(255,255,255,.4)", fontSize:16, padding:0 }}>
                    {showPass ? "🙈" : "👁️"}
                  </button>
                </div>
                {errMsg("password")}
              </div>

              {/* Remember + Forgot */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer" }}>
                  <div className={`check-box${loginForm.rememberMe?" checked":""}`} onClick={() => setLoginForm(f=>({...f,rememberMe:!f.rememberMe}))}>
                    {loginForm.rememberMe && <span style={{ color:"#fff", fontSize:12, fontWeight:900 }}>✓</span>}
                  </div>
                  <span style={{ fontSize:12, color:"rgba(255,255,255,.45)" }}>Remember me</span>
                </label>
                <button className="forgot-link" onClick={() => { setScreen("forgot"); setErr({}); }}>Forgot password?</button>
              </div>

              <button className="btn" onClick={doLogin} disabled={loading || locked}
                style={{ width:"100%", padding:"14px", fontSize:15, background:locked?"rgba(255,255,255,.06)":role==="admin"?"linear-gradient(135deg,#991b1b,#dc2626)":"linear-gradient(135deg,#14532d,#16a34a)", color:locked?"rgba(255,255,255,.3)":"#fff", borderRadius:12, boxShadow:locked?"none":"0 4px 20px rgba(0,0,0,.3)" }}>
                {loading ? "Verifying…" : locked ? `Locked (${lockTimer}s)` : `Sign In as ${role==="admin"?"Admin":"Citizen"}`}
              </button>

              <div style={{ textAlign:"center", marginTop:16 }}>
                <span style={{ fontSize:13, color:"rgba(255,255,255,.35)" }}>Don't have an account? </span>
                <button className="forgot-link" style={{ fontSize:13, fontWeight:700 }} onClick={() => { setScreen("register"); setRegStep(1); setErr({}); setTouched({}); }}>Sign up free</button>
              </div>
            </div>
          )}

          {/* ── REGISTER ── */}
          {screen === "register" && (
            <div style={{ animation:"slideLeft .3s ease" }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:22 }}>
                <button className="back-btn" onClick={() => { if(regStep>1) setRegStep(s=>s-1); else setScreen("landing"); setErr({}); }} style={{ padding:"7px 13px", background:"rgba(255,255,255,.07)", border:"1px solid rgba(255,255,255,.1)", color:"rgba(255,255,255,.7)", borderRadius:9, fontSize:13, cursor:"pointer" }}>← Back</button>
                <div>
                  <div style={{ fontFamily:"'Fraunces',serif", fontSize:22, color:"#f1f5f9" }}>Create Account</div>
                  <div style={{ fontSize:12, color:"rgba(255,255,255,.35)", marginTop:1 }}>Step {regStep} of 3 — {["Personal Info","Account Setup","Location & Terms"][regStep-1]}</div>
                </div>
              </div>

              {/* Step dots */}
              <div style={{ display:"flex", alignItems:"center", gap:0, marginBottom:24 }}>
                {[1,2,3].map((s,i) => (
                  <div key={s} style={{ display:"flex", alignItems:"center", flex:i<2?1:"none" }}>
                    <div className="step-dot" style={{ width:30, height:30, borderRadius:"50%", background:s<=regStep?"linear-gradient(135deg,#6366f1,#8b5cf6)":"rgba(255,255,255,.08)", border:`1.5px solid ${s<=regStep?"#6366f1":"rgba(255,255,255,.12)"}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:800, color:s<=regStep?"#fff":"rgba(255,255,255,.3)", flexShrink:0, boxShadow:s===regStep?"0 0 12px rgba(99,102,241,.4)":"none" }}>
                      {s < regStep ? "✓" : s}
                    </div>
                    {i < 2 && <div style={{ flex:1, height:2, background:s<regStep?"#6366f1":"rgba(255,255,255,.08)", margin:"0 6px", borderRadius:2, transition:"background .3s" }}/>}
                  </div>
                ))}
              </div>

              {success && (
                <div style={{ background:"rgba(22,163,74,.12)", border:"1px solid rgba(22,163,74,.3)", borderRadius:10, padding:"12px 14px", fontSize:13, color:"#86efac", marginBottom:16, display:"flex", gap:8, alignItems:"center" }}>
                  ✅ {success}
                </div>
              )}

              {/* Step 1: Personal Info */}
              {regStep === 1 && (
                <div style={{ animation:"slideLeft .25s ease" }}>
                  <div style={{ marginBottom:14 }}>
                    <label style={labelStyle}>FULL NAME <span style={{ color:"#ef4444" }}>*</span></label>
                    <input className="login-input" style={inputStyle("name")} value={regForm.name} placeholder="e.g. Rahul Sharma"
                      onChange={e => setRegForm({...regForm,name:e.target.value})} onBlur={() => touch("name")} />
                    {errMsg("name")}
                  </div>
                  <div style={{ marginBottom:14 }}>
                    <label style={labelStyle}>EMAIL ADDRESS <span style={{ color:"#ef4444" }}>*</span></label>
                    <input className="login-input" style={inputStyle("email")} type="email" value={regForm.email} placeholder="you@example.com"
                      onChange={e => setRegForm({...regForm,email:e.target.value})} onBlur={() => touch("email")} />
                    {errMsg("email")}
                  </div>
                  <div style={{ marginBottom:6 }}>
                    <label style={labelStyle}>MOBILE NUMBER <span style={{ color:"rgba(255,255,255,.2)", fontWeight:400 }}>(optional)</span></label>
                    <div style={{ position:"relative" }}>
                      <div style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", fontSize:13, color:"rgba(255,255,255,.35)", fontFamily:"'JetBrains Mono',monospace" }}>+91</div>
                      <input className="login-input" style={{ ...inputStyle("phone"), paddingLeft:46 }} type="tel" value={regForm.phone} placeholder="9876543210"
                        onChange={e => setRegForm({...regForm,phone:e.target.value})} onBlur={() => touch("phone")} />
                    </div>
                    {errMsg("phone")}
                  </div>
                </div>
              )}

              {/* Step 2: Account Setup */}
              {regStep === 2 && (
                <div style={{ animation:"slideLeft .25s ease" }}>
                  <div style={{ marginBottom:14 }}>
                    <label style={labelStyle}>USERNAME <span style={{ color:"#ef4444" }}>*</span></label>
                    <input className="login-input" style={inputStyle("username")} value={regForm.username} placeholder="e.g. rahul_123"
                      onChange={e => setRegForm({...regForm,username:e.target.value})} onBlur={() => touch("username")} />
                    {!fieldErr("username") && regForm.username.length >= 4 && (
                      <div style={{ fontSize:11, color:"#86efac", marginTop:5 }}>✓ Username available</div>
                    )}
                    {errMsg("username")}
                  </div>
                  <div style={{ marginBottom:14 }}>
                    <label style={labelStyle}>PASSWORD <span style={{ color:"#ef4444" }}>*</span></label>
                    <div style={{ position:"relative" }}>
                      <input className="login-input" style={inputStyle("password")} type={showPass?"text":"password"} value={regForm.password} placeholder="Minimum 6 characters"
                        onChange={e => setRegForm({...regForm,password:e.target.value})} onBlur={() => touch("password")} />
                      <button onClick={() => setShowPass(s=>!s)} style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", color:"rgba(255,255,255,.4)", fontSize:16, padding:0 }}>
                        {showPass?"🙈":"👁️"}
                      </button>
                    </div>
                    {regForm.password && (
                      <div style={{ marginTop:8 }}>
                        <div style={{ display:"flex", gap:3, marginBottom:4 }}>
                          {[1,2,3,4,5].map(i => (
                            <div key={i} style={{ flex:1, height:3, borderRadius:2, background:i<=strength.score?strength.color:"rgba(255,255,255,.1)", transition:"background .3s" }}/>
                          ))}
                        </div>
                        {strength.label && <div style={{ fontSize:11, color:strength.color, fontWeight:700 }}>{strength.label}</div>}
                      </div>
                    )}
                    {errMsg("password")}
                  </div>
                  <div style={{ marginBottom:6 }}>
                    <label style={labelStyle}>CONFIRM PASSWORD <span style={{ color:"#ef4444" }}>*</span></label>
                    <div style={{ position:"relative" }}>
                      <input className="login-input" style={{ ...inputStyle("confirm"), borderColor: touched.confirm && regForm.confirm && regForm.password===regForm.confirm ? "#22c55e" : inputStyle("confirm").borderColor }} type={showConfirm?"text":"password"} value={regForm.confirm} placeholder="Re-enter password"
                        onChange={e => setRegForm({...regForm,confirm:e.target.value})} onBlur={() => touch("confirm")} />
                      <button onClick={() => setShowConfirm(s=>!s)} style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", color:"rgba(255,255,255,.4)", fontSize:16, padding:0 }}>
                        {showConfirm?"🙈":"👁️"}
                      </button>
                    </div>
                    {touched.confirm && regForm.confirm && regForm.password===regForm.confirm && (
                      <div style={{ fontSize:11, color:"#86efac", marginTop:5 }}>✓ Passwords match</div>
                    )}
                    {errMsg("confirm")}
                  </div>
                </div>
              )}

              {/* Step 3: Location + Avatar + Terms */}
              {regStep === 3 && (
                <div style={{ animation:"slideLeft .25s ease" }}>
                  {/* Avatar picker */}
                  <div style={{ marginBottom:18 }}>
                    <label style={labelStyle}>CHOOSE YOUR AVATAR</label>
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(8,1fr)", gap:5, marginBottom:6 }}>
                      {["👤","👦","👧","👨","👩","🧑","👴","👵","🧔","👮","👷","🧑‍💼","🧑‍🔬","🧑‍🏫","🦸","🏘️"].map(a => (
                        <div key={a} onClick={() => setRegForm(f=>({...f,avatar:a}))}
                          style={{ fontSize:20, textAlign:"center", padding:"5px 2px", borderRadius:8, cursor:"pointer", border:`1.5px solid ${(regForm.avatar||"👤")===a?"#818cf8":"transparent"}`, background:(regForm.avatar||"👤")===a?"rgba(129,140,248,.18)":"rgba(255,255,255,.03)", transition:"all .15s" }}>
                          {a}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:14 }}>
                    <div>
                      <label style={labelStyle}>CITY <span style={{ color:"#ef4444" }}>*</span></label>
                      <input className="login-input" style={inputStyle("city")} value={regForm.city} placeholder="e.g. New Delhi"
                        onChange={e => setRegForm({...regForm,city:e.target.value})} onBlur={() => touch("city")} />
                      {errMsg("city")}
                    </div>
                    <div>
                      <label style={labelStyle}>AREA / SECTOR</label>
                      <select className="login-input" style={{ ...inputStyle("area"), paddingRight:10 }}
                        value={regForm.area} onChange={e => setRegForm({...regForm,area:e.target.value})}>
                        <option value="" style={{background:"#1e293b"}}>Select area…</option>
                        {["Sector 1","Sector 2","Sector 3","Sector 4","Sector 5","Sector 6","Sector 7","Sector 8","Sector 9","Sector 10","Sector 11","Sector 12","Market Zone","Industrial Area","Old City","New Town"].map(a=>
                          <option key={a} value={a} style={{background:"#1e293b"}}>{a}</option>
                        )}
                      </select>
                    </div>
                  </div>
                  {/* Summary card */}
                  <div style={{ background:"rgba(99,102,241,.08)", border:"1px solid rgba(99,102,241,.2)", borderRadius:12, padding:"14px 16px", marginBottom:16 }}>
                    <div style={{ fontSize:11, color:"rgba(129,140,248,.8)", fontWeight:700, letterSpacing:.5, marginBottom:10 }}>✅ ACCOUNT SUMMARY</div>
                    <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:10, paddingBottom:10, borderBottom:"1px solid rgba(255,255,255,.06)" }}>
                      <div style={{ fontSize:32 }}>{regForm.avatar||"👤"}</div>
                      <div>
                        <div style={{ fontSize:14, fontWeight:700, color:"#f1f5f9" }}>{regForm.name||"—"}</div>
                        <div style={{ fontSize:12, color:"rgba(255,255,255,.4)" }}>@{regForm.username||"—"}</div>
                      </div>
                    </div>
                    {[["📧 Email", regForm.email||"—"], ["📱 Phone", regForm.phone||"Not provided"], ["📍 Area", (regForm.area||regForm.city)||"—"]].map(([k,v]) => (
                      <div key={k} style={{ display:"flex", justifyContent:"space-between", fontSize:12, padding:"4px 0", borderBottom:"1px solid rgba(255,255,255,.05)" }}>
                        <span style={{ color:"rgba(255,255,255,.4)" }}>{k}</span>
                        <span style={{ color:"rgba(255,255,255,.75)", fontWeight:600 }}>{v}</span>
                      </div>
                    ))}
                  </div>
                  {/* Terms */}
                  <label style={{ display:"flex", alignItems:"flex-start", gap:10, cursor:"pointer", marginBottom:6 }}>
                    <div className={`check-box${regForm.agreeTerms?" checked":""}`} onClick={() => { setRegForm(f=>({...f,agreeTerms:!f.agreeTerms})); touch("agreeTerms"); }} style={{ marginTop:1 }}>
                      {regForm.agreeTerms && <span style={{ color:"#fff", fontSize:12, fontWeight:900 }}>✓</span>}
                    </div>
                    <span style={{ fontSize:12, color:"rgba(255,255,255,.45)", lineHeight:1.5 }}>
                      I agree to the <span style={{ color:"#818cf8", cursor:"pointer" }}>Terms of Service</span> and <span style={{ color:"#818cf8", cursor:"pointer" }}>Privacy Policy</span>. I understand my complaints will be visible to municipal authorities.
                    </span>
                  </label>
                  {errMsg("agreeTerms")}
                </div>
              )}

              <button className="btn" onClick={nextStep} disabled={loading}
                style={{ width:"100%", padding:"14px", marginTop:18, fontSize:15, background:"linear-gradient(135deg,#4f46e5,#7c3aed)", color:"#fff", borderRadius:12, boxShadow:"0 4px 20px rgba(99,102,241,.35)" }}>
                {loading ? "Creating account…" : regStep < 3 ? `Continue →` : "Create My Account 🎉"}
              </button>

              {regStep === 1 && (
                <div style={{ textAlign:"center", marginTop:14 }}>
                  <span style={{ fontSize:13, color:"rgba(255,255,255,.35)" }}>Already have an account? </span>
                  <button className="forgot-link" style={{ fontSize:13, fontWeight:700 }} onClick={() => { setScreen("login"); setErr({}); setTouched({}); }}>Sign in</button>
                </div>
              )}
            </div>
          )}

          {/* ── FORGOT PASSWORD ── */}
          {screen === "forgot" && (
            <div style={{ animation:"slideLeft .3s ease" }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:24 }}>
                <button className="back-btn" onClick={() => { setScreen("login"); setErr({}); setSuccess(""); }} style={{ padding:"7px 13px", background:"rgba(255,255,255,.07)", border:"1px solid rgba(255,255,255,.1)", color:"rgba(255,255,255,.7)", borderRadius:9, fontSize:13, cursor:"pointer" }}>← Back</button>
                <div>
                  <div style={{ fontFamily:"'Fraunces',serif", fontSize:22, color:"#f1f5f9" }}>Reset Password</div>
                  <div style={{ fontSize:12, color:"rgba(255,255,255,.35)", marginTop:1 }}>We'll send you a reset link</div>
                </div>
              </div>
              <div style={{ width:56, height:56, background:"rgba(99,102,241,.15)", border:"1px solid rgba(99,102,241,.25)", borderRadius:16, display:"flex", alignItems:"center", justifyContent:"center", fontSize:26, margin:"0 auto 20px" }}>🔑</div>
              {success ? (
                <div style={{ textAlign:"center" }}>
                  <div style={{ background:"rgba(22,163,74,.12)", border:"1px solid rgba(22,163,74,.3)", borderRadius:12, padding:"18px", marginBottom:16 }}>
                    <div style={{ fontSize:28, marginBottom:8 }}>📬</div>
                    <div style={{ fontSize:14, color:"#86efac", fontWeight:600 }}>{success}</div>
                    <div style={{ fontSize:12, color:"rgba(255,255,255,.4)", marginTop:6 }}>Check your inbox at <strong>{forgotEmail}</strong></div>
                  </div>
                  <button className="forgot-link" style={{ fontSize:13, fontWeight:700 }} onClick={() => { setScreen("login"); setSuccess(""); }}>Back to login</button>
                </div>
              ) : (
                <>
                  <div style={{ fontSize:13, color:"rgba(255,255,255,.45)", lineHeight:1.6, marginBottom:20, textAlign:"center" }}>
                    Enter the email address associated with your account and we'll send you a password reset link.
                  </div>
                  <div style={{ marginBottom:20 }}>
                    <label style={labelStyle}>EMAIL ADDRESS</label>
                    <input className="login-input" style={inputStyle("forgotEmail")} type="email" value={forgotEmail} placeholder="you@example.com"
                      onChange={e => setForgotEmail(e.target.value)} onBlur={() => touch("forgotEmail")}
                      onKeyDown={e => e.key==="Enter" && doForgot()} />
                    {errMsg("forgotEmail")}
                  </div>
                  <button className="btn" onClick={doForgot} disabled={loading}
                    style={{ width:"100%", padding:"14px", fontSize:15, background:"linear-gradient(135deg,#4f46e5,#7c3aed)", color:"#fff", borderRadius:12, boxShadow:"0 4px 20px rgba(99,102,241,.3)" }}>
                    {loading ? "Sending…" : "Send Reset Link"}
                  </button>
                </>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ══ SHARED HEADER ════════════════════════════════════════════════════════════
function Header({user,dm,css,unreadCount,notifications,onLogout,toggleDark,markAllRead,tab,setTab,tabs,accentColor,globalSearch,setGlobalSearch,showSearch,setShowSearch,searchResults,onSearchSelect}) {
  const [showNotifs,setShowNotifs]=useState(false);
  const notifRef=useRef(null);
  useEffect(()=>{
    const h=e=>{ if(notifRef.current&&!notifRef.current.contains(e.target)) setShowNotifs(false); };
    document.addEventListener("mousedown",h); return()=>document.removeEventListener("mousedown",h);
  },[]);
  return (
    <header style={{background:css.surface,borderBottom:`1px solid ${css.border}`,position:"sticky",top:0,zIndex:200,boxShadow:`0 1px 12px rgba(0,0,0,${dm?0.2:0.05})`}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 20px",height:58,display:"flex",alignItems:"center",gap:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
          <div style={{width:34,height:34,background:`linear-gradient(135deg,${accentColor},${accentColor}cc)`,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:17,flexShrink:0}}>🏙️</div>
          <div>
            <div style={{fontFamily:"'Fraunces',serif",fontSize:17,color:css.text,lineHeight:1.1}}>CivicAI <span style={{fontSize:11,fontFamily:"'JetBrains Mono',monospace",color:accentColor,background:`${accentColor}18`,padding:"2px 7px",borderRadius:4,fontWeight:700}}>{user.role.toUpperCase()}</span></div>
          </div>
        </div>
        <nav style={{display:"flex",gap:2,flex:1,overflowX:"auto",padding:"0 8px"}}>
          {tabs.map(([v,i,l])=>(
            <button key={v} className={`nav-tab${tab===v?" active":""}`} onClick={()=>setTab(v)} style={{color:tab===v?"#fff":css.text2,background:tab===v?accentColor:"transparent"}}>
              {i} {l}
            </button>
          ))}
        </nav>
        <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
          {/* Global Search */}
          <div style={{position:"relative"}}>
            <button className="btn" onClick={()=>setShowSearch(s=>!s)} style={{padding:"7px 10px",background:css.surface2,color:css.text2,border:`1px solid ${css.border}`,fontSize:16}}>🔍</button>
            {showSearch&&(
              <div style={{position:"absolute",right:0,top:"calc(100% + 8px)",width:360,background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,boxShadow:css.shadow,zIndex:300,padding:12}}>
                <input value={globalSearch} onChange={e=>setGlobalSearch(e.target.value)} placeholder="Search complaints, areas, types…" autoFocus style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text,borderRadius:9,width:"100%",marginBottom:10}}/>
                {searchResults.map(c=>(
                  <div key={c.id} className="search-result" onClick={()=>{onSearchSelect(c);setShowSearch(false);setGlobalSearch("");}} style={{color:css.text}}>
                    <span style={{fontSize:20}}>{ICONS[c.type]}</span>
                    <div style={{minWidth:0}}>
                      <div style={{fontSize:13,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.description}</div>
                      <div style={{fontSize:11,color:css.text3}}>📍 {c.area} · Score {c.score}</div>
                    </div>
                    <span className="pill" style={{background:getPri(c.score).bg,color:getPri(c.score).color,flexShrink:0}}>{getPri(c.score).label}</span>
                  </div>
                ))}
                {globalSearch.length>1&&searchResults.length===0&&<div style={{textAlign:"center",padding:"16px",fontSize:13,color:css.text3}}>No results found</div>}
              </div>
            )}
          </div>
          {/* Dark Mode */}
          <button className="btn" onClick={toggleDark} style={{padding:"7px 10px",background:css.surface2,color:css.text2,border:`1px solid ${css.border}`,fontSize:16}}>{dm?"☀️":"🌙"}</button>
          {/* Notifications */}
          <div style={{position:"relative"}} ref={notifRef}>
            <button className="btn" onClick={()=>{setShowNotifs(s=>!s);markAllRead();}} style={{padding:"7px 10px",background:css.surface2,border:`1px solid ${css.border}`,fontSize:16,position:"relative",color:css.text2}}>
              🔔
              {unreadCount>0&&<span style={{position:"absolute",top:-4,right:-4,background:"#ef4444",color:"#fff",borderRadius:"50%",width:18,height:18,fontSize:10,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",animation:"bounceIn .3s"}}>{unreadCount}</span>}
            </button>
            {showNotifs&&(
              <div style={{position:"absolute",right:0,top:"calc(100% + 8px)",width:320,background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,boxShadow:css.shadow,zIndex:300,maxHeight:380,overflow:"auto"}}>
                <div style={{padding:"12px 14px",borderBottom:`1px solid ${css.border}`,fontWeight:700,fontSize:14,color:css.text}}>🔔 Notifications</div>
                {notifications.slice(0,15).map(n=>(
                  <div key={n.id} className="notif-item" style={{borderColor:css.border,color:css.text,background:n.read?css.surface:dm?"rgba(99,102,241,.1)":"rgba(99,102,241,.04)"}}>
                    <div style={{display:"flex",gap:8,alignItems:"flex-start"}}>
                      <span style={{fontSize:18}}>{n.icon}</span>
                      <div>
                        <div style={{fontSize:13,fontWeight:n.read?400:600}}>{n.msg}</div>
                        <div style={{fontSize:11,color:css.text3,marginTop:2}}>{new Date(n.time).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</div>
                      </div>
                    </div>
                  </div>
                ))}
                {notifications.length===0&&<div style={{padding:"24px",textAlign:"center",fontSize:13,color:css.text3}}>No notifications yet</div>}
              </div>
            )}
          </div>
          {/* User chip */}
          <div style={{display:"flex",alignItems:"center",gap:7,background:css.surface2,border:`1px solid ${css.border}`,borderRadius:10,padding:"5px 12px"}}>
            <span style={{fontSize:16}}>{user.avatar}</span>
            <div>
              <div style={{fontSize:12,fontWeight:700,color:css.text,lineHeight:1.2}}>{user.name.split(" ")[0]}</div>
              {user.points!=null&&<div style={{fontSize:10,color:css.text3}}>⭐ {user.points} pts</div>}
            </div>
          </div>
          <button className="btn" onClick={onLogout} style={{padding:"7px 13px",fontSize:12,background:css.surface2,color:css.text2,border:`1px solid ${css.border}`}}>Logout</button>
        </div>
      </div>
    </header>
  );
}

// ══ ADMIN APP ════════════════════════════════════════════════════════════════
function AdminApp({user,complaints,announcements,notifications,unreadCount,dm,css,onLogout,onUpdate,onComment,showToast,pushNotif,toggleDark,markAllRead,onAnnounce,globalSearch,setGlobalSearch,showSearch,setShowSearch,searchResults}) {
  const [tab,setTab]=useState("overview");
  const [modal,setModal]=useState(null);

  const tabs=[["overview","📊","Overview"],["complaints","📋","Complaints"],["analytics","📈","Analytics"],["heatmap","🗺️","Heatmap"],["announcements","📢","Announcements"],["ai","🤖","AI Assist"]];

  const stats={
    total:complaints.length,
    critical:complaints.filter(c=>c.score>=80).length,
    inProgress:complaints.filter(c=>c.status==="in-progress").length,
    escalated:complaints.filter(c=>c.status==="escalated").length,
    resolved:complaints.filter(c=>c.status==="resolved").length,
    pending:complaints.filter(c=>c.status==="pending").length,
    avgScore:complaints.length?Math.round(complaints.reduce((a,c)=>a+c.score,0)/complaints.length):0,
    avgRating:complaints.filter(c=>c.rating).length?Math.round(complaints.filter(c=>c.rating).reduce((a,c)=>a+c.rating,0)/complaints.filter(c=>c.rating).length*10)/10:0,
  };

  return (
    <div>
      <Header user={user} dm={dm} css={css} unreadCount={unreadCount} notifications={notifications} onLogout={onLogout}
        toggleDark={toggleDark} markAllRead={markAllRead} tab={tab} setTab={setTab} tabs={tabs} accentColor="#dc2626"
        globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} showSearch={showSearch} setShowSearch={setShowSearch}
        searchResults={searchResults} onSearchSelect={setModal} />
      {modal&&<ComplaintModal c={modal} onClose={()=>setModal(null)} dm={dm} css={css} isAdmin onUpdate={(id,p)=>{onUpdate(id,p);setModal(m=>m&&m.id===id?{...m,...p}:m);}} onComment={(id,cmt)=>{onComment(id,cmt);setModal(m=>m&&m.id===id?{...m,comments:[...(m.comments||[]),cmt]}:m);}} user={user} showToast={showToast} pushNotif={pushNotif}/>}
      <main style={{maxWidth:1280,margin:"0 auto",padding:"22px 20px"}}>
        {tab==="overview"&&<AdminOverview stats={stats} complaints={complaints} css={css} dm={dm} setModal={setModal} showToast={showToast}/>}
        {tab==="complaints"&&<AdminComplaints complaints={complaints} css={css} dm={dm} setModal={setModal} onUpdate={onUpdate} showToast={showToast} pushNotif={pushNotif}/>}
        {tab==="analytics"&&<AdminAnalytics complaints={complaints} css={css} dm={dm} stats={stats}/>}
        {tab==="heatmap"&&<Heatmap complaints={complaints} css={css} dm={dm} setModal={setModal}/>}
        {tab==="announcements"&&<AdminAnnouncements announcements={announcements} css={css} dm={dm} onAnnounce={onAnnounce} user={user} showToast={showToast}/>}
        {tab==="ai"&&<AIAssist complaints={complaints} css={css} dm={dm} user={user}/>}
      </main>
    </div>
  );
}

function AdminOverview({stats,complaints,css,dm,setModal,showToast}) {
  return (
    <div>
      <div className="anim" style={{background:"linear-gradient(135deg,#7f1d1d,#dc2626,#ef4444)",borderRadius:18,padding:"22px 28px",marginBottom:22,color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:26,marginBottom:4}}>Control Panel</div>
          <div style={{fontSize:14,opacity:.85}}>{stats.critical} critical · {stats.escalated} escalated · {stats.pending} pending action</div>
          <div style={{display:"flex",gap:16,marginTop:12}}>
            <div style={{fontSize:11,opacity:.7}}>⭐ Avg Rating: {stats.avgRating||"N/A"}</div>
            <div style={{fontSize:11,opacity:.7}}>📊 Avg Score: {stats.avgScore}</div>
          </div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:52,fontWeight:900,lineHeight:1}}>{stats.critical}</div>
          <div style={{fontSize:12,opacity:.7,marginTop:2}}>Critical Issues</div>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:12,marginBottom:22}}>
        {[{l:"Total",v:stats.total,c:"#6366f1",bg:"#eef2ff",i:"📋"},{l:"Critical",v:stats.critical,c:"#dc2626",bg:"#fef2f2",i:"🚨"},{l:"Escalated",v:stats.escalated,c:"#b91c1c",bg:"#ffebee",i:"⬆️"},{l:"In Progress",v:stats.inProgress,c:"#1d4ed8",bg:"#eff6ff",i:"⚙️"},{l:"Resolved",v:stats.resolved,c:"#15803d",bg:"#f0fdf4",i:"✅"},{l:"Avg Score",v:stats.avgScore,c:"#7c3aed",bg:"#f5f3ff",i:"📈"}].map(s=>(
          <div key={s.l} className="card-hover" style={{background:dm?css.surface:s.bg,border:`1px solid ${s.c}22`,borderRadius:14,padding:"16px 18px",cursor:"default"}}>
            <div style={{fontSize:11,color:s.c,fontWeight:700,letterSpacing:.5,marginBottom:8}}>{s.l.toUpperCase()}</div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end"}}>
              <div style={{fontSize:28,fontWeight:800,color:s.c,lineHeight:1}}>{s.v}</div>
              <div style={{fontSize:20}}>{s.i}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:20}}>
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22}}>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:18,color:css.text,marginBottom:16}}>🔴 Priority Queue</div>
          {complaints.filter(c=>c.status!=="resolved"&&c.status!=="rejected").slice(0,7).map((c,i)=>{
            const pri=getPri(c.score);const st=STATUS_CFG[c.status];
            return (
              <div key={c.id} onClick={()=>setModal(c)} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 0",borderBottom:`1px solid ${css.border}`,cursor:"pointer"}}>
                <div style={{fontSize:13,fontWeight:900,color:i<2?"#dc2626":"#ea580c",width:22}}>#{i+1}</div>
                <div style={{fontSize:22}}>{ICONS[c.type]}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:600,color:css.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.description}</div>
                  <div style={{fontSize:11,color:css.text3,marginTop:2}}>{c.area} · {c.assignedTo||"Unassigned"} · 👆{c.votes}</div>
                </div>
                <span className="pill" style={{background:pri.bg,color:pri.color,flexShrink:0}}>{pri.label}</span>
                <span className="pill" style={{background:st.bg,color:st.color,flexShrink:0}}>{st.icon}</span>
              </div>
            );
          })}
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{background:"linear-gradient(135deg,#1e3a8a,#2563eb)",borderRadius:14,padding:"18px 20px",color:"#fff"}}>
            <div style={{fontSize:11,opacity:.7,letterSpacing:.5,marginBottom:8}}>RESOLUTION RATE</div>
            <div style={{fontSize:38,fontWeight:800,lineHeight:1}}>{stats.total?Math.round((stats.resolved/stats.total)*100):0}%</div>
            <div style={{background:"rgba(255,255,255,.2)",borderRadius:6,height:8,overflow:"hidden",marginTop:12}}>
              <div style={{height:"100%",background:"#fff",width:`${stats.total?(stats.resolved/stats.total)*100:0}%`,transition:"width 1s",borderRadius:6}}/>
            </div>
            <div style={{fontSize:11,opacity:.6,marginTop:8}}>⭐ Satisfaction: {stats.avgRating||"—"}/5</div>
          </div>
          <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:18}}>
            <div style={{fontFamily:"'Fraunces',serif",fontSize:16,color:css.text,marginBottom:14}}>⚡ Quick Actions</div>
            {[{l:"Export PDF Report",i:"📄"},{l:"Bulk Escalate Critical",i:"🚨"},{l:"Send Field Alert",i:"📨"},{l:"Auto-Assign Teams",i:"👷"},{l:"Clear Resolved",i:"🗑️"}].map(a=>(
              <button key={a.l} className="btn" onClick={()=>showToast(`${a.i} ${a.l} — done!`)} style={{display:"flex",width:"100%",padding:"9px 13px",marginBottom:7,background:css.surface2,color:css.text,border:`1px solid ${css.border}`,fontSize:12,textAlign:"left",gap:8}}>
                <span style={{fontSize:16}}>{a.i}</span>{a.l}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminComplaints({complaints,css,dm,setModal,onUpdate,showToast,pushNotif}) {
  const [search,setSearch]=useState("");
  const [ft,setFt]=useState("all");
  const [fs,setFs]=useState("all");
  const [fp,setFp]=useState("all");
  const [sort,setSort]=useState("score");
  const [assignId,setAssignId]=useState(null);

  const filtered=complaints.filter(c=>{
    if(search&&!c.description.toLowerCase().includes(search.toLowerCase())&&!(c.area||"").toLowerCase().includes(search.toLowerCase()))return false;
    if(ft!=="all"&&c.type!==ft)return false;
    if(fs!=="all"&&c.status!==fs)return false;
    if(fp==="critical"&&c.score<80)return false;
    if(fp==="high"&&(c.score<60||c.score>=80))return false;
    if(fp==="medium"&&(c.score<40||c.score>=60))return false;
    if(fp==="low"&&c.score>=40)return false;
    return true;
  }).sort((a,b)=>sort==="score"?b.score-a.score:sort==="votes"?b.votes-a.votes:sort==="date"?new Date(b.submittedAt)-new Date(a.submittedAt):b.reports-a.reports);

  return (
    <div>
      <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:18}}>All Complaints</div>
      <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:"12px 16px",marginBottom:14,display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search…" style={{flex:1,minWidth:140,background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}/>
        {[{v:ft,set:setFt,opts:[["all","All Types"],...Object.keys(SEVERITY).map(t=>[t,`${ICONS[t]} ${t}`])]},{v:fs,set:setFs,opts:[["all","All Status"],...Object.entries(STATUS_CFG).map(([s,c])=>[s,`${c.icon} ${c.label}`])]},{v:fp,set:setFp,opts:[["all","All Priority"],["critical","🔴 Critical"],["high","🟠 High"],["medium","🟡 Medium"],["low","🟢 Low"]]},{v:sort,set:setSort,opts:[["score","Sort: Score"],["votes","Sort: Votes"],["date","Sort: Date"],["reports","Sort: Reports"]]}].map((s,i)=>(
          <select key={i} value={s.v} onChange={e=>s.set(e.target.value)} style={{width:"auto",fontSize:12,background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}>
            {s.opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}
          </select>
        ))}
        <span style={{fontSize:12,color:css.text3,fontWeight:600}}>{filtered.length} shown</span>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {filtered.map((c,i)=>{
          const pri=getPri(c.score);const st=STATUS_CFG[c.status];
          return (
            <div key={c.id} className="c-row" style={{background:css.surface,border:`1.5px solid ${css.border}`}}>
              <div style={{position:"absolute",left:0,top:0,bottom:0,width:4,background:pri.ring,borderRadius:"4px 0 0 4px"}}/>
              <div style={{display:"flex",alignItems:"flex-start",gap:12,paddingLeft:10}} onClick={()=>setModal(c)} >
                <div style={{fontSize:11,color:css.text3,fontWeight:700,width:22,paddingTop:2}}>#{i+1}</div>
                <div style={{fontSize:24}}>{ICONS[c.type]}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:600,color:css.text,marginBottom:4,lineHeight:1.4}}>{c.description}</div>
                  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                    <span style={{fontSize:12,color:css.text2}}>📍 {c.area}</span>
                    <span style={{fontSize:12,color:css.text3}}>👤 {c.submittedBy}</span>
                    <span style={{fontSize:12,color:css.text3}}>👆 {c.votes}</span>
                    <span style={{fontSize:12,color:css.text3}}>💬 {(c.comments||[]).length}</span>
                    {c.assignedTo&&<span className="pill" style={{background:"#eff6ff",color:"#1d4ed8"}}>👷 {c.assignedTo}</span>}
                    {c.weatherRisk&&<span className="pill" style={{background:"#eff6ff",color:"#1d4ed8"}}>🌧</span>}
                    {c.rating&&<span className="pill" style={{background:"#fefce8",color:"#ca8a04"}}>⭐{c.rating}</span>}
                  </div>
                </div>
                <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6,flexShrink:0}}>
                  <ScoreRing score={c.score} size={46} css={css}/>
                  <span className="pill" style={{background:st.bg,color:st.color}}>{st.icon} {st.label}</span>
                </div>
              </div>
              {/* Inline admin controls */}
              <div style={{display:"flex",gap:6,marginTop:10,paddingLeft:46,flexWrap:"wrap"}}>
                {Object.entries(STATUS_CFG).map(([s,cfg])=>(
                  <button key={s} className="btn" onClick={()=>{onUpdate(c.id,{status:s});showToast(`#${c.id} → ${cfg.label}`);pushNotif(`Complaint #${c.id} updated to ${cfg.label}`,cfg.icon);}} style={{padding:"5px 10px",fontSize:11,background:c.status===s?cfg.bg:css.surface2,color:c.status===s?cfg.color:css.text3,border:`1px solid ${c.status===s?cfg.color+"44":css.border}`}}>
                    {cfg.icon} {cfg.label}
                  </button>
                ))}
                <select value={c.assignedTo||""} onChange={e=>{onUpdate(c.id,{assignedTo:e.target.value});showToast(`Assigned to ${e.target.value}`);}} style={{fontSize:11,padding:"5px 8px",width:"auto",background:css.surface2,border:`1px solid ${css.border}`,color:css.text,borderRadius:8}}>
                  <option value="">Assign Team…</option>
                  {FIELD_TEAMS.map(t=><option key={t} value={t}>{t}</option>)}
                </select>
                <select value={c.department||""} onChange={e=>{onUpdate(c.id,{department:e.target.value});}} style={{fontSize:11,padding:"5px 8px",width:"auto",background:css.surface2,border:`1px solid ${css.border}`,color:css.text,borderRadius:8}}>
                  <option value="">Assign Dept…</option>
                  {DEPARTMENTS.map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdminAnalytics({complaints,css,dm,stats}) {
  const typeStats=Object.keys(SEVERITY).map(t=>({t,cnt:complaints.filter(c=>c.type===t).length,avg:complaints.filter(c=>c.type===t).length?Math.round(complaints.filter(c=>c.type===t).reduce((a,c)=>a+c.score,0)/complaints.filter(c=>c.type===t).length):0})).filter(x=>x.cnt>0);
  const areaStats=[...new Set(complaints.map(c=>c.area).filter(Boolean))].map(a=>({a,cnt:complaints.filter(c=>c.area===a).length,avg:Math.round(complaints.filter(c=>c.area===a).reduce((a,c)=>a+c.score,0)/complaints.filter(c=>c.area===a).length),resolved:complaints.filter(c=>c.area===a&&c.status==="resolved").length})).sort((a,b)=>b.avg-a.avg);
  const teamStats=FIELD_TEAMS.map(t=>({t,assigned:complaints.filter(c=>c.assignedTo===t).length,resolved:complaints.filter(c=>c.assignedTo===t&&c.status==="resolved").length})).filter(x=>x.assigned>0);
  return (
    <div>
      <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:22}}>Analytics & Insights</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:18,marginBottom:18}}>
        {/* Type */}
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22}}>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:17,color:css.text,marginBottom:16}}>By Issue Type</div>
          {typeStats.map(x=>(
            <div key={x.t} style={{marginBottom:13}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                <span style={{fontSize:13,fontWeight:600,color:css.text,textTransform:"capitalize"}}>{ICONS[x.t]} {x.t}</span>
                <div style={{display:"flex",gap:5}}>
                  <span className="pill" style={{background:"#eff6ff",color:"#1d4ed8"}}>{x.cnt}</span>
                  <span className="pill" style={{background:getPri(x.avg).bg,color:getPri(x.avg).color}}>avg {x.avg}</span>
                </div>
              </div>
              <div className="progress-bar" style={{background:css.surface2}}>
                <div className="progress-fill" style={{width:`${complaints.length?(x.cnt/complaints.length)*100:0}%`,background:TYPE_COLORS[x.t]||"#6366f1"}}/>
              </div>
            </div>
          ))}
        </div>
        {/* Area */}
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22}}>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:17,color:css.text,marginBottom:16}}>📍 Area Hotspots</div>
          {areaStats.map((a,i)=>{
            const pri=getPri(a.avg);
            return (
              <div key={a.a} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 0",borderBottom:`1px solid ${css.border}`}}>
                <div style={{width:26,height:26,borderRadius:"50%",background:pri.bg,border:`2px solid ${pri.ring}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:pri.color,flexShrink:0}}>{i+1}</div>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:600,color:css.text}}>{a.a}</div>
                  <div style={{fontSize:11,color:css.text3}}>{a.cnt} issues · {a.resolved} resolved</div>
                </div>
                <span className="pill" style={{background:pri.bg,color:pri.color}}>avg {a.avg}</span>
              </div>
            );
          })}
        </div>
        {/* Status + Teams */}
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22,flex:1}}>
            <div style={{fontFamily:"'Fraunces',serif",fontSize:17,color:css.text,marginBottom:14}}>Status Funnel</div>
            {Object.entries(STATUS_CFG).map(([s,cfg])=>{
              const cnt=complaints.filter(c=>c.status===s).length;
              return (
                <div key={s} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 12px",borderRadius:9,background:cfg.bg,border:`1px solid ${cfg.color}22`,marginBottom:8}}>
                  <span style={{fontSize:13,fontWeight:700,color:cfg.color}}>{cfg.icon} {cfg.label}</span>
                  <span style={{fontSize:20,fontWeight:800,color:cfg.color}}>{cnt}</span>
                </div>
              );
            })}
          </div>
          {teamStats.length>0&&(
            <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22}}>
              <div style={{fontFamily:"'Fraunces',serif",fontSize:17,color:css.text,marginBottom:14}}>👷 Team Performance</div>
              {teamStats.map(t=>(
                <div key={t.t} style={{marginBottom:10}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                    <span style={{fontSize:12,fontWeight:600,color:css.text}}>{t.t}</span>
                    <span style={{fontSize:12,color:css.text3}}>{t.resolved}/{t.assigned} resolved</span>
                  </div>
                  <div className="progress-bar" style={{background:css.surface2}}>
                    <div className="progress-fill" style={{width:`${t.assigned?(t.resolved/t.assigned)*100:0}%`,background:"#16a34a"}}/>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* KPI Cards */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14}}>
        {[{l:"Avg Response",v:"6.2h",d:"-34%",g:true},{l:"Satisfaction",v:`${stats.avgRating||"—"}/5`,d:"+0.4",g:true},{l:"Critical Backlog",v:stats.critical,d:stats.critical>2?"+1":"-2",g:stats.critical<=2},{l:"AI Accuracy",v:"94%",d:"+3%",g:true}].map(k=>(
          <div key={k.l} style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:"16px 18px"}}>
            <div style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,marginBottom:8}}>{k.l.toUpperCase()}</div>
            <div style={{fontSize:26,fontWeight:800,color:css.text,lineHeight:1}}>{k.v}</div>
            <div style={{fontSize:12,fontWeight:700,color:k.g?"#16a34a":"#dc2626",marginTop:6}}>{k.d} vs last month</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Heatmap({complaints,css,dm,setModal}) {
  const areas=[...new Set(complaints.map(c=>c.area).filter(Boolean))];
  const types=Object.keys(SEVERITY);
  return (
    <div>
      <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:6}}>Issue Heatmap</div>
      <div style={{fontSize:14,color:css.text2,marginBottom:22}}>Visual distribution of complaints by area and type. Darker = higher average priority score.</div>
      <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22,overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"separate",borderSpacing:4}}>
          <thead>
            <tr>
              <th style={{fontSize:11,color:css.text3,fontWeight:700,padding:"6px 8px",textAlign:"left"}}>AREA ↓ / TYPE →</th>
              {types.map(t=><th key={t} style={{fontSize:11,color:css.text3,fontWeight:700,padding:"6px 4px",textAlign:"center",whiteSpace:"nowrap"}}>{ICONS[t]}<br/>{t}</th>)}
              <th style={{fontSize:11,color:css.text3,fontWeight:700,padding:"6px 8px",textAlign:"center"}}>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {areas.map(area=>(
              <tr key={area}>
                <td style={{fontSize:12,fontWeight:700,color:css.text,padding:"4px 8px",whiteSpace:"nowrap"}}>{area}</td>
                {types.map(type=>{
                  const cs=complaints.filter(c=>c.area===area&&c.type===type);
                  const avg=cs.length?Math.round(cs.reduce((a,c)=>a+c.score,0)/cs.length):0;
                  const intensity=avg/100;
                  const col=cs.length?`rgba(220,38,38,${.1+intensity*.8})`:"transparent";
                  return (
                    <td key={type} style={{padding:"3px 4px",textAlign:"center"}}>
                      {cs.length>0?(
                        <div className="heatmap-cell" onClick={()=>setModal(cs[0])} title={`${area} · ${type}: ${cs.length} complaints, avg score ${avg}`}
                          style={{background:col,borderRadius:6,padding:"6px 4px",minWidth:36}}>
                          <div style={{fontSize:14,fontWeight:800,color:avg>=60?"#fff":css.text}}>{cs.length}</div>
                          <div style={{fontSize:9,color:avg>=60?"rgba(255,255,255,.8)":css.text3}}>{avg}</div>
                        </div>
                      ):(
                        <div style={{background:dm?"rgba(255,255,255,.02)":"rgba(0,0,0,.03)",borderRadius:6,padding:"6px 4px",minWidth:36,opacity:.3}}>
                          <div style={{fontSize:11,color:css.text3}}>—</div>
                        </div>
                      )}
                    </td>
                  );
                })}
                <td style={{padding:"3px 8px",textAlign:"center"}}>
                  <div style={{background:"#6366f118",border:"1px solid #6366f133",borderRadius:6,padding:"6px 8px"}}>
                    <div style={{fontSize:14,fontWeight:800,color:"#6366f1"}}>{complaints.filter(c=>c.area===area).length}</div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{display:"flex",alignItems:"center",gap:8,marginTop:16,fontSize:12,color:css.text3}}>
          <span>Low</span>
          {[.1,.3,.5,.7,.9].map(i=><div key={i} style={{width:24,height:12,background:`rgba(220,38,38,${i})`,borderRadius:3}}/>)}
          <span>High</span>
          <span style={{marginLeft:16}}>Cell shows: count / avg score</span>
        </div>
      </div>
    </div>
  );
}

function AdminAnnouncements({announcements,css,dm,onAnnounce,user,showToast}) {
  const [form,setForm]=useState({title:"",body:"",type:"update"});
  const [showForm,setShowForm]=useState(false);
  const submit=()=>{
    if(!form.title||!form.body){showToast("Fill all fields","error");return;}
    onAnnounce({...form,id:Date.now(),postedAt:new Date().toISOString(),postedBy:user.name});
    setForm({title:"",body:"",type:"update"});setShowForm(false);showToast("📢 Announcement published!");
  };
  const typeColor={update:"#2563eb",maintenance:"#d97706",emergency:"#dc2626",info:"#16a34a"};
  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text}}>Announcements</div>
        <button className="btn" onClick={()=>setShowForm(s=>!s)} style={{padding:"10px 18px",background:"#6366f1",color:"#fff",fontSize:13}}>+ New Announcement</button>
      </div>
      {showForm&&(
        <div className="anim" style={{background:css.surface,border:`1.5px solid #6366f144`,borderRadius:16,padding:22,marginBottom:20}}>
          <div style={{fontWeight:700,color:css.text,marginBottom:14,fontSize:15}}>📝 New Announcement</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}>
            <div>
              <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>TITLE</label>
              <input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Announcement title…" style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}/>
            </div>
            <div>
              <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>TYPE</label>
              <select value={form.type} onChange={e=>setForm({...form,type:e.target.value})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}>
                {["update","maintenance","emergency","info"].map(t=><option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div style={{marginBottom:14}}>
            <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>BODY</label>
            <textarea value={form.body} onChange={e=>setForm({...form,body:e.target.value})} rows={3} placeholder="Write the announcement…" style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text,resize:"vertical"}}/>
          </div>
          <div style={{display:"flex",gap:10}}>
            <button className="btn" onClick={submit} style={{padding:"10px 22px",background:"#6366f1",color:"#fff",fontSize:13}}>Publish</button>
            <button className="btn" onClick={()=>setShowForm(false)} style={{padding:"10px 18px",background:css.surface2,color:css.text2,border:`1px solid ${css.border}`,fontSize:13}}>Cancel</button>
          </div>
        </div>
      )}
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        {announcements.map(a=>(
          <div key={a.id} className="card-hover" style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:20,borderLeft:`4px solid ${typeColor[a.type]||"#6366f1"}`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div>
                <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:6}}>
                  <span className="pill" style={{background:`${typeColor[a.type]||"#6366f1"}18`,color:typeColor[a.type]||"#6366f1",textTransform:"capitalize"}}>{a.type}</span>
                  <span style={{fontSize:11,color:css.text3}}>{new Date(a.postedAt).toLocaleDateString("en-IN")}</span>
                </div>
                <div style={{fontSize:15,fontWeight:700,color:css.text,marginBottom:6}}>{a.title}</div>
                <div style={{fontSize:13,color:css.text2,lineHeight:1.6}}>{a.body}</div>
                <div style={{fontSize:11,color:css.text3,marginTop:8}}>By {a.postedBy}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AIAssist({complaints,css,dm,user}) {
  const [msgs,setMsgs]=useState([]);
  const [input,setInput]=useState("");
  const [loading,setLoading]=useState(false);
  const ref=useRef(null);
  useEffect(()=>{if(ref.current)ref.current.scrollTop=ref.current.scrollHeight;},[msgs]);
  const send=async()=>{
    if(!input.trim())return;
    const m=input.trim();setInput("");
    setMsgs(p=>[...p,{r:"user",t:m}]);setLoading(true);
    const summary=complaints.slice(0,10).map(c=>`[${c.type}]${c.area}:score=${c.score},status=${c.status},assigned=${c.assignedTo||"none"}`).join(";");
    try{
      const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:800,system:`You are CivicAI, a smart assistant for municipal admin officers. Be concise, practical, and action-focused. Top complaints: ${summary}`,messages:[{role:"user",content:m}]})});
      const d=await res.json();
      setMsgs(p=>[...p,{r:"ai",t:(d.content&&d.content[0]&&d.content[0].text)||"Unable to respond."}]);
    }catch{setMsgs(p=>[...p,{r:"ai",t:"Connection error. Please try again."}]);}
    setLoading(false);
  };
  const prompts=["What are today's most urgent issues?","Which area needs most attention?","Summarize all critical complaints","Give me a weekly action plan","Which team is performing best?","What patterns do you see in the data?"];
  return (
    <div style={{display:"grid",gridTemplateColumns:"1fr 280px",gap:22}}>
      <div>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:4}}>AI Command Center</div>
        <div style={{fontSize:14,color:css.text2,marginBottom:18}}>Ask CivicAI anything about complaints, patterns, and priorities.</div>
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,display:"flex",flexDirection:"column",height:520}}>
          <div ref={ref} style={{flex:1,overflow:"auto",padding:20,display:"flex",flexDirection:"column",gap:12}}>
            {msgs.length===0&&<div style={{textAlign:"center",padding:"48px 20px"}}>
              <div style={{fontSize:44,marginBottom:12}}>🤖</div>
              <div style={{fontSize:15,fontWeight:700,color:css.text,marginBottom:6}}>CivicAI Admin Assistant</div>
              <div style={{fontSize:13,color:css.text3}}>Ask me anything about your complaint data.</div>
            </div>}
            {msgs.map((m,i)=>(
              <div key={i} style={{alignSelf:m.r==="user"?"flex-end":"flex-start",background:m.r==="user"?"#6366f1":css.surface2,color:m.r==="user"?"#fff":css.text,borderRadius:m.r==="user"?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"10px 14px",fontSize:13,lineHeight:1.6,maxWidth:"85%",border:m.r==="ai"?`1px solid ${css.border}`:"none",whiteSpace:"pre-wrap"}}>
                {m.t}
              </div>
            ))}
            {loading&&<div style={{alignSelf:"flex-start",background:css.surface2,borderRadius:"16px 16px 16px 4px",padding:"10px 14px",fontSize:13,color:css.text3,border:`1px solid ${css.border}`}}>🤖 Thinking…</div>}
          </div>
          <div style={{padding:"12px 14px",borderTop:`1px solid ${css.border}`,display:"flex",gap:8}}>
            <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&!e.shiftKey&&send()} placeholder="Ask about complaints, priorities, or actions…" style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}/>
            <button className="btn" onClick={send} disabled={loading} style={{padding:"0 18px",background:"#6366f1",color:"#fff",flexShrink:0,fontSize:18}}>↑</button>
          </div>
        </div>
      </div>
      <div>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:18,color:css.text,marginBottom:14}}>Suggested Prompts</div>
        {prompts.map(p=>(
          <button key={p} className="btn" onClick={()=>setInput(p)} style={{display:"block",width:"100%",padding:"10px 13px",marginBottom:8,background:css.surface,color:css.text,border:`1.5px solid ${css.border}`,fontSize:12,textAlign:"left",borderRadius:10}}>
            💬 {p}
          </button>
        ))}
        <div style={{background:"#fffbeb",border:"1px solid #fde68a",borderRadius:12,padding:"14px 16px",marginTop:8}}>
          <div style={{fontSize:11,color:"#92400e",fontWeight:700,marginBottom:8}}>LIVE CONTEXT</div>
          {[["Total",complaints.length],["Critical",complaints.filter(c=>c.score>=80).length],["Unassigned",complaints.filter(c=>!c.assignedTo&&c.status!=="resolved").length],["Avg Score",complaints.length?Math.round(complaints.reduce((a,c)=>a+c.score,0)/complaints.length):0]].map(([k,v])=>(
            <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"3px 0",color:"#78350f"}}>
              <span>{k}</span><span style={{fontFamily:"JetBrains Mono,monospace",fontWeight:700}}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ══ CITIZEN APP ══════════════════════════════════════════════════════════════
function CitizenApp({user,complaints,announcements,notifications,unreadCount,dm,css,onLogout,onAdd,onVote,onComment,showToast,pushNotif,toggleDark,markAllRead,onRate,globalSearch,setGlobalSearch,showSearch,setShowSearch,searchResults}) {
  const [tab,setTab]=useState("feed");
  const [modal,setModal]=useState(null);
  const [upvoted,setUpvoted]=useState(()=>new Set(SS.get("civic_upvoted_"+user.username)||[]));
  useEffect(()=>{SS.set(`civic_upvoted_${user.username}`,[...upvoted]);},[upvoted]);

  const tabs=[["feed","🏘️","Feed"],["submit","➕","Submit"],["mine","📋","My Issues"],["track","📍","Track"],["leaderboard","🏆","Leaderboard"],["announcements","📢","Notices"]];
  const myComplaints=complaints.filter(c=>c.citizenUsername===user.username);
  const myVotes=complaints.reduce((s,c)=>upvoted.has(c.id)?s+1:s,0);
  const earnedBadges=BADGES.filter(b=>b.condition(myComplaints.length,myVotes));

  const doVote=(id)=>{
    if(upvoted.has(id)){showToast("Already voted!","warn");return;}
    setUpvoted(s=>new Set([...s,id]));
    onVote(id,user.username);
    showToast("👆 Vote counted!");
  };

  return (
    <div>
      <Header user={{...user,points:(myComplaints.length*20)+(myVotes*5)}} dm={dm} css={css} unreadCount={unreadCount} notifications={notifications} onLogout={onLogout} toggleDark={toggleDark} markAllRead={markAllRead} tab={tab} setTab={setTab} tabs={tabs} accentColor="#16a34a"
        globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} showSearch={showSearch} setShowSearch={setShowSearch} searchResults={searchResults} onSearchSelect={setModal}/>
      {modal&&<ComplaintModal c={modal} onClose={()=>setModal(null)} dm={dm} css={css} isAdmin={false} onVote={doVote} upvoted={upvoted} user={user} onComment={(id,cmt)=>{onComment(id,cmt);setModal(m=>m&&m.id===id?{...m,comments:[...(m.comments||[]),cmt]}:m);}} onRate={onRate} showToast={showToast}/>}
      <main style={{maxWidth:1280,margin:"0 auto",padding:"22px 20px"}}>
        {tab==="feed"&&<CitizenFeed complaints={complaints} announcements={announcements} css={css} dm={dm} setModal={setModal} doVote={doVote} upvoted={upvoted} user={user}/>}
        {tab==="submit"&&<CitizenSubmit user={user} css={css} dm={dm} onAdd={onAdd} showToast={showToast} pushNotif={pushNotif}/>}
        {tab==="mine"&&<CitizenMine myComplaints={myComplaints} css={css} dm={dm} setModal={setModal} setTab={setTab}/>}
        {tab==="track"&&<CitizenTrack myComplaints={myComplaints} css={css} dm={dm} setModal={setModal} onRate={onRate} showToast={showToast}/>}
        {tab==="leaderboard"&&<Leaderboard complaints={complaints} css={css} dm={dm} user={user} earnedBadges={earnedBadges} myComplaints={myComplaints} myVotes={myVotes}/>}
        {tab==="announcements"&&<CitizenAnnouncements announcements={announcements} css={css} dm={dm}/>}
      </main>
    </div>
  );
}

function CitizenFeed({complaints,announcements,css,dm,setModal,doVote,upvoted,user}) {
  const [filter,setFilter]=useState("all");
  const latest=announcements[0];
  const sorted=[...complaints].sort((a,b)=>b.score-a.score);
  const filtered=filter==="all"?sorted:sorted.filter(c=>c.type===filter);
  return (
    <div>
      <div className="anim" style={{background:"linear-gradient(135deg,#14532d,#16a34a)",borderRadius:18,padding:"20px 26px",marginBottom:22,color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:24}}>Welcome, {user.name.split(" ")[0]}! 👋</div>
          <div style={{fontSize:13,opacity:.85,marginTop:5}}>Your community · Your voice · Your city</div>
        </div>
        <div style={{display:"flex",gap:20,textAlign:"center"}}>
          {[{v:complaints.filter(c=>c.status!=="resolved").length,l:"Open"},{v:complaints.filter(c=>c.status==="resolved").length,l:"Resolved"},{v:complaints.filter(c=>c.status==="in-progress").length,l:"In Progress"}].map(s=>(
            <div key={s.l}><div style={{fontSize:26,fontWeight:800,lineHeight:1}}>{s.v}</div><div style={{fontSize:11,opacity:.7}}>{s.l}</div></div>
          ))}
        </div>
      </div>
      {latest&&(
        <div className="anim2" style={{background:dm?"rgba(251,191,36,.1)":"#fffbeb",border:"1.5px solid #fde68a",borderRadius:14,padding:"12px 18px",marginBottom:20,display:"flex",gap:12,alignItems:"center"}}>
          <span style={{fontSize:22}}>📢</span>
          <div style={{flex:1}}>
            <span style={{fontSize:12,fontWeight:700,color:"#92400e",letterSpacing:.3}}>LATEST NOTICE  </span>
            <span style={{fontSize:13,fontWeight:600,color:dm?"#fbbf24":"#78350f"}}>{latest.title}</span>
          </div>
          <span style={{fontSize:11,color:"#d97706",flexShrink:0}}>{new Date(latest.postedAt).toLocaleDateString("en-IN")}</span>
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:"1fr 300px",gap:20}}>
        <div>
          <div style={{display:"flex",gap:6,marginBottom:16,flexWrap:"wrap"}}>
            {[["all","All"],["water","💧"],["road","🛣️"],["electricity","⚡"],["sanitation","🚽"],["garbage","🗑️"]].map(([v,l])=>(
              <button key={v} className="btn" onClick={()=>setFilter(v)} style={{padding:"6px 14px",fontSize:12,background:filter===v?"#16a34a":css.surface,color:filter===v?"#fff":css.text2,border:`1.5px solid ${filter===v?"#16a34a":css.border}`}}>
                {l}
              </button>
            ))}
          </div>
          {filtered.map(c=>{
            const pri=getPri(c.score);const st=STATUS_CFG[c.status];
            return (
              <div key={c.id} className="c-row" style={{background:css.surface,border:`1.5px solid ${css.border}`,marginBottom:10}}>
                <div style={{position:"absolute",left:0,top:0,bottom:0,width:4,background:pri.ring,borderRadius:"4px 0 0 4px"}}/>
                <div style={{display:"flex",gap:12,paddingLeft:10}} onClick={()=>setModal(c)}>
                  <div style={{fontSize:26}}>{ICONS[c.type]}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:14,fontWeight:600,color:css.text,marginBottom:5,lineHeight:1.4}}>{c.description}</div>
                    <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                      <span style={{fontSize:12,color:css.text2}}>📍 {c.area}</span>
                      <span className="pill" style={{background:pri.bg,color:pri.color}}>{pri.label}</span>
                      <span className="pill" style={{background:st.bg,color:st.color}}>{st.icon} {st.label}</span>
                      <span style={{fontSize:12,color:css.text3}}>💬 {(c.comments||[]).length}</span>
                      {c.assignedTo&&<span style={{fontSize:12,color:css.text3}}>👷 {c.assignedTo}</span>}
                    </div>
                  </div>
                  <div style={{flexShrink:0,display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8}}>
                    <ScoreRing score={c.score} size={46} css={css}/>
                    <button className="btn" onClick={e=>{e.stopPropagation();doVote(c.id);}} style={{padding:"5px 11px",fontSize:12,background:upvoted.has(c.id)?"#eff6ff":css.surface2,color:upvoted.has(c.id)?"#2563eb":css.text2,border:`1.5px solid ${upvoted.has(c.id)?"#bfdbfe":css.border}`}}>
                      👆 {c.votes}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:18}}>
            <div style={{fontFamily:"'Fraunces',serif",fontSize:16,color:css.text,marginBottom:14}}>🔥 Most Voted</div>
            {[...complaints].sort((a,b)=>b.votes-a.votes).slice(0,5).map((c,i)=>(
              <div key={c.id} onClick={()=>setModal(c)} style={{display:"flex",gap:10,padding:"9px 0",borderBottom:`1px solid ${css.border}`,cursor:"pointer",alignItems:"center"}}>
                <span style={{fontSize:16}}>{ICONS[c.type]}</span>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:12,fontWeight:600,color:css.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.description}</div>
                  <div style={{fontSize:11,color:css.text3}}>👆 {c.votes} · {c.area}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:18}}>
            <div style={{fontFamily:"'Fraunces',serif",fontSize:16,color:css.text,marginBottom:14}}>📊 City Stats</div>
            {[{l:"Most Reported",v:(Object.entries(complaints.reduce((a,c)=>{a[c.type]=(a[c.type]||0)+1;return a},{})).sort((a,b)=>b[1]-a[1])[0]||[])[0]||"—",i:"📋"},{l:"Worst Area",v:([...new Set(complaints.map(c=>c.area).filter(Boolean))].map(a=>({a,avg:Math.round(complaints.filter(c=>c.area===a).reduce((s,c)=>s+c.score,0)/complaints.filter(c=>c.area===a).length)})).sort((a,b)=>b.avg-a.avg)[0]||{a:"—"}).a,i:"📍"},{l:"Resolution Rate",v:`${complaints.length?Math.round((complaints.filter(c=>c.status==="resolved").length/complaints.length)*100):0}%`,i:"✅"}].map(s=>(
              <div key={s.l} style={{display:"flex",gap:10,padding:"10px 0",borderBottom:`1px solid ${css.border}`,alignItems:"center"}}>
                <span style={{fontSize:18}}>{s.i}</span>
                <div>
                  <div style={{fontSize:11,color:css.text3}}>{s.l}</div>
                  <div style={{fontSize:14,fontWeight:700,color:css.text,textTransform:"capitalize"}}>{s.v}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CitizenSubmit({user,css,dm,onAdd,showToast,pushNotif}) {
  const [form,setForm]=useState({type:"water",description:"",location:"residential",area:user.area||"",reports:1,days:1,weatherRisk:false});
  const [submitting,setSubmitting]=useState(false);
  const [done,setDone]=useState(false);
  const previewScore=calcScore(form);
  const previewPri=getPri(previewScore);
  const doSubmit=async()=>{
    if(!form.description.trim()){showToast("Please add a description","error");return;}
    setSubmitting(true);
    let ai={urgencyTag:"MEDIUM",shortReason:"Needs review",recommendation:"Will be assessed by authorities.",estimatedResolutionHours:48};
    try{
      const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:600,system:`You are a civic complaint triage AI. Return ONLY valid JSON (no markdown) with: urgencyTag ("CRITICAL"|"HIGH"|"MEDIUM"|"LOW"), shortReason (max 8 words), recommendation (1-2 sentences), estimatedResolutionHours (integer).`,messages:[{role:"user",content:`Type:${form.type}\nDesc:${form.description}\nLocation:${form.location}\nArea:${form.area}\nDays:${form.days}\nWeather:${form.weatherRisk}`}]})});
      const d=await res.json();
      ai=JSON.parse(((d.content&&d.content[0]&&d.content[0].text)||"{}").replace(/```json|```/g,"").trim());
    }catch{}
    const score=calcScore(form);
    const nc={...form,id:Date.now(),score,status:score>=80?"escalated":"pending",votes:0,submittedBy:user.name,submittedAt:new Date().toISOString(),citizenUsername:user.username,aiUrgency:ai.urgencyTag,aiReason:ai.shortReason,aiRec:ai.recommendation,eta:ai.estimatedResolutionHours,comments:[],photos:[],rating:null,assignedTo:null,department:null};
    onAdd(nc);
    setForm({type:"water",description:"",location:"residential",area:user.area||"",reports:1,days:1,weatherRisk:false});
    setSubmitting(false);setDone(true);
    showToast(score>=80?"🚨 Critical issue escalated!":"✅ Complaint submitted!");
    pushNotif(`Your ${form.type} complaint was filed with score ${score}`,ICONS[form.type]);
    setTimeout(()=>setDone(false),2500);
  };
  return (
    <div style={{display:"grid",gridTemplateColumns:"1fr 340px",gap:24}}>
      <div>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:26,color:css.text,marginBottom:6}}>File a Complaint</div>
        <div style={{fontSize:14,color:css.text2,marginBottom:20}}>AI will analyze your complaint and assign a priority score automatically.</div>
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:26}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}>
            {[["ISSUE TYPE","type","select",null,Object.keys(SEVERITY).map(t=>({v:t,l:`${ICONS[t]} ${t[0].toUpperCase()+t.slice(1)}`}))],["LOCATION TYPE","location","select",null,Object.keys(LOC_W).map(l=>({v:l,l:l[0].toUpperCase()+l.slice(1)}))]].map(([lbl,key,type,ph,opts])=>(
              <div key={key}>
                <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>{lbl}</label>
                <select value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}>
                  {opts.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div style={{marginBottom:14}}>
            <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>AREA / SECTOR</label>
            <input value={form.area} onChange={e=>setForm({...form,area:e.target.value})} placeholder="e.g. Sector 5, Market Road" style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}/>
          </div>
          <div style={{marginBottom:14}}>
            <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>DESCRIPTION <span style={{color:"#dc2626"}}>*</span></label>
            <textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={4} placeholder="Describe the issue clearly — include exact spot, impact on residents, and severity…" style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text,resize:"vertical"}}/>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14,marginBottom:22}}>
            <div>
              <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>REPORTS FILED</label>
              <input type="number" min="1" max="100" value={form.reports} onChange={e=>setForm({...form,reports:+e.target.value})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}/>
            </div>
            <div>
              <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>DAYS SINCE ISSUE</label>
              <input type="number" min="0" max="60" value={form.days} onChange={e=>setForm({...form,days:+e.target.value})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}/>
            </div>
            <div>
              <label style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>WEATHER RISK?</label>
              <select value={form.weatherRisk?"yes":"no"} onChange={e=>setForm({...form,weatherRisk:e.target.value==="yes"})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}>
                <option value="no">No</option>
                <option value="yes">Yes — worsens in rain</option>
              </select>
            </div>
          </div>
          <button className="btn" onClick={doSubmit} disabled={submitting||done} style={{width:"100%",padding:14,fontSize:15,background:done?"#f0fdf4":"linear-gradient(135deg,#15803d,#16a34a)",color:done?"#16a34a":"#fff",border:done?"1.5px solid #bbf7d0":"none",boxShadow:done?"none":"0 4px 20px rgba(22,163,74,.3)"}}>
            {submitting?"🤖 AI analyzing…":done?"✅ Submitted successfully!":"🚀 Submit & AI-Analyze"}
          </button>
        </div>
      </div>
      <div>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:18,color:css.text,marginBottom:14}}>Live Preview</div>
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:20,marginBottom:14}}>
          <div style={{display:"flex",gap:16,alignItems:"center",marginBottom:14}}>
            <ScoreRing score={previewScore} size={68} css={css}/>
            <div>
              <div style={{fontSize:11,color:css.text3,fontWeight:700,letterSpacing:.5}}>PRIORITY ESTIMATE</div>
              <div style={{fontSize:22,fontWeight:800,color:previewPri.color,marginTop:2}}>{previewPri.label}</div>
              <div style={{fontSize:12,color:css.text3}}>Score: {previewScore}/100</div>
            </div>
          </div>
          <div className="progress-bar" style={{background:css.surface2,marginBottom:10}}>
            <div className="progress-fill" style={{width:`${previewScore}%`,background:`linear-gradient(90deg,${previewPri.accent}88,${previewPri.accent})`}}/>
          </div>
        </div>
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:20}}>
          <div style={{fontSize:14,fontWeight:700,color:css.text,marginBottom:12}}>Score Factors</div>
          {[{l:"Issue Severity",v:SEVERITY[form.type]||10,max:40},{l:"No. of Reports",v:Math.min((form.reports||1)*3.5,20),max:20},{l:"Location Impact",v:LOC_W[form.location]||8,max:20},{l:"Age of Issue",v:Math.min((form.days||0)*4,20),max:20},{l:"Weather Risk",v:form.weatherRisk?10:0,max:10}].map(r=>(
            <div key={r.l} style={{marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:12,color:css.text2}}>{r.l}</span>
                <span style={{fontSize:12,fontFamily:"JetBrains Mono,monospace",fontWeight:700,color:css.text}}>{Math.round(r.v)}/{r.max}</span>
              </div>
              <div className="progress-bar" style={{background:css.surface2}}>
                <div className="progress-fill" style={{width:`${(r.v/r.max)*100}%`,background:"#16a34a"}}/>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CitizenMine({myComplaints,css,dm,setModal,setTab}) {
  return (
    <div>
      <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:20}}>My Complaints</div>
      {myComplaints.length===0?(
        <div style={{textAlign:"center",padding:"60px",background:css.surface,borderRadius:16,border:`1.5px dashed ${css.border}`}}>
          <div style={{fontSize:44,marginBottom:12}}>📭</div>
          <div style={{fontWeight:700,fontSize:16,color:css.text,marginBottom:8}}>No complaints yet</div>
          <button className="btn" onClick={()=>setTab("submit")} style={{padding:"12px 24px",background:"#16a34a",color:"#fff",fontSize:14,marginTop:8}}>+ File a Complaint</button>
        </div>
      ):(
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          {myComplaints.map(c=>{
            const pri=getPri(c.score);const st=STATUS_CFG[c.status];
            return (
              <div key={c.id} className="card-hover" style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:20,cursor:"pointer"}} onClick={()=>setModal(c)}>
                <div style={{display:"flex",gap:14}}>
                  <div style={{fontSize:28}}>{ICONS[c.type]}</div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:600,color:css.text,marginBottom:6,lineHeight:1.4}}>{c.description}</div>
                    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
                      <span style={{fontSize:12,color:css.text2}}>📍 {c.area}</span>
                      <span className="pill" style={{background:st.bg,color:st.color}}>{st.icon} {st.label}</span>
                      <span className="pill" style={{background:pri.bg,color:pri.color}}>{pri.label}</span>
                      <span style={{fontSize:12,color:css.text3}}>{new Date(c.submittedAt).toLocaleDateString("en-IN")}</span>
                      {c.assignedTo&&<span style={{fontSize:12,color:"#1d4ed8"}}>👷 {c.assignedTo}</span>}
                    </div>
                    {c.aiRec&&<div style={{fontSize:12,background:dm?"rgba(251,191,36,.1)":"#fffbeb",border:"1px solid #fde68a",borderRadius:8,padding:"8px 12px",color:dm?"#fbbf24":"#92400e"}}>🤖 {c.aiRec}</div>}
                  </div>
                  <div style={{flexShrink:0,textAlign:"right"}}>
                    <ScoreRing score={c.score} size={52} css={css}/>
                    {c.eta&&<div style={{fontSize:11,color:css.text3,marginTop:6}}>⏱ ETA: {c.eta}h</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CitizenTrack({myComplaints,css,dm,setModal,onRate,showToast}) {
  const steps=["Filed","Assigned","In Progress","Resolved"];
  return (
    <div>
      <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:22}}>Track Status</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:24}}>
        {Object.entries(STATUS_CFG).map(([s,cfg])=>{
          const cnt=myComplaints.filter(c=>c.status===s).length;
          return (
            <div key={s} className="card-hover" style={{background:dm?css.surface:cfg.bg,border:`1px solid ${cfg.color}22`,borderRadius:14,padding:"16px 18px"}}>
              <div style={{fontSize:24,marginBottom:8}}>{cfg.icon}</div>
              <div style={{fontSize:28,fontWeight:800,color:cfg.color,lineHeight:1}}>{cnt}</div>
              <div style={{fontSize:12,color:cfg.color,fontWeight:700,marginTop:4}}>{cfg.label}</div>
            </div>
          );
        })}
      </div>
      {myComplaints.length===0?(
        <div style={{textAlign:"center",padding:"40px",background:css.surface,borderRadius:14,border:`1.5px dashed ${css.border}`,color:css.text3}}>No complaints to track yet.</div>
      ):(
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {myComplaints.map(c=>{
            const pri=getPri(c.score);const st=STATUS_CFG[c.status];
            const step=c.status==="resolved"?3:c.status==="in-progress"||c.status==="escalated"?2:c.assignedTo?1:0;
            return (
              <div key={c.id} style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22}}>
                <div style={{display:"flex",gap:14,marginBottom:16,cursor:"pointer"}} onClick={()=>setModal(c)}>
                  <div style={{fontSize:26}}>{ICONS[c.type]}</div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:600,color:css.text,lineHeight:1.4}}>{c.description}</div>
                    <div style={{fontSize:12,color:css.text3,marginTop:3}}>{c.area} · Filed {new Date(c.submittedAt).toLocaleDateString("en-IN")}</div>
                    {c.assignedTo&&<div style={{fontSize:12,color:"#1d4ed8",marginTop:2}}>👷 {c.assignedTo} {c.department&&`· ${c.department}`}</div>}
                  </div>
                  <div style={{flexShrink:0}}>
                    <ScoreRing score={c.score} size={50} css={css}/>
                  </div>
                </div>
                {/* Timeline */}
                <div style={{display:"flex",alignItems:"center",gap:0}}>
                  {steps.map((s,si)=>(
                    <div key={s} style={{display:"flex",alignItems:"center",flex:si<steps.length-1?1:"none"}}>
                      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                        <div style={{width:30,height:30,borderRadius:"50%",background:si<=step?pri.ring:css.surface2,border:`2px solid ${si<=step?pri.ring:css.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:si<=step?"#fff":css.text3,fontWeight:700,boxShadow:si===step?`0 0 0 4px ${pri.ring}22`:"none",transition:"all .3s",flexShrink:0}}>
                          {si<step?"✓":si+1}
                        </div>
                        <div style={{fontSize:10,color:si<=step?pri.color:css.text3,fontWeight:si===step?700:400,whiteSpace:"nowrap"}}>{s}</div>
                      </div>
                      {si<steps.length-1&&<div style={{flex:1,height:3,background:si<step?pri.ring:css.border,margin:"0 4px -18px",borderRadius:2,transition:"background .3s"}}/>}
                    </div>
                  ))}
                </div>
                {/* Rating for resolved */}
                {c.status==="resolved"&&!c.rating&&(
                  <div style={{marginTop:18,padding:"12px 16px",background:dm?"rgba(234,179,8,.1)":"#fefce8",border:"1px solid #fde047",borderRadius:10,display:"flex",alignItems:"center",gap:10}}>
                    <span style={{fontSize:13,fontWeight:600,color:dm?"#fbbf24":"#854d0e"}}>Rate the resolution:</span>
                    <div style={{display:"flex",gap:4}}>
                      {[1,2,3,4,5].map(r=>(
                        <button key={r} className="star-btn" onClick={()=>{onRate(c.id,r);showToast("⭐ Thank you for rating!");}}>
                          {r<=0?"☆":"⭐"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {c.rating&&(
                  <div style={{marginTop:14,fontSize:13,color:css.text3,display:"flex",gap:6,alignItems:"center"}}>
                    <span>Your rating:</span>
                    {"⭐".repeat(c.rating)}
                    <span style={{opacity:.5}}>{"☆".repeat(5-c.rating)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Leaderboard({complaints,css,dm,user,earnedBadges,myComplaints,myVotes}) {
  const areas=[...new Set(complaints.map(c=>c.area).filter(Boolean))];
  const areaRank=areas.map(a=>({a,resolved:complaints.filter(c=>c.area===a&&c.status==="resolved").length,total:complaints.filter(c=>c.area===a).length})).sort((a,b)=>b.resolved-a.resolved);
  const myPoints=myComplaints.length*20+myVotes*5;
  const allBadges=BADGES;
  return (
    <div>
      <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:22}}>🏆 Leaderboard & Badges</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20,marginBottom:20}}>
        {/* My Stats */}
        <div style={{background:"linear-gradient(135deg,#4f46e5,#7c3aed)",borderRadius:16,padding:24,color:"#fff"}}>
          <div style={{fontSize:11,opacity:.7,letterSpacing:.8,marginBottom:10}}>YOUR CIVIC SCORE</div>
          <div style={{display:"flex",alignItems:"flex-end",gap:4,marginBottom:8}}>
            <div style={{fontSize:52,fontWeight:900,lineHeight:1}}>{myPoints}</div>
            <div style={{fontSize:14,opacity:.7,paddingBottom:8}}>pts</div>
          </div>
          <div style={{display:"flex",gap:20,marginTop:8}}>
            <div><div style={{fontSize:22,fontWeight:800}}>{myComplaints.length}</div><div style={{fontSize:11,opacity:.7}}>Complaints filed</div></div>
            <div><div style={{fontSize:22,fontWeight:800}}>{myVotes}</div><div style={{fontSize:11,opacity:.7}}>Votes cast</div></div>
            <div><div style={{fontSize:22,fontWeight:800}}>{earnedBadges.length}</div><div style={{fontSize:11,opacity:.7}}>Badges earned</div></div>
          </div>
        </div>
        {/* Area Leaderboard */}
        <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22}}>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:17,color:css.text,marginBottom:14}}>📍 Area Resolution Rank</div>
          {areaRank.slice(0,5).map((a,i)=>(
            <div key={a.a} style={{display:"flex",alignItems:"center",gap:12,padding:"9px 0",borderBottom:`1px solid ${css.border}`}}>
              <div style={{width:28,height:28,borderRadius:"50%",background:i===0?"#fde047":i===1?"#e2e8f0":i===2?"#fed7aa":"#f0fdf4",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,color:i===0?"#854d0e":"#475569"}}>{i+1}</div>
              <div style={{flex:1}}>
                <div style={{fontSize:13,fontWeight:600,color:css.text}}>{a.a}</div>
                <div style={{fontSize:11,color:css.text3}}>{a.resolved}/{a.total} resolved</div>
              </div>
              <div style={{fontSize:11,fontWeight:700,color:"#16a34a"}}>{a.total?Math.round((a.resolved/a.total)*100):0}%</div>
            </div>
          ))}
        </div>
      </div>
      {/* Badges */}
      <div style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:16,padding:22}}>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:17,color:css.text,marginBottom:16}}>🎖️ Citizen Badges</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12}}>
          {allBadges.map(b=>{
            const earned=earnedBadges.find(e=>e.id===b.id);
            return (
              <div key={b.id} className="badge-card" style={{background:earned?(dm?"rgba(99,102,241,.15)":"#eef2ff"):css.surface2,border:`2px solid ${earned?"#6366f1":css.border}`,opacity:earned?1:.5}}>
                <div style={{fontSize:36,marginBottom:8}}>{b.icon}</div>
                <div style={{fontSize:13,fontWeight:700,color:earned?"#4f46e5":css.text2}}>{b.label}</div>
                <div style={{fontSize:11,color:css.text3,marginTop:4,lineHeight:1.4}}>{b.desc}</div>
                {earned&&<div style={{fontSize:10,color:"#4f46e5",marginTop:6,fontWeight:700}}>✓ EARNED</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CitizenAnnouncements({announcements,css,dm}) {
  const typeColor={update:"#2563eb",maintenance:"#d97706",emergency:"#dc2626",info:"#16a34a"};
  const typeBg={update:"#eff6ff",maintenance:"#fffbeb",emergency:"#fef2f2",info:"#f0fdf4"};
  return (
    <div>
      <div style={{fontFamily:"'Fraunces',serif",fontSize:24,color:css.text,marginBottom:20}}>📢 Official Announcements</div>
      {announcements.length===0&&<div style={{textAlign:"center",padding:"40px",color:css.text3}}>No announcements yet.</div>}
      {announcements.map(a=>(
        <div key={a.id} className="card-hover" style={{background:css.surface,border:`1px solid ${css.border}`,borderRadius:14,padding:22,marginBottom:12,borderLeft:`4px solid ${typeColor[a.type]||"#6366f1"}`}}>
          <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:8}}>
            <span className="pill" style={{background:dm?`${typeColor[a.type]||"#6366f1"}18`:typeBg[a.type]||"#eef2ff",color:typeColor[a.type]||"#6366f1",textTransform:"capitalize"}}>{a.type}</span>
            <span style={{fontSize:11,color:css.text3}}>{new Date(a.postedAt).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}</span>
          </div>
          <div style={{fontSize:16,fontWeight:700,color:css.text,marginBottom:8}}>{a.title}</div>
          <div style={{fontSize:13,color:css.text2,lineHeight:1.7}}>{a.body}</div>
          <div style={{fontSize:11,color:css.text3,marginTop:10}}>📌 Posted by {a.postedBy}</div>
        </div>
      ))}
    </div>
  );
}

// ══ SHARED COMPLAINT MODAL ══════════════════════════════════════════════════
function ComplaintModal({c,onClose,dm,css,isAdmin,onUpdate,onVote,upvoted,user,onComment,onRate,showToast}) {
  const [activeTab,setActiveTab]=useState("details");
  const [comment,setComment]=useState("");
  const pri=getPri(c.score);const st=STATUS_CFG[c.status];
  const addCmt=()=>{
    if(!comment.trim())return;
    const cmt={user:user.name,text:comment.trim(),time:new Date().toISOString(),role:user.role};
    onComment(c.id,cmt);setComment("");showToast("💬 Comment added!");
  };
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-box" style={{background:css.surface,color:css.text}} onClick={e=>e.stopPropagation()}>
        {/* Header */}
        <div style={{padding:"20px 24px 16px",background:dm?"rgba(255,255,255,.04)":pri.bg,borderRadius:"20px 20px 0 0",borderBottom:`1px solid ${css.border}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
            <div style={{display:"flex",gap:12}}>
              <div style={{fontSize:34}}>{ICONS[c.type]}</div>
              <div>
                <div style={{fontFamily:"'Fraunces',serif",fontSize:20,color:css.text}}>{c.type[0].toUpperCase()+c.type.slice(1)} Complaint</div>
                <div style={{fontSize:12,color:css.text3,marginTop:2}}>#{c.id} · {c.area} · {new Date(c.submittedAt).toLocaleDateString("en-IN")}</div>
                <div style={{display:"flex",gap:8,marginTop:6}}>
                  <span className="pill" style={{background:pri.bg,color:pri.color,border:`1px solid ${pri.ring}22`}}>{pri.label}</span>
                  <span className="pill" style={{background:st.bg,color:st.color}}>{st.icon} {st.label}</span>
                  {c.assignedTo&&<span className="pill" style={{background:"#eff6ff",color:"#1d4ed8"}}>👷 {c.assignedTo}</span>}
                </div>
              </div>
            </div>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <ScoreRing score={c.score} size={56} css={css}/>
              <button onClick={onClose} style={{background:`${css.border}88`,border:"none",width:30,height:30,borderRadius:"50%",cursor:"pointer",fontSize:14,color:css.text2,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
            </div>
          </div>
        </div>
        {/* Tabs */}
        <div style={{display:"flex",borderBottom:`1px solid ${css.border}`,padding:"0 16px"}}>
          {[["details","📋 Details"],["comments","💬 Comments"+((c.comments&&c.comments.length)?` (${c.comments.length})`:"")] ,["ai","🤖 AI Analysis"],...(isAdmin?[["actions","⚙️ Admin Actions"]]:[])]
            .map(([v,l])=>(
              <button key={v} className={`tab-underline${activeTab===v?" active":""}`} onClick={()=>setActiveTab(v)} style={{color:activeTab===v?"#6366f1":css.text3}}>
                {l}
              </button>
            ))
          }
        </div>
        <div style={{padding:"20px 24px"}}>
          {activeTab==="details"&&(
            <div>
              <div style={{fontSize:14,lineHeight:1.7,color:css.text,background:css.surface2,padding:"14px 16px",borderRadius:10,marginBottom:16,border:`1px solid ${css.border}`}}>{c.description}</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:16}}>
                {[["Location",c.location],["Reports",c.reports],["Days Old",c.days],["Upvotes",c.votes],["Weather Risk",c.weatherRisk?"Yes ⚠️":"No"],["ETA",c.eta?`${c.eta}h`:"—"]].map(([k,v])=>(
                  <div key={k} style={{background:css.surface2,borderRadius:9,padding:"10px 13px",border:`1px solid ${css.border}`}}>
                    <div style={{fontSize:10,color:css.text3,fontWeight:700,letterSpacing:.5,marginBottom:3}}>{k.toUpperCase()}</div>
                    <div style={{fontSize:13,fontWeight:600,color:css.text,textTransform:"capitalize"}}>{v}</div>
                  </div>
                ))}
              </div>
              {c.submittedBy&&<div style={{fontSize:12,color:css.text3}}>Filed by: {c.submittedBy}</div>}
              {!isAdmin&&c.status==="resolved"&&!c.rating&&(
                <div style={{marginTop:16,background:dm?"rgba(234,179,8,.1)":"#fefce8",border:"1px solid #fde047",borderRadius:10,padding:"14px 16px"}}>
                  <div style={{fontSize:13,fontWeight:700,color:dm?"#fbbf24":"#854d0e",marginBottom:10}}>⭐ Rate this resolution</div>
                  <div style={{display:"flex",gap:6}}>
                    {[1,2,3,4,5].map(r=>(
                      <button key={r} className="star-btn" onClick={()=>{onRate(c.id,r);showToast("⭐ Feedback recorded!");}}>⭐</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {activeTab==="comments"&&(
            <div>
              <div style={{maxHeight:260,overflowY:"auto",marginBottom:16,display:"flex",flexDirection:"column",gap:10}}>
                {(c.comments||[]).length===0&&<div style={{textAlign:"center",padding:"24px",color:css.text3,fontSize:13}}>No comments yet. Be the first to comment.</div>}
                {(c.comments||[]).map((cmt,i)=>(
                  <div key={i} style={{background:cmt.role==="admin"?dm?"rgba(220,38,38,.1)":"#fef2f2":css.surface2,border:`1px solid ${cmt.role==="admin"?"#fecaca":css.border}`,borderRadius:10,padding:"12px 14px"}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                      <div style={{display:"flex",gap:6,alignItems:"center"}}>
                        <span style={{fontSize:14}}>{cmt.role==="admin"?"👮":"👤"}</span>
                        <span style={{fontSize:13,fontWeight:700,color:cmt.role==="admin"?"#dc2626":css.text}}>{cmt.user}</span>
                        {cmt.role==="admin"&&<span className="pill" style={{background:"#fef2f2",color:"#dc2626",fontSize:10}}>ADMIN</span>}
                      </div>
                      <span style={{fontSize:11,color:css.text3}}>{new Date(cmt.time).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</span>
                    </div>
                    <div style={{fontSize:13,color:css.text,lineHeight:1.6}}>{cmt.text}</div>
                  </div>
                ))}
              </div>
              <div style={{display:"flex",gap:8}}>
                <input value={comment} onChange={e=>setComment(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addCmt()} placeholder="Write a comment…" style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}/>
                <button className="btn" onClick={addCmt} style={{padding:"0 18px",background:"#6366f1",color:"#fff",flexShrink:0,fontSize:15}}>↑</button>
              </div>
            </div>
          )}
          {activeTab==="ai"&&(
            <div>
              {c.aiUrgency?(
                <div style={{background:dm?"rgba(251,191,36,.08)":"#fffbeb",border:"1.5px solid #fde68a",borderRadius:12,padding:16}}>
                  <div style={{fontSize:11,color:"#92400e",fontWeight:700,letterSpacing:.5,marginBottom:10}}>🤖 AI TRIAGE ANALYSIS</div>
                  <div style={{display:"flex",gap:8,marginBottom:10}}>
                    <span className="pill" style={{background:pri.bg,color:pri.color}}>{c.aiUrgency}</span>
                    <span style={{fontSize:13,fontWeight:600,color:dm?"#fbbf24":"#78350f"}}>{c.aiReason}</span>
                  </div>
                  {c.aiRec&&<div style={{fontSize:13,color:dm?"#fbbf24":"#92400e",lineHeight:1.7,background:dm?"rgba(0,0,0,.2)":"#fff",padding:"10px 13px",borderRadius:8,marginBottom:10}}>📋 <strong>Recommendation:</strong> {c.aiRec}</div>}
                  {c.eta&&<div style={{fontSize:12,color:"#1d4ed8",fontWeight:600}}>⏱ Estimated Resolution: {c.eta} hours</div>}
                </div>
              ):<div style={{textAlign:"center",padding:"32px",color:css.text3}}>No AI analysis available for this complaint.</div>}
            </div>
          )}
          {isAdmin&&activeTab==="actions"&&(
            <div>
              <div style={{marginBottom:16}}>
                <div style={{fontSize:12,color:css.text3,fontWeight:700,letterSpacing:.5,marginBottom:8}}>UPDATE STATUS</div>
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  {Object.entries(STATUS_CFG).map(([s,cfg])=>(
                    <button key={s} className="btn" onClick={()=>{onUpdate(c.id,{status:s});showToast(`Status → ${cfg.label}`);}} style={{padding:"8px 14px",fontSize:12,background:c.status===s?cfg.bg:css.surface2,color:c.status===s?cfg.color:css.text2,border:`1.5px solid ${c.status===s?cfg.color+"44":css.border}`}}>
                      {cfg.icon} {cfg.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:16}}>
                <div>
                  <div style={{fontSize:12,color:css.text3,fontWeight:700,letterSpacing:.5,marginBottom:8}}>ASSIGN TEAM</div>
                  <select value={c.assignedTo||""} onChange={e=>onUpdate(c.id,{assignedTo:e.target.value})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}>
                    <option value="">Select team…</option>
                    {FIELD_TEAMS.map(t=><option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <div style={{fontSize:12,color:css.text3,fontWeight:700,letterSpacing:.5,marginBottom:8}}>ASSIGN DEPARTMENT</div>
                  <select value={c.department||""} onChange={e=>onUpdate(c.id,{department:e.target.value})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text}}>
                    <option value="">Select dept…</option>
                    {DEPARTMENTS.map(d=><option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <div style={{fontSize:12,color:css.text3,fontWeight:700,letterSpacing:.5,marginBottom:8}}>SET ETA (hours)</div>
                <input type="number" min="1" max="200" defaultValue={c.eta||24} onChange={e=>onUpdate(c.id,{eta:+e.target.value})} style={{background:css.surface2,border:`1.5px solid ${css.border}`,color:css.text,width:"auto",maxWidth:120}}/>
              </div>
            </div>
          )}
        </div>
        {/* Footer */}
        {!isAdmin&&(
          <div style={{padding:"14px 24px",borderTop:`1px solid ${css.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <button className="btn" onClick={()=>onVote&&onVote(c.id)} style={{padding:"9px 18px",fontSize:13,background:(upvoted&&upvoted.has(c.id))?"#eff6ff":css.surface2,color:(upvoted&&upvoted.has(c.id))?"#2563eb":css.text2,border:`1.5px solid ${(upvoted&&upvoted.has(c.id))?"#bfdbfe":css.border}`}}>
              👆 Upvote ({c.votes})
            </button>
            <span style={{fontSize:12,color:css.text3}}>💬 {(c.comments||[]).length} comments</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Score Ring ────────────────────────────────────────────────────────────────
function ScoreRing({score,size,css}) {
  const pri=getPri(score);
  const r=size/2-5;const circ=2*Math.PI*r;const dash=(score/100)*circ;
  return (
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={pri.bg} strokeWidth={size<52?4:5}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={pri.ring} strokeWidth={size<52?4:5} strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:size<52?11:14,fontWeight:800,color:pri.color,fontFamily:"JetBrains Mono,monospace"}}>{score}</div>
    </div>
  );
}
