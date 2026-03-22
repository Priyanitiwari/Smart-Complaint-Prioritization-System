import { useState, useEffect, useRef, useCallback } from "react";

// ─── Config & Constants ───────────────────────────────────────────────────────
const SEVERITY = { water:40, road:35, electricity:30, sanitation:25, garbage:20, noise:12, other:10 };
const LOC_W = { "hospital zone":20,"main road":18,"school zone":18,"market area":15,"residential":10,"industrial":12,"park/public":8 };
const ICONS = { water:"💧",road:"🛣️",electricity:"⚡",sanitation:"🚽",garbage:"🗑️",noise:"📢",other:"📋" };
const TYPE_COLORS = { water:"#2196f3",road:"#ff9800",electricity:"#f59e0b",sanitation:"#9c27b0",garbage:"#16a34a",noise:"#e91e63",other:"#607d8b" };
const SLA_HOURS = { Critical:4, High:12, Medium:48, Low:120 };
const BADGES = [
  { id:"first",  label:"First Report",   icon:"🌱", desc:"Filed your first complaint",   cond: n => n>=1  },
  { id:"five",   label:"Active Citizen",  icon:"⭐", desc:"Filed 5+ complaints",          cond: n => n>=5  },
  { id:"ten",    label:"Civic Champion",  icon:"🏆", desc:"Filed 10+ complaints",         cond: n => n>=10 },
  { id:"voter",  label:"Community Voice", icon:"🗳️", desc:"Upvoted 5+ issues",            cond: (_,v) => v>=5 },
];

const DEMO_USERS = {
  admin:   { username:"admin",   password:"admin123",   role:"admin",   name:"Raj Kumar",    dept:"Municipal Corp",   avatar:"👮", joined:"2025-01-01" },
  citizen: { username:"citizen", password:"citizen123", role:"citizen", name:"Priya Sharma", area:"Sector 5",         avatar:"👤", joined:"2025-06-15", points:120, complaintsCount:3, votesGiven:7 },
  citizen2:{ username:"meera",   password:"meera123",   role:"citizen", name:"Meera Patel",  area:"Sector 12",        avatar:"👤", joined:"2025-08-20", points:60,  complaintsCount:1, votesGiven:2 },
};

const INIT_COMPLAINTS = [
  { id:1, type:"water",       description:"Major water pipe burst near District Hospital. Ambulance access blocked for 6+ hours.",                      location:"hospital zone", area:"Sector 5",   reports:14, days:1, status:"escalated",   votes:32, weatherRisk:true,  submittedBy:"Priya Sharma", submittedAt:"2026-03-21T09:15:00", citizenUsername:"citizen",  aiUrgency:"CRITICAL", aiReason:"Ambulance access blocked",  aiRec:"Emergency repair crew needed immediately.",          eta:4,  slaBreached:false, comments:[{author:"Admin",text:"Team dispatched",time:"2026-03-21T10:00:00",isAdmin:true}], images:[], category:"Infrastructure" },
  { id:2, type:"electricity", description:"Complete power outage for 2 days. No street lights — multiple accidents after dark.",                         location:"main road",     area:"Sector 12",  reports:9,  days:2, status:"in-progress", votes:21, weatherRisk:false, submittedBy:"Rohan S.",     submittedAt:"2026-03-20T14:30:00", citizenUsername:"citizen2", aiUrgency:"HIGH",     aiReason:"Accident risk at night",    aiRec:"Deploy generator + electrician within 6h.",          eta:12, slaBreached:false, comments:[], images:[], category:"Utilities" },
  { id:3, type:"road",        description:"Deep pothole near City School. 3 children injured this week — parents demanding action.",                     location:"school zone",   area:"Sector 8",   reports:7,  days:5, status:"pending",     votes:45, weatherRisk:false, submittedBy:"Meera R.",     submittedAt:"2026-03-17T08:00:00", citizenUsername:"other",    aiUrgency:"HIGH",     aiReason:"Child safety risk",         aiRec:"Temporary barrier + patch within 24h.",              eta:24, slaBreached:true,  comments:[{author:"Priya Sharma",text:"My kids use this road daily!",time:"2026-03-18T09:00:00",isAdmin:false}], images:[], category:"Roads" },
  { id:4, type:"garbage",     description:"Garbage overflowing for 4 days in main market. Health dept alerted.",                                         location:"market area",   area:"Market Zone",reports:5,  days:4, status:"resolved",    votes:18, weatherRisk:false, submittedBy:"Rohan S.",     submittedAt:"2026-03-18T11:00:00", citizenUsername:"other",    aiUrgency:"MEDIUM",   aiReason:"Hygiene & disease risk",    aiRec:"Emergency clearance + daily collection schedule.",   eta:8,  slaBreached:false, comments:[], images:[], category:"Sanitation" },
  { id:5, type:"sanitation",  description:"Sewer overflow on residential road. Foul smell and health hazard for 20+ families.",                          location:"residential",   area:"Sector 3",   reports:6,  days:3, status:"pending",     votes:12, weatherRisk:true,  submittedBy:"Anita D.",     submittedAt:"2026-03-19T16:00:00", citizenUsername:"other",    aiUrgency:"HIGH",     aiReason:"Public health hazard",      aiRec:"Drain inspection + health advisory for residents.",  eta:16, slaBreached:false, comments:[], images:[], category:"Sanitation" },
  { id:6, type:"road",        description:"Broken sidewalk tiles along 200m stretch. Elderly residents falling regularly.",                              location:"residential",   area:"Sector 2",   reports:3,  days:10,status:"pending",     votes:8,  weatherRisk:false, submittedBy:"Vikram P.",    submittedAt:"2026-03-12T10:00:00", citizenUsername:"other",    aiUrgency:"MEDIUM",   aiReason:"Elderly fall risk",         aiRec:"Schedule tile replacement in next maintenance cycle.",eta:72, slaBreached:true,  comments:[], images:[], category:"Roads" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const calcScore = c => Math.min(100, Math.round((SEVERITY[c.type]||10) + Math.min((c.reports||1)*3.5,20) + (LOC_W[c.location]||8) + Math.min((c.days||0)*4,20) + (c.weatherRisk?10:0)));
const getPri = s => s>=80?{label:"Critical",color:"#d32f2f",bg:"#ffebee",accent:"#ef5350",ring:"#d32f2f"}:s>=60?{label:"High",color:"#e65100",bg:"#fff3e0",accent:"#ff7043",ring:"#e65100"}:s>=40?{label:"Medium",color:"#b45309",bg:"#fffde7",accent:"#fbbf24",ring:"#b45309"}:{label:"Low",color:"#2e7d32",bg:"#e8f5e9",accent:"#66bb6a",ring:"#2e7d32"};
const STATUS_CFG = { pending:{label:"Pending",color:"#78909c",bg:"#eceff1",icon:"⏳"}, "in-progress":{label:"In Progress",color:"#1565c0",bg:"#e3f2fd",icon:"⚙️"}, escalated:{label:"Escalated",color:"#c62828",bg:"#ffebee",icon:"🚨"}, resolved:{label:"Resolved",color:"#2e7d32",bg:"#e8f5e9",icon:"✅"}, rejected:{label:"Rejected",color:"#78909c",bg:"#f5f5f5",icon:"❌"} };
const fmtDate = d => new Date(d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
const fmtTime = d => new Date(d).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
const sGet = k => { try { const d=sessionStorage.getItem(k); return d?JSON.parse(d):null; } catch{return null;} };
const sSet = (k,v) => { try { sessionStorage.setItem(k,JSON.stringify(v)); } catch{} };

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Fraunces:ital,wght@0,400;0,700;1,400&family=JetBrains+Mono:wght@400;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#f2f4f8;--surface:#fff;--surface2:#f0f3fa;--surface3:#e8ecf5;
  --border:#e0e5f0;--border2:#cdd4e8;
  --text:#151929;--text2:#4a5270;--text3:#8892b5;
  --blue:#2563eb;--blue-l:#eff6ff;--blue-m:#bfdbfe;
  --red:#dc2626;--red-l:#fef2f2;
  --green:#16a34a;--green-l:#f0fdf4;
  --amber:#d97706;--amber-l:#fffbeb;
  --purple:#7c3aed;--purple-l:#f5f3ff;
  --sh:0 1px 3px rgba(0,0,0,.07),0 4px 12px rgba(0,0,0,.04);
  --sh-lg:0 8px 32px rgba(0,0,0,.1),0 2px 8px rgba(0,0,0,.06);
  --sh-xl:0 20px 60px rgba(0,0,0,.15);
}
body{background:var(--bg);font-family:'Plus Jakarta Sans',sans-serif;color:var(--text)}
::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-thumb{background:#d0d8ef;border-radius:4px}
.btn{cursor:pointer;border:none;border-radius:10px;font-family:inherit;font-weight:600;transition:all .16s;outline:none}
.btn:hover{filter:brightness(.93);transform:translateY(-1px)}
.btn:active{transform:translateY(0);filter:brightness(.88)}
.btn:disabled{opacity:.5;cursor:not-allowed;transform:none}
.card{background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:var(--sh)}
.card-hover{transition:all .2s}.card-hover:hover{box-shadow:var(--sh-lg);border-color:var(--border2);transform:translateY(-2px)}
input,select,textarea{background:#f8faff;border:1.5px solid var(--border);color:var(--text);border-radius:10px;font-family:inherit;font-size:14px;padding:10px 14px;width:100%;outline:none;transition:all .2s}
input:focus,select:focus,textarea:focus{border-color:var(--blue);box-shadow:0 0 0 3px rgba(37,99,235,.1);background:#fff}
@keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes scaleIn{from{opacity:0;transform:scale(.93)}to{opacity:1;transform:scale(1)}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes slideLeft{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}
.anim{animation:fadeUp .35s ease both}
.badge-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700}
.pill{padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;display:inline-block}
.pbar{height:6px;border-radius:4px;background:var(--surface2);overflow:hidden}
.pbar-fill{height:100%;border-radius:4px;transition:width .9s ease}
.toast{position:fixed;top:20px;right:20px;z-index:9999;padding:13px 18px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:var(--sh-xl);animation:slideLeft .25s ease;max-width:320px;display:flex;align-items:center;gap:10px}
.modal-bg{position:fixed;inset:0;background:rgba(10,15,35,.5);backdrop-filter:blur(8px);z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;animation:fadeIn .18s}
.modal-box{background:var(--surface);border-radius:22px;width:100%;max-width:640px;max-height:92vh;overflow-y:auto;box-shadow:var(--sh-xl);animation:scaleIn .22s}
.nav-tab{padding:9px 16px;border-radius:10px;cursor:pointer;font-size:13px;font-weight:600;transition:all .16s;border:none;background:transparent;color:var(--text2);display:flex;align-items:center;gap:6px;white-space:nowrap}
.nav-tab.active{background:var(--blue);color:#fff;box-shadow:0 2px 10px rgba(37,99,235,.3)}
.nav-tab:hover:not(.active){background:var(--surface2);color:var(--text)}
.crow{background:var(--surface);border:1.5px solid var(--border);border-radius:14px;padding:16px;cursor:pointer;transition:all .2s;position:relative;overflow:hidden}
.crow:hover{border-color:#bfdbfe;box-shadow:var(--sh-lg);transform:translateX(3px)}
.stat-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;transition:all .2s}
.stat-card:hover{box-shadow:var(--sh-lg);transform:translateY(-2px)}
.notif-dot{position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:#ef4444;border:2px solid #fff}
.sla-badge{font-size:10px;font-weight:700;padding:2px 8px;border-radius:6px;display:inline-flex;align-items:center;gap:3px}
.tab-badge{background:#ef4444;color:#fff;font-size:10px;font-weight:800;padding:1px 6px;border-radius:10px;margin-left:4px}
.comment-bubble{background:var(--surface2);border:1px solid var(--border);border-radius:12px 12px 12px 4px;padding:10px 14px;font-size:13px;line-height:1.5}
.comment-bubble.admin{background:#eff6ff;border-color:#bfdbfe;border-radius:12px 12px 4px 12px}
.reward-card{border-radius:14px;padding:16px;text-align:center;transition:all .2s;cursor:default}
.reward-card.earned{box-shadow:0 4px 16px rgba(251,191,36,.3)}
.reward-card:hover{transform:translateY(-2px)}
.live-dot{width:7px;height:7px;border-radius:50%;background:#16a34a;animation:pulse 1.5s infinite;display:inline-block;flex-shrink:0}
.mono{font-family:'JetBrains Mono',monospace}
.serif{font-family:'Fraunces',serif}
.checkbox{width:16px;height:16px;cursor:pointer;accent-color:var(--blue)}
.drag-over{border:2px dashed var(--blue)!important;background:var(--blue-l)!important}
`;

// ══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [user, setUser]           = useState(() => sGet("civic_user"));
  const [complaints, setComplaints] = useState(() => sGet("civic_complaints") || INIT_COMPLAINTS.map(c=>({...c,score:calcScore(c)})));
  const [notifications, setNotifs]  = useState(() => sGet("civic_notifs") || [
    {id:1,text:"New critical complaint in Sector 5",time:"2026-03-21T09:16:00",read:false,type:"critical"},
    {id:2,text:"Complaint #3 has been escalated",time:"2026-03-20T15:00:00",read:false,type:"escalated"},
    {id:3,text:"Your report in Sector 12 is now In Progress",time:"2026-03-20T14:35:00",read:true,type:"update"},
  ]);
  const [toasts, setToasts]   = useState([]);
  const [darkMode, setDarkMode] = useState(() => sGet("civic_dark") || false);

  useEffect(() => { sSet("civic_complaints", complaints); }, [complaints]);
  useEffect(() => { sSet("civic_notifs", notifications); }, [notifications]);
  useEffect(() => { sSet("civic_dark", darkMode); }, [darkMode]);

  const addToast = useCallback((msg, type="success", icon="") => {
    const id = Date.now();
    setToasts(p=>[...p,{id,msg,type,icon}]);
    setTimeout(()=>setToasts(p=>p.filter(t=>t.id!==id)),3500);
  },[]);

  const login  = u => { sSet("civic_user", u); setUser(u); addToast(`Welcome back, ${u.name.split(" ")[0]}! 👋`, "success"); };
  const logout = () => { sessionStorage.removeItem("civic_user"); setUser(null); };

  const pushNotif = (text, type="update") => {
    const n = {id:Date.now(),text,time:new Date().toISOString(),read:false,type};
    setNotifs(p=>[n,...p].slice(0,50));
  };

  const updateComplaint = (id, changes) => setComplaints(p => p.map(c => c.id===id ? {...c,...changes} : c));
  const addComment = (id, comment) => setComplaints(p => p.map(c => c.id===id ? {...c, comments:[...(c.comments||[]),comment]} : c));

  // Dark mode CSS override
  const darkCSS = darkMode ? `
    :root{--bg:#0f1117;--surface:#1a1d27;--surface2:#222636;--surface3:#2a2f44;--border:#2e3349;--border2:#3d4461;--text:#e8ecf8;--text2:#9aa3c8;--text3:#5a6284;--blue-l:#1e2d5a;--blue-m:#1e3a8a;--red-l:#2d1515;--green-l:#0f2a1a;--amber-l:#2a1f0a;--purple-l:#1e1535;}
    body{background:var(--bg)}
    input,select,textarea{background:#1e2236;border-color:#2e3349;color:#e8ecf8}
    input:focus,select:focus,textarea:focus{background:#242840}
    select option{background:#1a1d27}
  ` : "";

  return (
    <div>
      <style>{CSS + darkCSS}</style>
      {/* Toast Stack */}
      <div style={{position:"fixed",top:16,right:16,zIndex:9999,display:"flex",flexDirection:"column",gap:8,pointerEvents:"none"}}>
        {toasts.map(t=>(
          <div key={t.id} className="toast" style={{background: t.type==="error"?"#fef2f2":t.type==="warn"?"#fffbeb":"#f0fdf4", color: t.type==="error"?"#dc2626":t.type==="warn"?"#d97706":"#16a34a", border:`1px solid ${t.type==="error"?"#fecaca":t.type==="warn"?"#fde68a":"#bbf7d0"}`,pointerEvents:"auto"}}>
            {t.icon && <span style={{fontSize:16}}>{t.icon}</span>}
            <span>{t.msg}</span>
          </div>
        ))}
      </div>

      {!user
        ? <LoginPage onLogin={login} darkMode={darkMode} />
        : user.role==="admin"
          ? <AdminApp user={user} complaints={complaints} setComplaints={setComplaints} notifications={notifications} setNotifs={setNotifs} pushNotif={pushNotif} onLogout={logout} toast={addToast} darkMode={darkMode} setDarkMode={setDarkMode} updateComplaint={updateComplaint} addComment={addComment} />
          : <CitizenApp user={user} setUser={u=>{sSet("civic_user",u);setUser(u);}} complaints={complaints} setComplaints={setComplaints} notifications={notifications} setNotifs={setNotifs} pushNotif={pushNotif} onLogout={logout} toast={addToast} darkMode={darkMode} setDarkMode={setDarkMode} updateComplaint={updateComplaint} addComment={addComment} />
      }
    </div>
  );
}

// ══ LOGIN ═════════════════════════════════════════════════════════════════════
function LoginPage({ onLogin }) {
  const [mode, setMode]   = useState("choose");
  const [form, setForm]   = useState({username:"",password:""});
  const [reg,  setReg]    = useState({name:"",username:"",password:"",area:""});
  const [err,  setErr]    = useState("");
  const [loading, setLoading] = useState(false);
  const [show, setShow]   = useState(false);

  const doLogin = () => {
    setErr(""); setLoading(true);
    setTimeout(()=>{
      const u = Object.values(DEMO_USERS).find(u=>u.username===form.username&&u.password===form.password&&u.role===mode);
      if(u) onLogin(u); else setErr("Invalid credentials. Try again.");
      setLoading(false);
    },600);
  };

  const doReg = () => {
    if(!reg.name||!reg.username||!reg.password){setErr("All fields required");return;}
    if(reg.password.length<6){setErr("Password must be 6+ characters");return;}
    onLogin({username:reg.username,password:reg.password,role:"citizen",name:reg.name,area:reg.area||"General",avatar:"👤",joined:new Date().toISOString().slice(0,10),points:0,complaintsCount:0,votesGiven:0});
  };

  return (
    <div style={{minHeight:"100vh",display:"flex",background:"linear-gradient(135deg,#0a0f1e 0%,#0f2027 40%,#1a0533 100%)",position:"relative",overflow:"hidden"}}>
      {/* Animated circles */}
      {[...Array(5)].map((_,i)=><div key={i} style={{position:"absolute",borderRadius:"50%",border:`1px solid rgba(99,102,241,${0.05+i*0.02})`,width:200+i*150,height:200+i*150,top:`${5+i*8}%`,left:`${-10+i*20}%`,pointerEvents:"none",animation:`pulse ${3+i}s infinite`}}/>)}

      <div style={{margin:"auto",width:"100%",maxWidth:440,padding:24,position:"relative",zIndex:1}}>
        {/* Logo */}
        <div style={{textAlign:"center",marginBottom:36,animation:"fadeUp .4s ease"}}>
          <div style={{width:68,height:68,background:"linear-gradient(135deg,#3b82f6,#8b5cf6)",borderRadius:20,display:"flex",alignItems:"center",justifyContent:"center",fontSize:32,margin:"0 auto 14px",boxShadow:"0 12px 40px rgba(99,102,241,.5)"}}>🏙️</div>
          <div className="serif" style={{fontSize:32,color:"#fff",letterSpacing:-.5}}>CivicAI</div>
          <div style={{fontSize:11,color:"rgba(255,255,255,.4)",letterSpacing:2,fontWeight:600,marginTop:4}}>SMART COMPLAINT SYSTEM v2.0</div>
        </div>

        {mode==="choose" && (
          <div style={{animation:"fadeUp .35s ease"}}>
            <p style={{textAlign:"center",color:"rgba(255,255,255,.5)",fontSize:13,marginBottom:16}}>Sign in to continue</p>
            {[{v:"admin",icon:"👮",label:"Admin / Officer",sub:"Municipal authority access",grad:"from #7f1d1d to #dc2626"},{v:"citizen",icon:"👤",label:"Citizen Portal",sub:"Submit & track complaints",grad:"from #14532d to #16a34a"}].map(opt=>(
              <button key={opt.v} className="btn" onClick={()=>setMode(opt.v)} style={{display:"flex",alignItems:"center",gap:14,width:"100%",padding:"18px 22px",marginBottom:12,background:"rgba(255,255,255,.06)",border:"1.5px solid rgba(255,255,255,.12)",color:"#fff",fontSize:15,backdropFilter:"blur(10px)"}}>
                <span style={{fontSize:30,background:"rgba(255,255,255,.08)",padding:"8px 10px",borderRadius:12}}>{opt.icon}</span>
                <div style={{textAlign:"left"}}><div style={{fontWeight:700}}>{opt.label}</div><div style={{fontSize:12,opacity:.5,fontWeight:400,marginTop:2}}>{opt.sub}</div></div>
                <span style={{marginLeft:"auto",opacity:.4,fontSize:18}}>→</span>
              </button>
            ))}
            <button className="btn" onClick={()=>setMode("register")} style={{width:"100%",padding:"13px",background:"transparent",border:"1.5px dashed rgba(255,255,255,.15)",color:"rgba(255,255,255,.4)",fontSize:13,marginTop:4}}>
              + New citizen? Register here
            </button>
            <div style={{background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.08)",borderRadius:12,padding:"14px 16px",marginTop:16}}>
              <div style={{fontSize:11,color:"rgba(255,255,255,.3)",fontWeight:700,letterSpacing:.5,marginBottom:8}}>DEMO LOGIN</div>
              <div style={{fontSize:12,color:"rgba(255,255,255,.5)",display:"flex",gap:16,flexWrap:"wrap"}}>
                <span><b style={{color:"rgba(255,255,255,.7)"}}>Admin:</b> admin / admin123</span>
                <span><b style={{color:"rgba(255,255,255,.7)"}}>Citizen:</b> citizen / citizen123</span>
              </div>
            </div>
          </div>
        )}

        {(mode==="admin"||mode==="citizen") && (
          <div style={{background:"rgba(255,255,255,.06)",border:"1.5px solid rgba(255,255,255,.1)",borderRadius:20,padding:28,backdropFilter:"blur(16px)",animation:"scaleIn .22s ease"}}>
            <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:24}}>
              <button onClick={()=>{setMode("choose");setErr("");setForm({username:"",password:""})}} style={{background:"rgba(255,255,255,.1)",border:"none",color:"#fff",borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:13}}>←</button>
              <div style={{fontSize:15,fontWeight:700,color:"#fff"}}>{mode==="admin"?"👮 Admin Login":"👤 Citizen Login"}</div>
            </div>
            {[["USERNAME","username","text",mode==="admin"?"admin":"citizen"],["PASSWORD","password","password","••••••••"]].map(([lbl,k,t,ph])=>(
              <div key={k} style={{marginBottom:14}}>
                <label style={{fontSize:11,color:"rgba(255,255,255,.4)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>{lbl}</label>
                <div style={{position:"relative"}}>
                  <input type={k==="password"&&!show?"password":t==="text"?"text":"text"} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} onKeyDown={e=>e.key==="Enter"&&doLogin()} placeholder={ph} style={{background:"rgba(255,255,255,.07)",border:"1.5px solid rgba(255,255,255,.12)",color:"#fff"}} />
                  {k==="password" && <button onClick={()=>setShow(s=>!s)} style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"rgba(255,255,255,.4)",cursor:"pointer",fontSize:16}}>{show?"🙈":"👁"}</button>}
                </div>
              </div>
            ))}
            {err && <div style={{background:"rgba(220,38,38,.15)",border:"1px solid rgba(220,38,38,.3)",borderRadius:8,padding:"10px 14px",fontSize:13,color:"#fca5a5",marginBottom:14}}>⚠️ {err}</div>}
            <button className="btn" onClick={doLogin} style={{width:"100%",padding:14,fontSize:15,background:mode==="admin"?"linear-gradient(135deg,#dc2626,#ef4444)":"linear-gradient(135deg,#16a34a,#22c55e)",color:"#fff",boxShadow:"0 4px 20px rgba(0,0,0,.3)"}}>
              {loading?"Signing in...":mode==="admin"?"Sign in as Admin":"Sign in as Citizen"}
            </button>
          </div>
        )}

        {mode==="register" && (
          <div style={{background:"rgba(255,255,255,.06)",border:"1.5px solid rgba(255,255,255,.1)",borderRadius:20,padding:28,backdropFilter:"blur(16px)",animation:"scaleIn .22s ease"}}>
            <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:22}}>
              <button onClick={()=>{setMode("choose");setErr("")}} style={{background:"rgba(255,255,255,.1)",border:"none",color:"#fff",borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:13}}>←</button>
              <div style={{fontSize:15,fontWeight:700,color:"#fff"}}>📝 Create Account</div>
            </div>
            {[["FULL NAME","name","text","Rahul Sharma"],["USERNAME","username","text","rahul123"],["PASSWORD","password","password","Min 6 chars"],["AREA / SECTOR","area","text","Sector 5"]].map(([lbl,k,t,ph])=>(
              <div key={k} style={{marginBottom:12}}>
                <label style={{fontSize:11,color:"rgba(255,255,255,.4)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:5}}>{lbl}</label>
                <input type={t} value={reg[k]} onChange={e=>setReg({...reg,[k]:e.target.value})} placeholder={ph} style={{background:"rgba(255,255,255,.07)",border:"1.5px solid rgba(255,255,255,.12)",color:"#fff"}} />
              </div>
            ))}
            {err && <div style={{background:"rgba(220,38,38,.15)",border:"1px solid rgba(220,38,38,.3)",borderRadius:8,padding:"10px 14px",fontSize:13,color:"#fca5a5",marginBottom:14}}>⚠️ {err}</div>}
            <button className="btn" onClick={doReg} style={{width:"100%",padding:14,fontSize:15,background:"linear-gradient(135deg,#2563eb,#7c3aed)",color:"#fff",boxShadow:"0 4px 20px rgba(0,0,0,.3)",marginTop:4}}>
              Create Account & Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ══ ADMIN APP ══════════════════════════════════════════════════════════════════
function AdminApp({ user, complaints, setComplaints, notifications, setNotifs, pushNotif, onLogout, toast, darkMode, setDarkMode, updateComplaint, addComment }) {
  const [tab, setTab]       = useState("overview");
  const [modal, setModal]   = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [fType, setFType]   = useState("all");
  const [fStatus, setFStatus]= useState("all");
  const [fPri, setFPri]     = useState("all");
  const [sortBy, setSortBy] = useState("score");
  const [showNotifs, setShowNotifs] = useState(false);
  const [chatMsgs, setChatMsgs]   = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [showExport, setShowExport]   = useState(false);
  const chatRef = useRef(null);
  const unread = notifications.filter(n=>!n.read).length;

  useEffect(()=>{if(chatRef.current)chatRef.current.scrollTop=chatRef.current.scrollHeight;},[chatMsgs]);

  const stats = {
    total:     complaints.length,
    critical:  complaints.filter(c=>c.score>=80).length,
    inProgress:complaints.filter(c=>c.status==="in-progress").length,
    escalated: complaints.filter(c=>c.status==="escalated").length,
    resolved:  complaints.filter(c=>c.status==="resolved").length,
    breached:  complaints.filter(c=>c.slaBreached&&c.status!=="resolved").length,
    avgScore:  complaints.length?Math.round(complaints.reduce((a,c)=>a+c.score,0)/complaints.length):0,
    pending:   complaints.filter(c=>c.status==="pending").length,
  };

  const filtered = complaints.filter(c=>{
    if(search && !c.description.toLowerCase().includes(search.toLowerCase()) && !(c.area||"").toLowerCase().includes(search.toLowerCase()) && !(c.submittedBy||"").toLowerCase().includes(search.toLowerCase())) return false;
    if(fType!=="all"&&c.type!==fType) return false;
    if(fStatus!=="all"&&c.status!==fStatus) return false;
    if(fPri!=="all"){const s=c.score;if(fPri==="critical"&&s<80)return false;if(fPri==="high"&&(s<60||s>=80))return false;if(fPri==="medium"&&(s<40||s>=60))return false;if(fPri==="low"&&s>=40)return false;}
    return true;
  }).sort((a,b)=>sortBy==="score"?b.score-a.score:sortBy==="votes"?b.votes-a.votes:sortBy==="reports"?b.reports-a.reports:new Date(b.submittedAt)-new Date(a.submittedAt));

  const bulkUpdateStatus = (status) => {
    if(!selected.size){toast("No complaints selected","warn","⚠️");return;}
    setComplaints(p=>p.map(c=>selected.has(c.id)?{...c,status}:c));
    toast(`${selected.size} complaints updated to "${STATUS_CFG[status].label}"`, "success", "✅");
    pushNotif(`Bulk update: ${selected.size} complaints set to ${STATUS_CFG[status].label}`);
    setSelected(new Set());
  };

  const exportCSV = () => {
    const rows=[["ID","Type","Description","Area","Status","Score","Priority","Reports","Votes","SLA Breached","Submitted At"],...complaints.map(c=>[c.id,c.type,`"${c.description}"`,c.area,c.status,c.score,getPri(c.score).label,c.reports,c.votes,c.slaBreached?"Yes":"No",fmtDate(c.submittedAt)])];
    const csv=rows.map(r=>r.join(",")).join("\n");
    const a=document.createElement("a");a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(csv);a.download="civicai_complaints.csv";a.click();
    toast("CSV exported successfully!","success","📥");setShowExport(false);
  };

  const sendChat = async () => {
    if(!chatInput.trim())return;
    const msg=chatInput.trim();setChatInput("");
    setChatMsgs(p=>[...p,{role:"user",text:msg}]);
    setChatLoading(true);
    const summary=complaints.slice(0,10).map(c=>`[${c.type}]${c.area}:score=${c.score},status=${c.status},sla=${c.slaBreached?"BREACHED":"ok"}`).join(";");
    try {
      const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:800,system:`You are CivicAI admin assistant for municipal officers. Be concise, practical, action-oriented. Current complaints summary: ${summary}. Stats: ${JSON.stringify(stats)}`,messages:[{role:"user",content:msg}]})});
      const d=await res.json();
      setChatMsgs(p=>[...p,{role:"ai",text:d.content?.[0]?.text||"Unable to respond."}]);
    } catch { setChatMsgs(p=>[...p,{role:"ai",text:"Connection error. Please retry."}]); }
    setChatLoading(false);
  };

  const markAllRead = () => setNotifs(p=>p.map(n=>({...n,read:true})));

  const handleStatusChange = (id, status) => {
    updateComplaint(id, {status});
    toast(`Status → ${STATUS_CFG[status].label}`, "success", STATUS_CFG[status].icon);
    pushNotif(`Complaint #${id} updated to ${STATUS_CFG[status].label}`);
    if(modal?.id===id) setModal(p=>({...p,status}));
  };

  const handleAddComment = (id, text) => {
    const c = {author:"Admin Officer",text,time:new Date().toISOString(),isAdmin:true};
    addComment(id,c);
    if(modal?.id===id) setModal(p=>({...p,comments:[...(p.comments||[]),c]}));
    pushNotif(`Admin commented on Complaint #${id}`);
    toast("Comment added","success","💬");
  };

  return (
    <div style={{background:"var(--bg)",minHeight:"100vh"}}>
      {/* Notification Panel */}
      {showNotifs && (
        <div style={{position:"fixed",inset:0,zIndex:400}} onClick={()=>setShowNotifs(false)}>
          <div style={{position:"absolute",top:58,right:16,width:360,background:"var(--surface)",border:"1px solid var(--border)",borderRadius:16,boxShadow:"var(--sh-xl)",overflow:"hidden",animation:"scaleIn .18s"}} onClick={e=>e.stopPropagation()}>
            <div style={{padding:"14px 18px",borderBottom:"1px solid var(--border)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontWeight:700,fontSize:15}}>Notifications {unread>0&&<span className="tab-badge">{unread}</span>}</div>
              <button onClick={markAllRead} style={{fontSize:12,color:"var(--blue)",background:"none",border:"none",cursor:"pointer",fontWeight:600}}>Mark all read</button>
            </div>
            <div style={{maxHeight:380,overflowY:"auto"}}>
              {notifications.slice(0,20).map(n=>(
                <div key={n.id} onClick={()=>setNotifs(p=>p.map(x=>x.id===n.id?{...x,read:true}:x))} style={{padding:"12px 18px",borderBottom:"1px solid var(--border)",background:n.read?"transparent":"var(--blue-l)",cursor:"pointer",transition:"background .15s"}}>
                  <div style={{fontSize:13,fontWeight:n.read?400:600,color:"var(--text)"}}>{n.type==="critical"?"🚨":n.type==="escalated"?"⬆️":"📬"} {n.text}</div>
                  <div style={{fontSize:11,color:"var(--text3)",marginTop:3}}>{fmtDate(n.time)} · {fmtTime(n.time)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {modal && <ComplaintModal c={modal} onClose={()=>setModal(null)} onStatus={handleStatusChange} onComment={handleAddComment} isAdmin />}

      {/* Header */}
      <header style={{background:"var(--surface)",borderBottom:"1px solid var(--border)",position:"sticky",top:0,zIndex:100,boxShadow:"0 1px 8px rgba(0,0,0,.05)"}}>
        <div style={{maxWidth:1280,margin:"0 auto",padding:"0 20px",height:58,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
          <div style={{display:"flex",alignItems:"center",gap:10,flexShrink:0}}>
            <div style={{width:34,height:34,background:"linear-gradient(135deg,#dc2626,#ef4444)",borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>🏙️</div>
            <div>
              <div className="serif" style={{fontSize:17,color:"var(--text)",lineHeight:1}}>CivicAI <span style={{fontSize:10,fontFamily:"JetBrains Mono",color:"#dc2626",background:"var(--red-l)",padding:"2px 6px",borderRadius:4,fontWeight:700}}>ADMIN</span></div>
              <div style={{fontSize:9,color:"var(--text3)",letterSpacing:.8,fontWeight:700}}>MUNICIPAL CONTROL v2</div>
            </div>
          </div>
          <nav style={{display:"flex",gap:3,overflowX:"auto"}}>
            {[["overview","📊","Overview"],["complaints","📋","Queue"],["analytics","📈","Analytics"],["users","👥","Users"],["ai-assist","🤖","AI Assist"]].map(([v,i,l])=>(
              <button key={v} className={`nav-tab${tab===v?" active":""}`} onClick={()=>setTab(v)}>{i} {l}{v==="complaints"&&stats.critical>0&&<span className="tab-badge">{stats.critical}</span>}</button>
            ))}
          </nav>
          <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
            <button onClick={()=>setDarkMode(d=>!d)} style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:14}}>{darkMode?"☀️":"🌙"}</button>
            <div style={{position:"relative"}}>
              <button onClick={()=>setShowNotifs(s=>!s)} style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:14}}>🔔</button>
              {unread>0&&<div className="notif-dot"/>}
            </div>
            <div style={{display:"flex",alignItems:"center",gap:6,background:"var(--red-l)",border:"1px solid #fecaca",borderRadius:8,padding:"5px 10px"}}>
              <span style={{fontSize:14}}>{user.avatar}</span>
              <div style={{fontSize:11}}><div style={{fontWeight:700,color:"#dc2626"}}>{user.name}</div><div style={{color:"var(--text3)",fontSize:10}}>{user.dept}</div></div>
            </div>
            <button className="btn" onClick={onLogout} style={{padding:"7px 12px",fontSize:11,background:"var(--surface2)",color:"var(--text2)",border:"1.5px solid var(--border)"}}>Logout</button>
          </div>
        </div>
      </header>

      <main style={{maxWidth:1280,margin:"0 auto",padding:"22px 20px"}}>

        {/* ── OVERVIEW ── */}
        {tab==="overview" && (
          <div>
            <div className="anim" style={{background:"linear-gradient(135deg,#7f1d1d,#dc2626,#b91c1c)",borderRadius:18,padding:"22px 26px",marginBottom:22,color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center",position:"relative",overflow:"hidden"}}>
              <div style={{position:"absolute",right:-20,top:-20,width:180,height:180,borderRadius:"50%",background:"rgba(255,255,255,.06)"}}/>
              <div>
                <div className="serif" style={{fontSize:24}}>Good day, {user.name.split(" ")[0]}! 👮</div>
                <div style={{fontSize:14,opacity:.8,marginTop:6}}>{stats.critical} critical · {stats.breached} SLA breached · {stats.pending} pending action</div>
              </div>
              <div style={{textAlign:"right",position:"relative"}}>
                <div style={{fontSize:44,fontWeight:800,lineHeight:1}}>{stats.critical}</div>
                <div style={{fontSize:12,opacity:.7}}>Critical Issues</div>
              </div>
            </div>

            {/* Stats Row */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(8,1fr)",gap:10,marginBottom:20}}>
              {[
                {l:"Total",v:stats.total,c:"#2563eb",bg:"#eff6ff",i:"📋"},
                {l:"Critical",v:stats.critical,c:"#dc2626",bg:"#fef2f2",i:"🚨"},
                {l:"High",v:complaints.filter(c=>c.score>=60&&c.score<80).length,c:"#e65100",bg:"#fff3e0",i:"🔴"},
                {l:"Pending",v:stats.pending,c:"#78909c",bg:"#eceff1",i:"⏳"},
                {l:"In Progress",v:stats.inProgress,c:"#1565c0",bg:"#e3f2fd",i:"⚙️"},
                {l:"Escalated",v:stats.escalated,c:"#c62828",bg:"#ffebee",i:"⬆️"},
                {l:"SLA Breach",v:stats.breached,c:"#7c3aed",bg:"#f5f3ff",i:"⏰"},
                {l:"Resolved",v:stats.resolved,c:"#2e7d32",bg:"#e8f5e9",i:"✅"},
              ].map(s=>(
                <div className="stat-card" key={s.l} style={{background:s.bg,border:`1px solid ${s.c}22`,padding:"14px 16px"}}>
                  <div style={{fontSize:9,color:s.c,fontWeight:700,letterSpacing:.5,marginBottom:6}}>{s.l.toUpperCase()}</div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end"}}>
                    <div style={{fontSize:26,fontWeight:800,color:s.c,lineHeight:1}}>{s.v}</div>
                    <div style={{fontSize:18}}>{s.i}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{display:"grid",gridTemplateColumns:"1fr 320px",gap:18}}>
              <div>
                {/* SLA Breached Alert */}
                {stats.breached>0 && (
                  <div style={{background:"#f5f3ff",border:"1.5px solid #c4b5fd",borderRadius:12,padding:"14px 18px",marginBottom:16,display:"flex",alignItems:"center",gap:12}}>
                    <span style={{fontSize:22}}>⏰</span>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:700,color:"#7c3aed",fontSize:14}}>{stats.breached} complaints have breached SLA</div>
                      <div style={{fontSize:12,color:"#6d28d9",marginTop:2}}>These require immediate attention. SLA timers have expired.</div>
                    </div>
                    <button className="btn" onClick={()=>{setFPri("all");setFStatus("all");setTab("complaints");}} style={{padding:"7px 14px",fontSize:12,background:"#7c3aed",color:"#fff"}}>View All</button>
                  </div>
                )}

                <div className="serif" style={{fontSize:18,marginBottom:14}}>🔴 Priority Queue</div>
                {complaints.filter(c=>c.status!=="resolved"&&c.status!=="rejected").slice(0,6).map((c,i)=>{
                  const pri=getPri(c.score);const st=STATUS_CFG[c.status];
                  return (
                    <div key={c.id} onClick={()=>setModal(c)} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 0",borderBottom:"1px solid var(--border)",cursor:"pointer"}}>
                      <div style={{fontSize:14,fontWeight:900,color:i<2?"#dc2626":"#e65100",width:22}}>#{i+1}</div>
                      <div style={{fontSize:20}}>{ICONS[c.type]}</div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:13,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.description}</div>
                        <div style={{fontSize:11,color:"var(--text3)",marginTop:2,display:"flex",gap:8}}>
                          <span>📍{c.area}</span><span>👆{c.votes}</span><span>Score:{c.score}</span>
                          {c.slaBreached&&<span className="sla-badge" style={{background:"#f5f3ff",color:"#7c3aed"}}>⏰SLA</span>}
                        </div>
                      </div>
                      <span className="pill" style={{background:pri.bg,color:pri.color,flexShrink:0}}>{pri.label}</span>
                    </div>
                  );
                })}
              </div>

              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                {/* Quick Actions */}
                <div className="card" style={{padding:20}}>
                  <div className="serif" style={{fontSize:17,marginBottom:14}}>⚡ Quick Actions</div>
                  {[
                    {l:"Export CSV Report",    i:"📥", fn:exportCSV},
                    {l:"Escalate All Critical",i:"🚨", fn:()=>{setComplaints(p=>p.map(c=>c.score>=80&&c.status!=="resolved"?{...c,status:"escalated"}:c));toast("All critical issues escalated!","success","🚨");pushNotif("Bulk escalation: all critical issues escalated");}},
                    {l:"Send Field Briefing",  i:"📨", fn:()=>toast("Field briefing sent to all teams!","success","📨")},
                    {l:"Auto-Assign Teams",    i:"👷", fn:()=>toast("Teams auto-assigned based on area!","success","👷")},
                    {l:"Generate Weekly Report",i:"📊",fn:()=>toast("Weekly PDF report generated!","success","📊")},
                  ].map(a=>(
                    <button key={a.l} className="btn" onClick={a.fn} style={{display:"flex",alignItems:"center",gap:10,width:"100%",padding:"10px 14px",marginBottom:8,background:"var(--surface2)",color:"var(--text)",fontSize:13,textAlign:"left"}}>
                      <span style={{fontSize:18}}>{a.i}</span>{a.l}
                    </button>
                  ))}
                </div>
                {/* Health Meter */}
                <div style={{background:"linear-gradient(135deg,#1e3a8a,#2563eb)",borderRadius:14,padding:"18px 20px",color:"#fff"}}>
                  <div style={{fontSize:11,opacity:.7,letterSpacing:.5,marginBottom:8}}>SYSTEM HEALTH</div>
                  <div style={{fontSize:36,fontWeight:800}}>{stats.total?Math.round((stats.resolved/stats.total)*100):0}%</div>
                  <div style={{fontSize:13,opacity:.8}}>Resolution Rate</div>
                  <div style={{background:"rgba(255,255,255,.2)",borderRadius:6,height:8,overflow:"hidden",marginTop:12}}>
                    <div style={{height:"100%",background:"#fff",width:`${stats.total?(stats.resolved/stats.total)*100:0}%`,transition:"width 1s",borderRadius:6}}/>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",marginTop:10,fontSize:11,opacity:.6}}>
                    <span>Avg Score: {stats.avgScore}</span>
                    <span>{stats.breached} SLA breach{stats.breached!==1?"es":""}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── COMPLAINTS QUEUE ── */}
        {tab==="complaints" && (
          <div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
              <div className="serif" style={{fontSize:22}}>Complaint Queue</div>
              <div style={{display:"flex",gap:8}}>
                {selected.size>0 && (
                  <div style={{display:"flex",gap:6,alignItems:"center",background:"var(--blue-l)",border:"1px solid var(--blue-m)",borderRadius:10,padding:"6px 12px"}}>
                    <span style={{fontSize:12,color:"var(--blue)",fontWeight:700}}>{selected.size} selected</span>
                    {Object.entries(STATUS_CFG).slice(0,4).map(([s,cfg])=>(
                      <button key={s} className="btn" onClick={()=>bulkUpdateStatus(s)} style={{padding:"4px 10px",fontSize:11,background:cfg.bg,color:cfg.color,border:`1px solid ${cfg.color}33`}}>{cfg.icon}</button>
                    ))}
                    <button className="btn" onClick={()=>setSelected(new Set())} style={{padding:"4px 8px",fontSize:11,background:"var(--surface2)",color:"var(--text2)"}}>✕</button>
                  </div>
                )}
                <button className="btn" onClick={exportCSV} style={{padding:"8px 14px",fontSize:12,background:"var(--surface2)",color:"var(--text2)",border:"1.5px solid var(--border)"}}>📥 Export</button>
              </div>
            </div>

            {/* Filters */}
            <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:14,padding:"14px 18px",marginBottom:14,display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search description, area, person..." style={{flex:1,minWidth:180}}/>
              <select value={fType} onChange={e=>setFType(e.target.value)} style={{width:"auto",fontSize:12}}>
                <option value="all">All Types</option>
                {Object.keys(SEVERITY).map(t=><option key={t} value={t}>{ICONS[t]} {t}</option>)}
              </select>
              <select value={fStatus} onChange={e=>setFStatus(e.target.value)} style={{width:"auto",fontSize:12}}>
                <option value="all">All Status</option>
                {Object.entries(STATUS_CFG).map(([s,c])=><option key={s} value={s}>{c.label}</option>)}
              </select>
              <select value={fPri} onChange={e=>setFPri(e.target.value)} style={{width:"auto",fontSize:12}}>
                <option value="all">All Priority</option>
                <option value="critical">🔴 Critical</option>
                <option value="high">🟠 High</option>
                <option value="medium">🟡 Medium</option>
                <option value="low">🟢 Low</option>
              </select>
              <select value={sortBy} onChange={e=>setSortBy(e.target.value)} style={{width:"auto",fontSize:12}}>
                <option value="score">Sort: Priority</option>
                <option value="votes">Sort: Votes</option>
                <option value="reports">Sort: Reports</option>
                <option value="date">Sort: Newest</option>
              </select>
              <button className="btn" onClick={()=>setSelected(new Set(filtered.map(c=>c.id)))} style={{padding:"7px 12px",fontSize:11,background:"var(--surface2)",color:"var(--text2)",border:"1px solid var(--border)"}}>Select All</button>
              <span style={{fontSize:12,color:"var(--text3)",fontWeight:600}}>{filtered.length} results</span>
            </div>

            <div style={{display:"flex",flexDirection:"column",gap:9}}>
              {filtered.map((c,i)=>{
                const pri=getPri(c.score);const st=STATUS_CFG[c.status];const sel=selected.has(c.id);
                return (
                  <div key={c.id} className="crow" style={{border:sel?"1.5px solid var(--blue)":"1.5px solid var(--border)"}}>
                    <div style={{position:"absolute",left:0,top:0,bottom:0,width:4,background:pri.ring,borderRadius:"4px 0 0 4px"}}/>
                    <div style={{display:"flex",alignItems:"flex-start",gap:12,paddingLeft:10}}>
                      <input type="checkbox" className="checkbox" checked={sel} onChange={e=>{e.stopPropagation();setSelected(p=>{const n=new Set(p);sel?n.delete(c.id):n.add(c.id);return n;})}} onClick={e=>e.stopPropagation()} style={{marginTop:3}}/>
                      <div style={{fontSize:11,color:"var(--text3)",fontWeight:700,minWidth:20,paddingTop:2}}>#{i+1}</div>
                      <div style={{fontSize:22}}>{ICONS[c.type]}</div>
                      <div style={{flex:1,minWidth:0,cursor:"pointer"}} onClick={()=>setModal(c)}>
                        <div style={{fontSize:14,fontWeight:600,marginBottom:5,lineHeight:1.4}}>{c.description}</div>
                        <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                          <span style={{fontSize:12,color:"var(--text2)"}}>📍{c.area}</span>
                          <span style={{fontSize:12,color:"var(--text3)"}}>👤{c.submittedBy}</span>
                          <span style={{fontSize:12,color:"var(--text3)"}}>👥{c.reports}</span>
                          <span style={{fontSize:12,color:"var(--text3)"}}>💬{(c.comments||[]).length}</span>
                          {c.slaBreached&&<span className="sla-badge" style={{background:"#f5f3ff",color:"#7c3aed"}}>⏰ SLA Breached</span>}
                          {c.weatherRisk&&<span className="sla-badge" style={{background:"#e3f2fd",color:"#1565c0"}}>🌧 Weather</span>}
                        </div>
                      </div>
                      <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6,flexShrink:0}}>
                        <ScoreRing score={c.score} size={46}/>
                        <span className="pill" style={{background:st.bg,color:st.color}}>{st.icon}{st.label}</span>
                        <div style={{display:"flex",gap:5}}>
                          {["in-progress","resolved","rejected"].map(s=>(
                            <button key={s} className="btn" onClick={e=>{e.stopPropagation();handleStatusChange(c.id,s);}} style={{padding:"3px 7px",fontSize:10,background:STATUS_CFG[s].bg,color:STATUS_CFG[s].color,border:`1px solid ${STATUS_CFG[s].color}33`}}>{STATUS_CFG[s].icon}</button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div style={{marginTop:10,paddingLeft:80}}>
                      <div className="pbar"><div className="pbar-fill" style={{width:`${c.score}%`,background:`linear-gradient(90deg,${pri.accent}88,${pri.accent})`}}/></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── ANALYTICS ── */}
        {tab==="analytics" && (
          <div>
            <div className="serif" style={{fontSize:22,marginBottom:22}}>Analytics & Insights</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:16,marginBottom:16}}>
              {/* Type breakdown */}
              <div className="card" style={{padding:20}}>
                <div className="serif" style={{fontSize:17,marginBottom:14}}>By Issue Type</div>
                {Object.keys(SEVERITY).map(type=>{
                  const cnt=complaints.filter(c=>c.type===type).length;
                  if(!cnt)return null;
                  return (
                    <div key={type} style={{marginBottom:12}}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                        <span style={{fontSize:13,fontWeight:600,textTransform:"capitalize"}}>{ICONS[type]} {type}</span>
                        <span className="mono" style={{fontSize:11,color:"var(--text3)"}}>{cnt} ({Math.round(cnt/complaints.length*100)}%)</span>
                      </div>
                      <div className="pbar"><div className="pbar-fill" style={{width:`${(cnt/complaints.length)*100}%`,background:TYPE_COLORS[type]}}/></div>
                    </div>
                  );
                })}
              </div>
              {/* Priority */}
              <div className="card" style={{padding:20}}>
                <div className="serif" style={{fontSize:17,marginBottom:14}}>Priority Breakdown</div>
                {[["Critical",80,100],["High",60,79],["Medium",40,59],["Low",0,39]].map(([lbl,min,max])=>{
                  const cnt=complaints.filter(c=>c.score>=min&&c.score<=max).length;
                  const pct=complaints.length?Math.round((cnt/complaints.length)*100):0;
                  const pri=getPri(min+1);
                  return (
                    <div key={lbl} style={{marginBottom:16}}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                        <span className="pill" style={{background:pri.bg,color:pri.color}}>{lbl}</span>
                        <span className="mono" style={{fontSize:11,color:"var(--text2)",fontWeight:700}}>{cnt} · {pct}%</span>
                      </div>
                      <div className="pbar"><div className="pbar-fill" style={{width:`${pct}%`,background:pri.accent}}/></div>
                    </div>
                  );
                })}
              </div>
              {/* Status */}
              <div className="card" style={{padding:20}}>
                <div className="serif" style={{fontSize:17,marginBottom:14}}>Status Overview</div>
                {Object.entries(STATUS_CFG).map(([s,cfg])=>{
                  const cnt=complaints.filter(c=>c.status===s).length;
                  return (
                    <div key={s} style={{marginBottom:10,padding:"10px 14px",borderRadius:10,background:cfg.bg,border:`1px solid ${cfg.color}22`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                      <span style={{fontSize:13,fontWeight:700,color:cfg.color}}>{cfg.icon} {cfg.label}</span>
                      <span style={{fontSize:20,fontWeight:800,color:cfg.color}}>{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
              {/* Area Heatmap */}
              <div className="card" style={{padding:20}}>
                <div className="serif" style={{fontSize:17,marginBottom:14}}>📍 Area Problem Zones</div>
                {[...new Set(complaints.map(c=>c.area).filter(Boolean))].map((area,i)=>{
                  const aComplaints=complaints.filter(c=>c.area===area);
                  const avg=Math.round(aComplaints.reduce((a,c)=>a+c.score,0)/aComplaints.length);
                  const pri=getPri(avg);
                  return (
                    <div key={area} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 12px",borderRadius:10,background:i%2===0?"var(--surface2)":"transparent",marginBottom:4}}>
                      <div style={{width:26,height:26,borderRadius:"50%",background:pri.bg,border:`2px solid ${pri.ring}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:pri.color,flexShrink:0}}>{i+1}</div>
                      <div style={{flex:1}}>
                        <div style={{fontSize:13,fontWeight:600}}>{area}</div>
                        <div style={{fontSize:11,color:"var(--text3)"}}>{aComplaints.length} issues · {aComplaints.filter(c=>c.status!=="resolved").length} open</div>
                      </div>
                      <span className="pill" style={{background:pri.bg,color:pri.color}}>avg {avg}</span>
                    </div>
                  );
                })}
              </div>

              {/* KPI Cards */}
              <div className="card" style={{padding:20}}>
                <div className="serif" style={{fontSize:17,marginBottom:14}}>📊 Key Metrics</div>
                {[
                  {l:"Avg Resolution Time",v:"6.2h",delta:"-34%",good:true},
                  {l:"Citizen Satisfaction",v:"87%",delta:"+12%",good:true},
                  {l:"SLA Compliance",v:`${complaints.length?Math.round((1-stats.breached/complaints.length)*100):100}%`,delta:stats.breached>0?"-5%":"+2%",good:stats.breached===0},
                  {l:"Duplicate Rate",v:"18%",delta:"-8%",good:true},
                  {l:"Escalation Rate",v:`${complaints.length?Math.round(stats.escalated/complaints.length*100):0}%`,delta:"",good:false},
                  {l:"Avg Score",v:stats.avgScore,delta:"",good:false},
                ].map(m=>(
                  <div key={m.l} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
                    <span style={{fontSize:13,color:"var(--text2)"}}>{m.l}</span>
                    <div style={{textAlign:"right"}}>
                      <span className="mono" style={{fontSize:14,fontWeight:700,color:"var(--text)"}}>{m.v}</span>
                      {m.delta&&<span style={{fontSize:11,color:m.good?"#16a34a":"#dc2626",marginLeft:6,fontWeight:600}}>{m.delta}</span>}
                    </div>
                  </div>
                ))}
                <div style={{background:"linear-gradient(135deg,#1e3a8a,#2563eb)",borderRadius:12,padding:"14px 16px",color:"#fff",marginTop:12}}>
                  <div style={{fontSize:11,opacity:.7,marginBottom:4}}>AI IMPACT</div>
                  <div style={{fontSize:20,fontWeight:800}}>3.4× faster</div>
                  <div style={{fontSize:12,opacity:.75}}>resolution for critical issues</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── USERS ── */}
        {tab==="users" && (
          <div>
            <div className="serif" style={{fontSize:22,marginBottom:20}}>User Management</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14}}>
              {Object.values(DEMO_USERS).map(u=>{
                const uComplaints=complaints.filter(c=>c.citizenUsername===u.username);
                const resolved=uComplaints.filter(c=>c.status==="resolved").length;
                const points=(u.points||0)+(uComplaints.length*20)+(resolved*50);
                return (
                  <div key={u.username} className="card card-hover" style={{padding:20}}>
                    <div style={{display:"flex",gap:12,marginBottom:14}}>
                      <div style={{width:44,height:44,borderRadius:12,background:u.role==="admin"?"#fef2f2":"var(--blue-l)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,border:`2px solid ${u.role==="admin"?"#fecaca":"var(--blue-m)"}`}}>{u.avatar}</div>
                      <div style={{flex:1}}>
                        <div style={{fontWeight:700,fontSize:14}}>{u.name}</div>
                        <div style={{fontSize:11,color:"var(--text3)"}}>@{u.username}</div>
                        <span className="pill" style={{background:u.role==="admin"?"#fef2f2":"#f0fdf4",color:u.role==="admin"?"#dc2626":"#16a34a",marginTop:4}}>{u.role==="admin"?"👮 Admin":"👤 Citizen"}</span>
                      </div>
                    </div>
                    {u.role==="citizen" && (
                      <>
                        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
                          {[["Complaints",uComplaints.length],["Resolved",resolved],["Points",points],["Area",u.area||"-"]].map(([k,v])=>(
                            <div key={k} style={{background:"var(--surface2)",borderRadius:8,padding:"8px 10px"}}>
                              <div style={{fontSize:10,color:"var(--text3)",fontWeight:700,letterSpacing:.3}}>{k.toUpperCase()}</div>
                              <div style={{fontSize:15,fontWeight:700,marginTop:2,color:"var(--text)"}}>{v}</div>
                            </div>
                          ))}
                        </div>
                        <div>
                          <div style={{fontSize:11,color:"var(--text3)",fontWeight:600,marginBottom:6}}>EARNED BADGES</div>
                          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                            {BADGES.filter(b=>b.cond(uComplaints.length,u.votesGiven||0)).map(b=>(
                              <span key={b.id} title={b.desc} style={{fontSize:18,cursor:"help"}} className="badge-pill">{b.icon}</span>
                            ))}
                            {!BADGES.some(b=>b.cond(uComplaints.length,u.votesGiven||0))&&<span style={{fontSize:12,color:"var(--text3)"}}>No badges yet</span>}
                          </div>
                        </div>
                      </>
                    )}
                    {u.role==="admin" && (
                      <div style={{fontSize:13,color:"var(--text2)"}}>
                        <div>Dept: {u.dept}</div>
                        <div style={{marginTop:4}}>Joined: {fmtDate(u.joined)}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── AI ASSIST ── */}
        {tab==="ai-assist" && (
          <div style={{display:"grid",gridTemplateColumns:"1fr 300px",gap:22}}>
            <div>
              <div className="serif" style={{fontSize:22,marginBottom:6}}>AI Command Center</div>
              <div style={{fontSize:13,color:"var(--text2)",marginBottom:18}}>Ask CivicAI anything about complaints, priorities, and action plans.</div>
              <div className="card" style={{display:"flex",flexDirection:"column",height:520}}>
                <div ref={chatRef} style={{flex:1,overflow:"auto",padding:20,display:"flex",flexDirection:"column",gap:12}}>
                  {chatMsgs.length===0&&(
                    <div style={{textAlign:"center",padding:"48px 20px",color:"var(--text3)"}}>
                      <div style={{fontSize:40,marginBottom:12}}>🤖</div>
                      <div style={{fontSize:15,fontWeight:700,marginBottom:6}}>CivicAI Admin Assistant</div>
                      <div style={{fontSize:13}}>Ask me about complaints, priorities, or what to action today.</div>
                    </div>
                  )}
                  {chatMsgs.map((m,i)=>(
                    <div key={i} style={{alignSelf:m.role==="user"?"flex-end":"flex-start",background:m.role==="user"?"#2563eb":"var(--surface2)",color:m.role==="user"?"#fff":"var(--text)",borderRadius:m.role==="user"?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"10px 14px",fontSize:13,lineHeight:1.6,maxWidth:"85%",border:m.role==="ai"?"1px solid var(--border)":"none",whiteSpace:"pre-wrap"}}>
                      {m.text}
                    </div>
                  ))}
                  {chatLoading&&<div style={{alignSelf:"flex-start",background:"var(--surface2)",borderRadius:"16px 16px 16px 4px",padding:"10px 14px",fontSize:13,color:"var(--text3)",border:"1px solid var(--border)",animation:"pulse 1s infinite"}}>🤖 Thinking...</div>}
                </div>
                <div style={{padding:"12px 16px",borderTop:"1px solid var(--border)",display:"flex",gap:10}}>
                  <input value={chatInput} onChange={e=>setChatInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&!e.shiftKey&&sendChat()} placeholder="Ask about complaints, priorities, or get an action plan..." style={{flex:1}}/>
                  <button className="btn" onClick={sendChat} disabled={chatLoading} style={{padding:"0 18px",background:"#2563eb",color:"#fff",flexShrink:0,fontSize:18}}>↑</button>
                </div>
              </div>
            </div>
            <div>
              <div className="serif" style={{fontSize:18,marginBottom:14}}>Quick Prompts</div>
              {["What are today's most urgent complaints?","Which area needs the most attention?","How many SLA breaches do we have?","Give me a field team briefing for today","Summarize all water-related issues","What's our resolution rate this week?"].map(p=>(
                <button key={p} className="btn" onClick={()=>setChatInput(p)} style={{display:"block",width:"100%",padding:"10px 14px",marginBottom:8,background:"var(--surface)",color:"var(--text)",border:"1.5px solid var(--border)",fontSize:12,textAlign:"left",borderRadius:10}}>
                  💬 {p}
                </button>
              ))}
              <div className="card" style={{padding:16,marginTop:8,background:"var(--amber-l)",border:"1px solid #fde68a"}}>
                <div style={{fontSize:12,fontWeight:700,color:"#92400e",marginBottom:8}}>📊 Live Context</div>
                {[["Total",stats.total],["Critical",stats.critical],["Breached SLA",stats.breached],["Avg Score",stats.avgScore]].map(([k,v])=>(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"4px 0",color:"#78350f"}}>
                    <span>{k}</span><span className="mono" style={{fontWeight:700}}>{v}</span>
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

// ══ CITIZEN APP ════════════════════════════════════════════════════════════════
function CitizenApp({ user, setUser, complaints, setComplaints, notifications, setNotifs, pushNotif, onLogout, toast, darkMode, setDarkMode, updateComplaint, addComment }) {
  const [tab, setTab]     = useState("feed");
  const [modal, setModal] = useState(null);
  const [upvoted, setUpvoted] = useState(()=>sGet("civic_upvoted_"+user.username)||[]);
  const [form, setForm]   = useState({type:"water",description:"",location:"residential",area:user.area||"",reports:1,days:1,weatherRisk:false,anonymous:false});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone]   = useState(false);
  const [search, setSearch]= useState("");
  const [filterType, setFilterType]= useState("all");
  const [showNotifs, setShowNotifs]= useState(false);
  const unread = notifications.filter(n=>!n.read).length;

  useEffect(()=>{ sSet("civic_upvoted_"+user.username, upvoted); },[upvoted]);

  const myComplaints = complaints.filter(c=>c.citizenUsername===user.username);
  const myPoints = (user.points||0) + myComplaints.length*20 + myComplaints.filter(c=>c.status==="resolved").length*50 + upvoted.length*5;
  const myBadges = BADGES.filter(b=>b.cond(myComplaints.length, upvoted.length));

  const handleVote = id => {
    if(upvoted.includes(id)){toast("Already upvoted this!","warn","⚠️");return;}
    setUpvoted(p=>[...p,id]);
    setComplaints(p=>p.map(c=>c.id===id?{...c,votes:c.votes+1}:c));
    if(modal?.id===id) setModal(p=>({...p,votes:p.votes+1}));
    toast("👆 Vote registered! +5 points","success","⭐");
    setUser(u=>({...u,votesGiven:(u.votesGiven||0)+1}));
  };

  const handleAddComment = (id, text) => {
    const c={author:user.name,text,time:new Date().toISOString(),isAdmin:false};
    addComment(id,c);
    if(modal?.id===id) setModal(p=>({...p,comments:[...(p.comments||[]),c]}));
    toast("Comment added!","success","💬");
  };

  const handleSubmit = async () => {
    if(!form.description.trim()){toast("Please add a description","error","❌");return;}
    setSubmitting(true);
    let aiData={urgencyTag:"MEDIUM",shortReason:"Needs review",recommendation:"Will be assessed by authorities.",estimatedResolutionHours:48};
    try {
      const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:600,system:"You are a civic complaint triage AI. Return ONLY valid JSON (no markdown) with: urgencyTag (CRITICAL|HIGH|MEDIUM|LOW), shortReason (max 8 words), recommendation (1-2 sentences), estimatedResolutionHours (integer).",messages:[{role:"user",content:`Type:${form.type}\nDesc:${form.description}\nLocation:${form.location}\nArea:${form.area}\nDays:${form.days}\nWeather:${form.weatherRisk}`}]})});
      const d=await res.json();
      aiData=JSON.parse((d.content?.[0]?.text||"{}").replace(/```json|```/g,"").trim());
    } catch {}
    const score=calcScore(form);
    const newC={...form,id:Date.now(),score,status:score>=80?"escalated":"pending",votes:0,submittedBy:form.anonymous?"Anonymous":user.name,submittedAt:new Date().toISOString(),citizenUsername:user.username,aiUrgency:aiData.urgencyTag,aiReason:aiData.shortReason,aiRec:aiData.recommendation,eta:aiData.estimatedResolutionHours,slaBreached:false,comments:[],images:[]};
    setComplaints(p=>[...p,newC].sort((a,b)=>b.score-a.score));
    pushNotif(`New complaint filed in ${form.area||form.location}`,"update");
    setForm({type:"water",description:"",location:"residential",area:user.area||"",reports:1,days:1,weatherRisk:false,anonymous:false});
    setUser(u=>({...u,complaintsCount:(u.complaintsCount||0)+1}));
    setSubmitting(false);setDone(true);
    toast(score>=80?"🚨 Critical — auto-escalated to authorities!":"✅ Submitted! +20 points earned","success",score>=80?"🚨":"✅");
    setTimeout(()=>{setDone(false);setTab("my-complaints");},2000);
  };

  const feedComplaints = complaints
    .filter(c=>{
      if(search&&!c.description.toLowerCase().includes(search.toLowerCase())&&!(c.area||"").toLowerCase().includes(search.toLowerCase())) return false;
      if(filterType!=="all"&&c.type!==filterType) return false;
      return true;
    })
    .sort((a,b)=>b.score-a.score);

  const previewScore=calcScore(form);
  const previewPri=getPri(previewScore);

  return (
    <div style={{background:"var(--bg)",minHeight:"100vh"}}>
      {showNotifs && (
        <div style={{position:"fixed",inset:0,zIndex:400}} onClick={()=>setShowNotifs(false)}>
          <div style={{position:"absolute",top:58,right:16,width:340,background:"var(--surface)",border:"1px solid var(--border)",borderRadius:16,boxShadow:"var(--sh-xl)",overflow:"hidden",animation:"scaleIn .18s"}} onClick={e=>e.stopPropagation()}>
            <div style={{padding:"12px 16px",borderBottom:"1px solid var(--border)",fontWeight:700,fontSize:14}}>Notifications {unread>0&&<span className="tab-badge">{unread}</span>}</div>
            <div style={{maxHeight:320,overflowY:"auto"}}>
              {notifications.filter(n=>n.read===false||true).slice(0,15).map(n=>(
                <div key={n.id} style={{padding:"11px 16px",borderBottom:"1px solid var(--border)",background:n.read?"transparent":"var(--blue-l)",cursor:"pointer"}} onClick={()=>setNotifs(p=>p.map(x=>x.id===n.id?{...x,read:true}:x))}>
                  <div style={{fontSize:13,fontWeight:n.read?400:600}}>{n.type==="critical"?"🚨":n.type==="escalated"?"⬆️":"📬"} {n.text}</div>
                  <div style={{fontSize:11,color:"var(--text3)",marginTop:2}}>{fmtDate(n.time)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {modal && <ComplaintModal c={modal} onClose={()=>setModal(null)} onVote={handleVote} onComment={handleAddComment} upvoted={upvoted} isAdmin={false} />}

      {/* Header */}
      <header style={{background:"var(--surface)",borderBottom:"1px solid var(--border)",position:"sticky",top:0,zIndex:100,boxShadow:"0 1px 8px rgba(0,0,0,.05)"}}>
        <div style={{maxWidth:1200,margin:"0 auto",padding:"0 20px",height:58,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
          <div style={{display:"flex",alignItems:"center",gap:10,flexShrink:0}}>
            <div style={{width:34,height:34,background:"linear-gradient(135deg,#16a34a,#22c55e)",borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>🏙️</div>
            <div>
              <div className="serif" style={{fontSize:17,color:"var(--text)",lineHeight:1}}>CivicAI <span style={{fontSize:10,fontFamily:"JetBrains Mono",color:"#16a34a",background:"var(--green-l)",padding:"2px 6px",borderRadius:4,fontWeight:700}}>CITIZEN</span></div>
              <div style={{fontSize:9,color:"var(--text3)",letterSpacing:.8,fontWeight:700}}>COMPLAINT PORTAL v2</div>
            </div>
          </div>
          <nav style={{display:"flex",gap:3,overflowX:"auto"}}>
            {[["feed","🏘️","Community"],["submit","➕","Report Issue"],["my-complaints","📋","My Reports"],["track","📍","Track"],["rewards","🏆","Rewards"]].map(([v,i,l])=>(
              <button key={v} className={`nav-tab${tab===v?" active":""}`} style={tab===v?{background:"#16a34a"}:{}} onClick={()=>setTab(v)}>{i} {l}{v==="my-complaints"&&myComplaints.filter(c=>c.status!=="pending").length>0&&<span className="tab-badge">{myComplaints.filter(c=>c.status!=="pending").length}</span>}</button>
            ))}
          </nav>
          <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
            <button onClick={()=>setDarkMode(d=>!d)} style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:14}}>{darkMode?"☀️":"🌙"}</button>
            <div style={{position:"relative"}}>
              <button onClick={()=>setShowNotifs(s=>!s)} style={{background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:14}}>🔔</button>
              {unread>0&&<div className="notif-dot"/>}
            </div>
            <div style={{display:"flex",alignItems:"center",gap:7,background:"var(--green-l)",border:"1px solid #bbf7d0",borderRadius:8,padding:"5px 10px"}}>
              <span style={{fontSize:14}}>{user.avatar}</span>
              <div>
                <div style={{fontSize:11,fontWeight:700,color:"#16a34a"}}>{user.name}</div>
                <div style={{fontSize:10,color:"var(--text3)"}}>⭐ {myPoints} pts</div>
              </div>
            </div>
            <button className="btn" onClick={onLogout} style={{padding:"7px 12px",fontSize:11,background:"var(--surface2)",color:"var(--text2)",border:"1.5px solid var(--border)"}}>Logout</button>
          </div>
        </div>
      </header>

      <main style={{maxWidth:1200,margin:"0 auto",padding:"22px 20px"}}>

        {/* ── COMMUNITY FEED ── */}
        {tab==="feed" && (
          <div>
            <div className="anim" style={{background:"linear-gradient(135deg,#14532d,#16a34a)",borderRadius:18,padding:"20px 26px",marginBottom:22,color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center",position:"relative",overflow:"hidden"}}>
              <div style={{position:"absolute",right:-20,top:-20,width:180,height:180,borderRadius:"50%",background:"rgba(255,255,255,.06)"}}/>
              <div>
                <div className="serif" style={{fontSize:22}}>Welcome, {user.name.split(" ")[0]}! 👋</div>
                <div style={{fontSize:13,opacity:.85,marginTop:5}}>Vote on issues, file complaints, earn rewards for civic participation.</div>
              </div>
              <div style={{display:"flex",gap:20,textAlign:"center",position:"relative"}}>
                <div><div style={{fontSize:26,fontWeight:800}}>{myComplaints.length}</div><div style={{fontSize:11,opacity:.7}}>My Reports</div></div>
                <div><div style={{fontSize:26,fontWeight:800}}>{myPoints}</div><div style={{fontSize:11,opacity:.7}}>Points</div></div>
                <div><div style={{fontSize:26,fontWeight:800}}>{myBadges.length}</div><div style={{fontSize:11,opacity:.7}}>Badges</div></div>
              </div>
            </div>

            <div style={{display:"grid",gridTemplateColumns:"1fr 300px",gap:18}}>
              <div>
                {/* Search + Filter */}
                <div style={{background:"var(--surface)",border:"1px solid var(--border)",borderRadius:14,padding:"12px 16px",marginBottom:14,display:"flex",gap:10,alignItems:"center"}}>
                  <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search complaints..." style={{flex:1}}/>
                  <select value={filterType} onChange={e=>setFilterType(e.target.value)} style={{width:"auto",fontSize:12}}>
                    <option value="all">All Types</option>
                    {Object.keys(SEVERITY).map(t=><option key={t} value={t}>{ICONS[t]} {t}</option>)}
                  </select>
                </div>

                {feedComplaints.map(c=>{
                  const pri=getPri(c.score);const st=STATUS_CFG[c.status];const voted=upvoted.includes(c.id);const isMine=c.citizenUsername===user.username;
                  return (
                    <div key={c.id} className="crow" style={{marginBottom:9}}>
                      <div style={{position:"absolute",left:0,top:0,bottom:0,width:4,background:pri.ring,borderRadius:"4px 0 0 4px"}}/>
                      <div style={{display:"flex",gap:12,paddingLeft:10,cursor:"pointer"}} onClick={()=>setModal(c)}>
                        <div style={{fontSize:26}}>{ICONS[c.type]}</div>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontSize:14,fontWeight:600,marginBottom:5,lineHeight:1.4}}>{c.description}</div>
                          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                            <span style={{fontSize:12,color:"var(--text2)"}}>📍{c.area}</span>
                            <span className="pill" style={{background:pri.bg,color:pri.color}}>{pri.label}</span>
                            <span className="pill" style={{background:st.bg,color:st.color}}>{st.icon}{st.label}</span>
                            {isMine&&<span className="pill" style={{background:"var(--blue-l)",color:"var(--blue)"}}>✏️Mine</span>}
                            {c.slaBreached&&<span className="sla-badge" style={{background:"#f5f3ff",color:"#7c3aed"}}>⏰SLA</span>}
                            {(c.comments||[]).length>0&&<span style={{fontSize:11,color:"var(--text3)"}}>💬{c.comments.length}</span>}
                          </div>
                        </div>
                        <div style={{flexShrink:0,display:"flex",flexDirection:"column",alignItems:"flex-end",gap:7}}>
                          <ScoreRing score={c.score} size={44}/>
                          <button className="btn" onClick={e=>{e.stopPropagation();handleVote(c.id);}} style={{padding:"5px 11px",fontSize:12,background:voted?"var(--blue-l)":"var(--surface2)",color:voted?"var(--blue)":"var(--text2)",border:`1.5px solid ${voted?"var(--blue-m)":"var(--border)"}`}}>
                            👆{c.votes}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sidebar */}
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                <div className="card" style={{padding:18}}>
                  <div className="serif" style={{fontSize:16,marginBottom:12}}>📊 City Overview</div>
                  {[{l:"Open Issues",v:complaints.filter(c=>c.status!=="resolved"&&c.status!=="rejected").length,c:"#e65100"},{l:"In Progress",v:complaints.filter(c=>c.status==="in-progress").length,c:"#1565c0"},{l:"Resolved",v:complaints.filter(c=>c.status==="resolved").length,c:"#16a34a"}].map(s=>(
                    <div key={s.l} style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderBottom:"1px solid var(--border)"}}>
                      <span style={{fontSize:13,color:"var(--text2)"}}>{s.l}</span>
                      <span style={{fontSize:16,fontWeight:800,color:s.c}}>{s.v}</span>
                    </div>
                  ))}
                </div>
                <div className="card" style={{padding:18}}>
                  <div className="serif" style={{fontSize:16,marginBottom:12}}>🔥 Trending</div>
                  {complaints.sort((a,b)=>b.votes-a.votes).slice(0,5).map((c,i)=>(
                    <div key={c.id} onClick={()=>setModal(c)} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0",borderBottom:"1px solid var(--border)",cursor:"pointer"}}>
                      <span style={{fontSize:16}}>{ICONS[c.type]}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:12,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.description}</div>
                        <div style={{fontSize:11,color:"var(--text3)"}}>👆{c.votes} · {c.area}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <button className="btn" onClick={()=>setTab("submit")} style={{padding:"14px",fontSize:14,background:"linear-gradient(135deg,#15803d,#16a34a)",color:"#fff",boxShadow:"0 4px 16px rgba(22,163,74,.3)"}}>
                  ➕ Report a New Issue
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── SUBMIT ── */}
        {tab==="submit" && (
          <div style={{display:"grid",gridTemplateColumns:"1fr 360px",gap:22}}>
            <div>
              <div className="serif" style={{fontSize:24,marginBottom:6}}>Report an Issue</div>
              <div style={{fontSize:13,color:"var(--text2)",marginBottom:20}}>AI will analyze and assign a priority score. Better descriptions = faster resolution.</div>
              <div className="card" style={{padding:26}}>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}>
                  <div>
                    <label style={{fontSize:11,color:"var(--text2)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>ISSUE TYPE</label>
                    <select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>
                      {Object.keys(SEVERITY).map(t=><option key={t} value={t}>{ICONS[t]} {t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{fontSize:11,color:"var(--text2)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>LOCATION TYPE</label>
                    <select value={form.location} onChange={e=>setForm({...form,location:e.target.value})}>
                      {Object.keys(LOC_W).map(l=><option key={l} value={l}>{l.charAt(0).toUpperCase()+l.slice(1)}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{marginBottom:14}}>
                  <label style={{fontSize:11,color:"var(--text2)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>AREA / SECTOR</label>
                  <input value={form.area} onChange={e=>setForm({...form,area:e.target.value})} placeholder="e.g. Sector 5, Main Market Road"/>
                </div>
                <div style={{marginBottom:14}}>
                  <label style={{fontSize:11,color:"var(--text2)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>DESCRIPTION <span style={{color:"#dc2626"}}>*</span></label>
                  <textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={4} placeholder="Describe the issue: exact location, who is affected, how long it has existed, any safety concerns..." style={{resize:"vertical"}}/>
                  <div style={{fontSize:11,color:"var(--text3)",marginTop:5}}>💡 {form.description.length} chars · Longer, detailed descriptions improve AI accuracy</div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14,marginBottom:16}}>
                  <div>
                    <label style={{fontSize:11,color:"var(--text2)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>REPORTS FILED</label>
                    <input type="number" min="1" max="100" value={form.reports} onChange={e=>setForm({...form,reports:+e.target.value})}/>
                  </div>
                  <div>
                    <label style={{fontSize:11,color:"var(--text2)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>DAYS SINCE ISSUE</label>
                    <input type="number" min="0" max="60" value={form.days} onChange={e=>setForm({...form,days:+e.target.value})}/>
                  </div>
                  <div>
                    <label style={{fontSize:11,color:"var(--text2)",fontWeight:700,letterSpacing:.5,display:"block",marginBottom:6}}>WEATHER RISK?</label>
                    <select value={form.weatherRisk?"yes":"no"} onChange={e=>setForm({...form,weatherRisk:e.target.value==="yes"})}>
                      <option value="no">No</option><option value="yes">Yes — worsens in rain</option>
                    </select>
                  </div>
                </div>
                <label style={{display:"flex",alignItems:"center",gap:10,marginBottom:20,cursor:"pointer",fontSize:13,color:"var(--text2)"}}>
                  <input type="checkbox" checked={form.anonymous} onChange={e=>setForm({...form,anonymous:e.target.checked})} style={{width:"auto",padding:0}}/>
                  Submit anonymously (your name won't be shown publicly)
                </label>
                <button className="btn" onClick={handleSubmit} disabled={submitting||done} style={{width:"100%",padding:14,fontSize:15,background:done?"var(--green-l)":"linear-gradient(135deg,#15803d,#16a34a)",color:done?"#16a34a":"#fff",border:done?"1.5px solid #bbf7d0":"none",boxShadow:done?"none":"0 4px 16px rgba(22,163,74,.3)"}}>
                  {submitting?"🤖 AI is analyzing...":done?"✅ Submitted! +20 pts earned":"🚀 Submit & Analyze"}
                </button>
              </div>
            </div>
            {/* Score Preview */}
            <div>
              <div className="serif" style={{fontSize:18,marginBottom:14}}>Live Score Preview</div>
              <div className="card" style={{padding:22,marginBottom:14}}>
                <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:16}}>
                  <ScoreRing score={previewScore} size={70}/>
                  <div>
                    <div style={{fontSize:11,color:"var(--text3)",fontWeight:700,letterSpacing:.5}}>ESTIMATED PRIORITY</div>
                    <div style={{fontSize:24,fontWeight:800,color:previewPri.color,marginTop:2}}>{previewPri.label}</div>
                    <div style={{fontSize:11,color:"var(--text3)"}}>Score: {previewScore}/100</div>
                  </div>
                </div>
                <div className="pbar" style={{marginBottom:10}}>
                  <div className="pbar-fill" style={{width:`${previewScore}%`,background:`linear-gradient(90deg,${previewPri.accent}88,${previewPri.accent})`}}/>
                </div>
                <div style={{fontSize:12,color:"var(--text2)",background:"var(--surface2)",padding:"10px 12px",borderRadius:8}}>
                  <div style={{fontWeight:600,marginBottom:4}}>Expected SLA: <span style={{color:previewPri.color}}>{SLA_HOURS[previewPri.label]}h</span></div>
                  <div>Authorities must respond within this window.</div>
                </div>
              </div>
              <div className="card" style={{padding:20}}>
                <div style={{fontSize:14,fontWeight:700,marginBottom:12}}>Score Breakdown</div>
                {[{l:"Severity (type)",v:SEVERITY[form.type]||10,max:40},{l:"No. of Reports",v:Math.min((form.reports||1)*3.5,20),max:20},{l:"Location Impact",v:LOC_W[form.location]||8,max:20},{l:"Age of Issue",v:Math.min((form.days||0)*4,20),max:20},{l:"Weather Risk",v:form.weatherRisk?10:0,max:10}].map(row=>(
                  <div key={row.l} style={{marginBottom:10}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                      <span style={{fontSize:12,color:"var(--text2)"}}>{row.l}</span>
                      <span className="mono" style={{fontSize:12,fontWeight:700}}>{Math.round(row.v)}/{row.max}</span>
                    </div>
                    <div className="pbar"><div className="pbar-fill" style={{width:`${(row.v/row.max)*100}%`,background:"#16a34a"}}/></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── MY COMPLAINTS ── */}
        {tab==="my-complaints" && (
          <div>
            <div className="serif" style={{fontSize:24,marginBottom:20}}>My Complaints</div>
            {myComplaints.length===0 ? (
              <div style={{textAlign:"center",padding:"60px",background:"var(--surface)",borderRadius:16,border:"1.5px dashed var(--border)"}}>
                <div style={{fontSize:40,marginBottom:12}}>📭</div>
                <div style={{fontWeight:700,fontSize:16,marginBottom:8}}>No complaints yet</div>
                <div style={{fontSize:14,color:"var(--text2)",marginBottom:20}}>Be a responsible citizen — file your first complaint!</div>
                <button className="btn" onClick={()=>setTab("submit")} style={{padding:"12px 24px",background:"#16a34a",color:"#fff",fontSize:14}}>+ Report an Issue</button>
              </div>
            ):(
              <div style={{display:"flex",flexDirection:"column",gap:12}}>
                {myComplaints.sort((a,b)=>new Date(b.submittedAt)-new Date(a.submittedAt)).map(c=>{
                  const pri=getPri(c.score);const st=STATUS_CFG[c.status];
                  return (
                    <div key={c.id} className="card card-hover" style={{padding:20,cursor:"pointer"}} onClick={()=>setModal(c)}>
                      <div style={{display:"flex",gap:14}}>
                        <div style={{fontSize:28}}>{ICONS[c.type]}</div>
                        <div style={{flex:1}}>
                          <div style={{fontSize:14,fontWeight:600,marginBottom:6,lineHeight:1.4}}>{c.description}</div>
                          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
                            <span style={{fontSize:12,color:"var(--text2)"}}>📍{c.area}</span>
                            <span className="pill" style={{background:st.bg,color:st.color}}>{st.icon}{st.label}</span>
                            <span className="pill" style={{background:pri.bg,color:pri.color}}>{pri.label}</span>
                            <span style={{fontSize:12,color:"var(--text3)"}}>🗓{fmtDate(c.submittedAt)}</span>
                            {(c.comments||[]).length>0&&<span style={{fontSize:12,color:"var(--text3)"}}>💬{c.comments.length} comments</span>}
                          </div>
                          {c.aiRec&&<div style={{fontSize:12,background:"#fffbeb",border:"1px solid #fde68a",borderRadius:8,padding:"8px 12px",color:"#92400e"}}>🤖 <b>AI:</b> {c.aiRec}</div>}
                        </div>
                        <div style={{flexShrink:0,textAlign:"right"}}>
                          <ScoreRing score={c.score} size={52}/>
                          {c.eta&&<div style={{fontSize:11,color:"var(--text3)",marginTop:6}}>⏱ETA: {c.eta}h</div>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TRACK ── */}
        {tab==="track" && (
          <div>
            <div className="serif" style={{fontSize:24,marginBottom:6}}>Track Status</div>
            <div style={{fontSize:13,color:"var(--text2)",marginBottom:22}}>Live tracking for all your filed complaints.</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:22}}>
              {Object.entries(STATUS_CFG).slice(0,4).map(([s,cfg])=>{
                const cnt=complaints.filter(c=>c.status===s).length;
                return (
                  <div className="stat-card" key={s} style={{background:cfg.bg,border:`1px solid ${cfg.color}22`}}>
                    <div style={{fontSize:24}}>{cfg.icon}</div>
                    <div style={{fontSize:28,fontWeight:800,color:cfg.color,marginTop:8,lineHeight:1}}>{cnt}</div>
                    <div style={{fontSize:12,color:cfg.color,fontWeight:700,marginTop:4}}>{cfg.label}</div>
                  </div>
                );
              })}
            </div>
            <div className="card" style={{padding:24}}>
              <div className="serif" style={{fontSize:18,marginBottom:20}}>📍 Your Complaint Timeline</div>
              {myComplaints.length===0 ? (
                <div style={{textAlign:"center",padding:"30px",color:"var(--text3)"}}>No complaints to track yet.</div>
              ) : myComplaints.map((c,i)=>{
                const st=STATUS_CFG[c.status];const pri=getPri(c.score);
                const steps=["pending","in-progress","resolved"];
                const stepLabels=["Filed","In Progress","Resolved"];
                const idx=Math.max(0,steps.indexOf(c.status==="escalated"||c.status==="rejected"?"in-progress":c.status));
                return (
                  <div key={c.id} style={{marginBottom:i<myComplaints.length-1?32:0}}>
                    <div style={{display:"flex",gap:14,marginBottom:16,alignItems:"flex-start"}}>
                      <div style={{fontSize:22}}>{ICONS[c.type]}</div>
                      <div style={{flex:1}}>
                        <div style={{fontSize:13,fontWeight:700}}>{c.description.slice(0,80)}...</div>
                        <div style={{fontSize:11,color:"var(--text3)",marginTop:2,display:"flex",gap:8"}}>
                          <span>Filed {fmtDate(c.submittedAt)}</span>
                          <span>·</span>
                          <span>Score: {c.score}</span>
                          {c.eta&&<><span>·</span><span>ETA: {c.eta}h</span></>}
                        </div>
                      </div>
                      <span className="pill" style={{background:st.bg,color:st.color,flexShrink:0}}>{st.icon}{st.label}</span>
                    </div>
                    <div style={{paddingLeft:36}}>
                      <div style={{display:"flex",alignItems:"center",marginBottom:8}}>
                        {stepLabels.map((label,si)=>(
                          <div key={label} style={{display:"flex",alignItems:"center",flex:si<2?1:"none"}}>
                            <div style={{width:30,height:30,borderRadius:"50%",background:si<=idx?pri.ring:"var(--border)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:si<=idx?"#fff":"var(--text3)",fontWeight:700,flexShrink:0,boxShadow:si===idx?`0 0 0 4px ${pri.ring}22`:"none",transition:"all .3s"}}>
                              {si<idx?"✓":si+1}
                            </div>
                            {si<2&&<div style={{flex:1,height:3,background:si<idx?pri.ring:"var(--border)",margin:"0 6px",transition:"background .3s"}}/>}
                          </div>
                        ))}
                      </div>
                      <div style={{display:"flex",gap:0}}>
                        {stepLabels.map((label,si)=>(
                          <div key={label} style={{flex:si<2?1:"none",fontSize:11,color:si<=idx?"var(--text2)":"var(--text3)",fontWeight:si===idx?700:400,paddingRight:10}}>{label}</div>
                        ))}
                      </div>
                    </div>
                    {(c.comments||[]).length>0&&(
                      <div style={{marginTop:12,paddingLeft:36,background:"var(--surface2)",borderRadius:10,padding:"10px 14px"}}>
                        <div style={{fontSize:11,fontWeight:700,color:"var(--text3)",marginBottom:6}}>ADMIN RESPONSE</div>
                        {c.comments.filter(cm=>cm.isAdmin).map((cm,j)=>(
                          <div key={j} style={{fontSize:13,color:"var(--text)",lineHeight:1.5}}>{cm.text}<span style={{fontSize:11,color:"var(--text3)",marginLeft:8}}>{fmtDate(cm.time)}</span></div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── REWARDS ── */}
        {tab==="rewards" && (
          <div>
            <div className="serif" style={{fontSize:24,marginBottom:6}}>Rewards & Leaderboard</div>
            <div style={{fontSize:13,color:"var(--text2)",marginBottom:22}}>Earn points for filing complaints, voting, and community participation.</div>

            {/* My Points Card */}
            <div style={{background:"linear-gradient(135deg,#1e3a8a,#2563eb,#7c3aed)",borderRadius:18,padding:"22px 26px",marginBottom:22,color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div>
                <div className="serif" style={{fontSize:20}}>Your Civic Score</div>
                <div style={{fontSize:11,opacity:.7,marginTop:4}}>Keep contributing to earn more badges!</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:52,fontWeight:800,lineHeight:1}}>{myPoints}</div>
                <div style={{fontSize:12,opacity:.7}}>total points</div>
              </div>
            </div>

            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:18,marginBottom:18}}>
              {/* Points Breakdown */}
              <div className="card" style={{padding:20}}>
                <div className="serif" style={{fontSize:17,marginBottom:14}}>📊 Points Breakdown</div>
                {[{l:"Complaints Filed",v:myComplaints.length,pts:myComplaints.length*20,icon:"📋"},{l:"Issues Resolved",v:myComplaints.filter(c=>c.status==="resolved").length,pts:myComplaints.filter(c=>c.status==="resolved").length*50,icon:"✅"},{l:"Votes Cast",v:upvoted.length,pts:upvoted.length*5,icon:"👆"},{l:"Base Points",v:"-",pts:user.points||0,icon:"🎁"}].map(row=>(
                  <div key={row.l} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
                    <div style={{display:"flex",gap:10,alignItems:"center"}}>
                      <span style={{fontSize:18}}>{row.icon}</span>
                      <div>
                        <div style={{fontSize:13,fontWeight:600}}>{row.l}</div>
                        <div style={{fontSize:11,color:"var(--text3)"}}>Count: {row.v}</div>
                      </div>
                    </div>
                    <span className="mono" style={{fontSize:14,fontWeight:800,color:"var(--blue)"}}>+{row.pts}</span>
                  </div>
                ))}
              </div>

              {/* Badges */}
              <div className="card" style={{padding:20}}>
                <div className="serif" style={{fontSize:17,marginBottom:14}}>🏅 Badges</div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                  {BADGES.map(b=>{
                    const earned=b.cond(myComplaints.length,upvoted.length);
                    return (
                      <div key={b.id} className="reward-card" style={{background:earned?"linear-gradient(135deg,#fef9c3,#fef08a)":"var(--surface2)",border:`1.5px solid ${earned?"#fde047":"var(--border)"}`,opacity:earned?1:.5}}>
                        <div style={{fontSize:30,marginBottom:6}}>{b.icon}</div>
                        <div style={{fontSize:12,fontWeight:700,color:earned?"#a16207":"var(--text3)"}}>{b.label}</div>
                        <div style={{fontSize:10,color:earned?"#854d0e":"var(--text3)",marginTop:4}}>{b.desc}</div>
                        {earned&&<div style={{fontSize:10,color:"#16a34a",fontWeight:700,marginTop:6}}>✅ Earned!</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Leaderboard */}
            <div className="card" style={{padding:20}}>
              <div className="serif" style={{fontSize:17,marginBottom:14}}>🏆 Community Leaderboard</div>
              {Object.values(DEMO_USERS).filter(u=>u.role==="citizen").map((u,i)=>{
                const uComplaints=complaints.filter(c=>c.citizenUsername===u.username);
                const pts=(u.points||0)+uComplaints.length*20+uComplaints.filter(c=>c.status==="resolved").length*50+(u.votesGiven||0)*5;
                const isMe=u.username===user.username;
                return (
                  <div key={u.username} style={{display:"flex",alignItems:"center",gap:14,padding:"12px 14px",borderRadius:12,background:isMe?"var(--blue-l)":"transparent",border:isMe?"1.5px solid var(--blue-m)":"1.5px solid transparent",marginBottom:8}}>
                    <div style={{fontSize:20,fontWeight:900,color:i===0?"#f59e0b":i===1?"#94a3b8":"#cd7c2f",width:28}}>{i===0?"🥇":i===1?"🥈":"🥉"}</div>
                    <div style={{fontSize:24}}>{u.avatar}</div>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:700,fontSize:14}}>{u.name} {isMe&&<span style={{fontSize:11,color:"var(--blue)"}}>· You</span>}</div>
                      <div style={{fontSize:11,color:"var(--text3)"}}>{u.area} · {uComplaints.length} complaints</div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div className="mono" style={{fontSize:18,fontWeight:800,color:"var(--blue)"}}>{pts}</div>
                      <div style={{fontSize:10,color:"var(--text3)"}}>points</div>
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

// ── Shared Modal ──────────────────────────────────────────────────────────────
function ComplaintModal({ c, onClose, onStatus, onVote, onComment, upvoted, isAdmin }) {
  const [commentText, setCommentText] = useState("");
  const pri=getPri(c.score);const st=STATUS_CFG[c.status];
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-box" onClick={e=>e.stopPropagation()}>
        {/* Header */}
        <div style={{padding:"20px 24px 16px",borderBottom:"1px solid var(--border)",background:pri.bg,borderRadius:"22px 22px 0 0"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
            <div style={{display:"flex",gap:12}}>
              <div style={{fontSize:34}}>{ICONS[c.type]}</div>
              <div>
                <div className="serif" style={{fontSize:20}}>{c.type.charAt(0).toUpperCase()+c.type.slice(1)} Issue</div>
                <div style={{fontSize:12,color:"var(--text3)",marginTop:2}}>#{c.id} · {c.area} · {fmtDate(c.submittedAt)}</div>
                {c.submittedBy&&<div style={{fontSize:11,color:"var(--text2)",marginTop:2}}>👤 {c.submittedBy}</div>}
              </div>
            </div>
            <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
              <ScoreRing score={c.score} size={54}/>
              <button onClick={onClose} style={{border:"none",background:"rgba(0,0,0,.07)",width:30,height:30,borderRadius:"50%",cursor:"pointer",fontSize:14,color:"var(--text2)"}}>✕</button>
            </div>
          </div>
        </div>

        <div style={{padding:"22px 24px"}}>
          {/* Description */}
          <div style={{fontSize:14,lineHeight:1.7,color:"var(--text)",background:"var(--surface2)",padding:"14px 16px",borderRadius:10,marginBottom:16,border:"1px solid var(--border)"}}>{c.description}</div>

          {/* AI Analysis */}
          {c.aiUrgency&&(
            <div style={{background:"#fffbeb",border:"1.5px solid #fde68a",borderRadius:12,padding:"14px 16px",marginBottom:16}}>
              <div style={{fontSize:11,color:"#92400e",fontWeight:700,letterSpacing:.5,marginBottom:8}}>🤖 AI ANALYSIS</div>
              <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:8}}>
                <span className="pill" style={{background:pri.bg,color:pri.color}}>{c.aiUrgency}</span>
                <span style={{fontSize:13,color:"#78350f",fontWeight:600}}>{c.aiReason}</span>
              </div>
              {c.aiRec&&<div style={{fontSize:13,color:"#92400e",lineHeight:1.6,background:"#fff",padding:"8px 12px",borderRadius:8}}>📋 {c.aiRec}</div>}
              {c.eta&&<div style={{fontSize:12,color:"var(--blue)",marginTop:8,fontWeight:600}}>⏱ ETA: {c.eta}h · SLA: {SLA_HOURS[getPri(c.score).label]}h</div>}
            </div>
          )}

          {/* Meta */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:16}}>
            {[["Location",c.location],["Reports",c.reports],["Days Old",c.days],["Votes",c.votes],["Weather",c.weatherRisk?"⚠️ Yes":"No"],["Priority",pri.label]].map(([k,v])=>(
              <div key={k} style={{background:"var(--surface2)",borderRadius:8,padding:"10px 12px",border:"1px solid var(--border)"}}>
                <div style={{fontSize:10,color:"var(--text3)",fontWeight:700,letterSpacing:.3,marginBottom:3}}>{k.toUpperCase()}</div>
                <div style={{fontSize:13,fontWeight:600,textTransform:"capitalize"}}>{v}</div>
              </div>
            ))}
          </div>

          {/* SLA breached warning */}
          {c.slaBreached&&(
            <div style={{background:"#f5f3ff",border:"1.5px solid #c4b5fd",borderRadius:10,padding:"10px 14px",marginBottom:16,display:"flex",gap:10,alignItems:"center"}}>
              <span style={{fontSize:20}}>⏰</span>
              <div style={{fontSize:13,color:"#6d28d9",fontWeight:600}}>SLA Breached — This complaint exceeded the {SLA_HOURS[pri.label]}h response time limit.</div>
            </div>
          )}

          {/* Comments */}
          {(c.comments||[]).length>0&&(
            <div style={{marginBottom:16}}>
              <div style={{fontSize:12,fontWeight:700,color:"var(--text2)",marginBottom:10}}>💬 COMMENTS ({c.comments.length})</div>
              <div style={{display:"flex",flexDirection:"column",gap:10,maxHeight:180,overflowY:"auto",padding:"2px"}}>
                {c.comments.map((cm,i)=>(
                  <div key={i} style={{display:"flex",flexDirection:"column",alignItems:cm.isAdmin?"flex-end":"flex-start"}}>
                    <div className={`comment-bubble${cm.isAdmin?" admin":""}`}>
                      <div style={{fontSize:11,fontWeight:700,color:cm.isAdmin?"var(--blue)":"var(--text2)",marginBottom:4}}>{cm.author} {cm.isAdmin&&"👮"}</div>
                      <div>{cm.text}</div>
                    </div>
                    <div style={{fontSize:10,color:"var(--text3)",marginTop:3}}>{fmtDate(cm.time)} · {fmtTime(cm.time)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add Comment */}
          <div style={{marginBottom:16,display:"flex",gap:10}}>
            <input value={commentText} onChange={e=>setCommentText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&commentText.trim()&&onComment&&(onComment(c.id,commentText),setCommentText(""))} placeholder={isAdmin?"Add official response...":"Add a comment..."}/>
            <button className="btn" onClick={()=>{if(commentText.trim()&&onComment){onComment(c.id,commentText);setCommentText("");}}} style={{padding:"0 16px",background:"var(--blue)",color:"#fff",flexShrink:0,fontSize:15}}>↑</button>
          </div>

          {/* Actions */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}>
            {!isAdmin&&(
              <button className="btn" onClick={()=>onVote?.(c.id)} style={{padding:"10px 16px",fontSize:13,background:upvoted?.includes(c.id)?"var(--blue-l)":"var(--surface2)",color:upvoted?.includes(c.id)?"var(--blue)":"var(--text2)",border:`1.5px solid ${upvoted?.includes(c.id)?"var(--blue-m)":"var(--border)"}`}}>
                👆 Upvote ({c.votes})
              </button>
            )}
            {isAdmin&&onStatus&&(
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                {Object.entries(STATUS_CFG).map(([s,cfg])=>(
                  <button key={s} className="btn" onClick={()=>onStatus(c.id,s)} style={{padding:"7px 11px",fontSize:11,background:c.status===s?cfg.bg:"var(--surface2)",color:c.status===s?cfg.color:"var(--text2)",border:`1.5px solid ${c.status===s?cfg.color+"44":"var(--border)"}`}}>
                    {cfg.icon}{cfg.label}
                  </button>
                ))}
              </div>
            )}
            <span className="pill" style={{background:st.bg,color:st.color,marginLeft:"auto"}}>{st.icon}{st.label}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Score Ring ────────────────────────────────────────────────────────────────
function ScoreRing({ score, size }) {
  const pri=getPri(score);const r=size/2-5;const circ=2*Math.PI*r;const dash=(score/100)*circ;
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
