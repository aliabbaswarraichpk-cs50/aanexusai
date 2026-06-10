"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const DOC_TYPES = [
  { id: "pdf",      label: "PDF Report",   icon: "📄", desc: "Structured professional document" },
  { id: "pptx",     label: "Presentation", icon: "📊", desc: "Slide deck via PptxGenJS"         },
  { id: "summary",  label: "Summary",      icon: "📝", desc: "Executive one-pager PDF"          },
  { id: "proposal", label: "Proposal",     icon: "📋", desc: "Business proposal PDF"            },
];

const TONES = ["Professional", "Casual", "Academic", "Creative"];

const DOC_INSERTS = [
  { icon: "📄", label: "PDF Report",   id: "pdf"      },
  { icon: "📊", label: "Presentation", id: "pptx"     },
  { icon: "📝", label: "Summary",      id: "summary"  },
  { icon: "📋", label: "Proposal",     id: "proposal" },
];

const MODE_TABS = [
  { href:"/chat",     label:"Chat",  icon:<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/> },
  { href:"/code",     label:"Code",  icon:<><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></> },
  { href:"/document", label:"Docs",  icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
];

// All theme names extracted from route.js PDF + PPTX registries (deduped)
const ALL_THEMES = [
  { id: "",                  label: "Random",          swatch: "#888" },
  { id: "midnight-serif",    label: "Midnight Serif",  swatch: "#0f172a" },
  { id: "linen-classic",     label: "Linen Classic",   swatch: "#faf7f2" },
  { id: "emerald-modern",    label: "Emerald Modern",  swatch: "#064e3b" },
  { id: "golden-editorial",  label: "Golden Editorial",swatch: "#1c1209" },
  { id: "indigo-tech",       label: "Indigo Tech",     swatch: "#1e1b4b" },
  { id: "rose-corporate",    label: "Rose Corporate",  swatch: "#fff1f2" },
  { id: "cyan-executive",    label: "Cyan Executive",  swatch: "#083344" },
  { id: "mono-technical",    label: "Mono Technical",  swatch: "#0f172a" },
  { id: "violet-luxe",       label: "Violet Luxe",     swatch: "#2e1065" },
  { id: "charcoal-warm",     label: "Charcoal Warm",   swatch: "#1c1917" },
  { id: "ocean-breeze",      label: "Ocean Breeze",    swatch: "#0c4a6e" },
  { id: "forest-sage",       label: "Forest Sage",     swatch: "#14532d" },
  { id: "crimson-bold",      label: "Crimson Bold",    swatch: "#450a0a" },
  { id: "slate-modern",      label: "Slate Modern",    swatch: "#1e293b" },
  { id: "parchment-ancient", label: "Parchment Ancient",swatch:"#78350f" },
  { id: "neon-dark",         label: "Neon Dark",       swatch: "#020617" },
  { id: "midnight-blue",     label: "Midnight Blue",   swatch: "#0f172a" },
  { id: "forest-green",      label: "Forest Green",    swatch: "#064e3b" },
  { id: "golden-dusk",       label: "Golden Dusk",     swatch: "#1c1209" },
  { id: "rose-bold",         label: "Rose Bold",       swatch: "#881337" },
  { id: "indigo-clean",      label: "Indigo Clean",    swatch: "#1e1b4b" },
  { id: "slate-mono",        label: "Slate Mono",      swatch: "#020617" },
  { id: "teal-wave",         label: "Teal Wave",       swatch: "#083344" },
];

function PlusPopover({ current, onSelect, onClose }) {
  return (
    <>
      <div style={{ position:"fixed",inset:0,zIndex:49 }} onClick={onClose} />
      <div className="plus-popover">
        <div className="plus-popover-title">Document type</div>
        {DOC_INSERTS.map((item) => (
          <button key={item.id}
            className={`plus-popover-item ${current === item.id ? "active" : ""}`}
            onClick={() => { onSelect(item.id); onClose(); }}>
            <span className="plus-popover-icon">{item.icon}</span>
            <span>{item.label}</span>
            {current === item.id && (
              <svg style={{marginLeft:"auto",flexShrink:0}} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--amber)" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
            )}
          </button>
        ))}
      </div>
    </>
  );
}

export default function DocumentPage() {
  const [docType,      setDocType]      = useState("pdf");
  const [topic,        setTopic]        = useState("");
  const [details,      setDetails]      = useState("");
  const [tone,         setTone]         = useState("Professional");
  const [pages,        setPages]        = useState("4");
  const [contentMode,  setContentMode]  = useState("ai");   // "ai" | "user"
  const [userContent,  setUserContent]  = useState("");
  const [theme,        setTheme]        = useState("");      // "" = random
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState("");
  const [step,         setStep]         = useState("idle");
  const [dlUrl,        setDlUrl]        = useState(null);
  const [dlName,       setDlName]       = useState("");
  const [sidebarOpen,  setSidebarOpen]  = useState(false);
  const [isMobile,     setIsMobile]     = useState(false);
  const [sidebarTab,   setSidebarTab]   = useState("type");
  const [showPlus,     setShowPlus]     = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = (e) => {
      setIsMobile(e.matches);
      setSidebarOpen(!e.matches);
    };
    update(mq);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  async function generate() {
    if (!topic.trim() || loading) return;
    if (contentMode === "user" && !userContent.trim()) {
      setError("Please paste your content in the Content tab, or switch to AI mode.");
      return;
    }
    setLoading(true); setError(""); setDlUrl(null); setStep("generating");
    if (isMobile) setSidebarOpen(false);

    try {
      const res = await fetch("/api/document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, details, tone, pages, docType, contentMode, userContent, theme }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const json = await res.json();
        setError(json.error || "Unknown error"); setStep("idle"); setLoading(false); return;
      }
      if (!res.ok) { setError(`Server error ${res.status}`); setStep("idle"); setLoading(false); return; }

      const blob     = await res.blob();
      const url      = URL.createObjectURL(blob);
      const filename = res.headers.get("content-disposition")
        ?.match(/filename="?([^"]+)"?/)?.[1]
        || `document.${docType === "pptx" ? "pptx" : "pdf"}`;

      setDlUrl(url); setDlName(filename); setStep("done");
      const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
    } catch (e) { setError(e.message); setStep("idle"); }
    setLoading(false);
  }

  function download() {
    if (!dlUrl) return;
    const a = document.createElement("a"); a.href = dlUrl; a.download = dlName; a.click();
  }

  function reset() {
    setStep("idle"); setDlUrl(null); setDlName(""); setError(""); setTopic(""); setUserContent("");
  }

  const isPptx      = docType === "pptx";
  const currentType = DOC_TYPES.find(d => d.id === docType);
  const selectedTheme = ALL_THEMES.find(t => t.id === theme) || ALL_THEMES[0];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=Syne+Mono&family=Lora:ital,wght@0,400;0,500;1,400&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; overflow: hidden; background: #f5f2ec; }
        :root {
          --sand:#f5f2ec; --sand2:#ede9e0; --sand3:#e0dbd0;
          --ink:#1a1814; --ink2:#3d3a34; --ink3:#7a766e; --ink4:#b0ab9f;
          --amber:#c8873a; --amber2:#e6a254; --amber-bg:rgba(200,135,58,0.08);
          --border:rgba(26,24,20,0.1); --border2:rgba(26,24,20,0.07);
          --r:10px; --r-lg:16px;
        }
        @keyframes spin   { to { transform:rotate(360deg) } }
        @keyframes up     { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes rowIn  { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glow   { 0%,100%{box-shadow:0 0 0 0 rgba(63,207,142,0.4)} 50%{box-shadow:0 0 0 4px rgba(63,207,142,0)} }
        @keyframes pulse  { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes popIn  { from{opacity:0;transform:translateY(8px) scale(0.97)} to{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes checkIn{ from{opacity:0;transform:scale(0.8)} to{opacity:1;transform:scale(1)} }

        .shell { display:flex; height:100dvh; background:var(--sand); font-family:'Syne',sans-serif; color:var(--ink); -webkit-font-smoothing:antialiased; }

        /* ── SIDEBAR ── */
        .sidebar { width:260px; flex-shrink:0; display:flex; flex-direction:column; background:var(--ink); color:var(--sand); overflow:hidden; transition:width 0.3s cubic-bezier(.4,0,.2,1); position:relative; z-index:10; }
        .sidebar.closed { width:0; }
        .sidebar.open   { width:260px; }
        .sb-top      { padding:22px 20px 0; flex-shrink:0; }
        .sb-wordmark { font-size:11px; font-weight:600; letter-spacing:0.2em; text-transform:uppercase; color:var(--amber2); white-space:nowrap; margin-bottom:16px; font-family:'Syne Mono',monospace; }
        .sb-rule     { height:1px; background:rgba(255,255,255,0.07); margin:14px 20px; flex-shrink:0; }
        .sb-body     { flex:1; overflow-y:auto; padding:0 20px; display:flex; flex-direction:column; gap:4px; }
        .sb-body::-webkit-scrollbar { width:3px; }
        .sb-body::-webkit-scrollbar-thumb { background:rgba(255,255,255,0.1); }
        .sb-label    { font-family:'Syne Mono',monospace; font-size:9.5px; letter-spacing:0.14em; text-transform:uppercase; color:rgba(255,255,255,0.3); display:block; margin-bottom:8px; white-space:nowrap; }

        /* Sidebar tab bar — now 3 tabs */
        .sb-tabs { display:flex; gap:2px; margin-bottom:14px; }
        .sb-tab  { flex:1; padding:7px 3px; border-radius:var(--r); border:1px solid transparent; background:transparent; font-size:10px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.4); cursor:pointer; transition:all 0.15s; text-align:center; white-space:nowrap; }
        .sb-tab:hover  { background:rgba(255,255,255,0.05); }
        .sb-tab.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.25); color:var(--amber2); }

        /* Type list */
        .type-list { display:flex; flex-direction:column; gap:3px; margin-bottom:8px; }
        .type-item { display:flex; align-items:center; gap:10px; padding:9px 10px; border-radius:var(--r); border:1px solid transparent; background:transparent; cursor:pointer; transition:all 0.15s; width:100%; text-align:left; }
        .type-item:hover  { background:rgba(255,255,255,0.05); }
        .type-item.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.2); }
        .type-icon-wrap { font-size:15px; width:28px; height:28px; border-radius:7px; background:rgba(255,255,255,0.05); display:flex; align-items:center; justify-content:center; flex-shrink:0; }
        .type-meta      { flex:1; min-width:0; }
        .type-name { font-size:12px; font-weight:600; color:rgba(255,255,255,0.8); display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-family:'Syne',sans-serif; }
        .type-desc { font-size:10px; color:rgba(255,255,255,0.3); display:block; margin-top:1px; font-family:'Syne Mono',monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .type-item.active .type-name { color:var(--amber2); }

        /* Tone grid */
        .tone-grid { display:grid; grid-template-columns:1fr 1fr; gap:3px; margin-bottom:16px; }
        .tone-btn  { padding:7px 8px; border-radius:7px; border:1px solid transparent; background:rgba(255,255,255,0.03); cursor:pointer; font-size:11px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.45); transition:all 0.12s; text-align:left; }
        .tone-btn:hover  { background:rgba(255,255,255,0.07); color:rgba(255,255,255,0.8); }
        .tone-btn.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.3); color:var(--amber2); font-weight:600; }

        /* Pages slider */
        .pages-row { display:flex; align-items:center; gap:10px; margin-bottom:16px; }
        .pages-val { font-family:'Syne Mono',monospace; font-size:12px; color:var(--amber2); font-weight:700; min-width:22px; text-align:right; }
        input[type="range"] { flex:1; accent-color:var(--amber); }

        /* Details textarea */
        .sb-textarea { width:100%; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); border-radius:var(--r); padding:10px 12px; font-size:12px; font-family:'Syne',sans-serif; color:rgba(255,255,255,0.7); outline:none; resize:none; line-height:1.65; transition:border-color 0.15s; margin-bottom:14px; }
        .sb-textarea:focus { border-color:rgba(200,135,58,0.4); }
        .sb-textarea::placeholder { color:rgba(255,255,255,0.22); font-size:11.5px; }

        /* ── CONTENT MODE TOGGLE ── */
        .mode-toggle { display:flex; gap:2px; margin-bottom:14px; background:rgba(255,255,255,0.04); border-radius:8px; padding:3px; }
        .mode-toggle-btn { flex:1; padding:6px 4px; border-radius:6px; border:none; background:transparent; font-size:10.5px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.4); cursor:pointer; transition:all 0.15s; text-align:center; }
        .mode-toggle-btn:hover { color:rgba(255,255,255,0.7); }
        .mode-toggle-btn.active { background:var(--amber); color:#fff; font-weight:600; }

        /* User content note */
        .content-note { font-size:10px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.3); line-height:1.6; margin-bottom:10px; }

        /* ── THEME PICKER ── */
        .theme-select { width:100%; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); border-radius:8px; padding:8px 10px; font-size:11.5px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.75); outline:none; cursor:pointer; margin-bottom:14px; appearance:none; -webkit-appearance:none; }
        .theme-select:focus { border-color:rgba(200,135,58,0.4); }
        .theme-swatch-row { display:flex; align-items:center; gap:8px; margin-bottom:14px; }
        .theme-swatch { width:18px; height:18px; border-radius:5px; border:1px solid rgba(255,255,255,0.15); flex-shrink:0; }
        .theme-swatch-label { font-size:11px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.5); }

        /* Sidebar footer */
        .sb-footer { padding:12px 20px 18px; flex-shrink:0; display:flex; flex-direction:column; gap:6px; }
        .gen-btn { width:100%; padding:11px; border-radius:var(--r); border:none; background:var(--sand); color:var(--ink); font-family:'Syne',sans-serif; font-size:13px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px; transition:all 0.15s; }
        .gen-btn:hover:not(:disabled) { background:var(--amber); color:#fff; }
        .gen-btn:disabled { opacity:0.3; cursor:not-allowed; }
        .sb-error { padding:8px 11px; border-radius:7px; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.2); font-size:10.5px; color:#f87171; font-family:'Syne Mono',monospace; line-height:1.5; }

        /* ── MAIN ── */
        .main { flex:1; display:flex; flex-direction:column; overflow:hidden; min-width:0; }

        .topbar       { height:54px; display:flex; align-items:center; padding:0 20px; gap:12px; border-bottom:1px solid var(--border); flex-shrink:0; background:rgba(245,242,236,0.9); backdrop-filter:blur(10px); }
        .toggle-btn   { width:32px; height:32px; display:flex; align-items:center; justify-content:center; border-radius:7px; border:1px solid var(--border); background:none; cursor:pointer; color:var(--ink3); transition:all 0.15s; flex-shrink:0; }
        .toggle-btn:hover { background:var(--sand2); color:var(--ink); }
        .topbar-title { font-size:13px; font-weight:700; letter-spacing:0.05em; color:var(--ink); text-transform:uppercase; }
        .topbar-slash { color:var(--ink4); margin:0 4px; }
        .model-badge  { font-family:'Syne Mono',monospace; font-size:11px; color:var(--amber); background:var(--amber-bg); border:1px solid rgba(200,135,58,0.2); border-radius:5px; padding:3px 8px; white-space:nowrap; }
        .topbar-right { margin-left:auto; display:flex; align-items:center; gap:8px; }
        .online-pill  { display:flex; align-items:center; gap:5px; font-family:'Syne Mono',monospace; font-size:10.5px; color:var(--ink3); }
        .online-dot   { width:6px; height:6px; border-radius:50%; background:#3fcf8e; animation:glow 2s ease infinite; }
        .status-pill  { font-family:'Syne Mono',monospace; font-size:10.5px; border:1px solid var(--border); border-radius:5px; padding:3px 8px; }
        .status-pill.live { color:var(--amber); border-color:rgba(200,135,58,0.35); background:var(--amber-bg); animation:pulse 1.5s ease infinite; }
        .status-pill.done { color:#3fcf8e; border-color:rgba(63,207,142,0.3); background:rgba(63,207,142,0.07); }

        .mode-nav { display:flex; align-items:center; gap:2px; padding:0 20px; height:40px; border-bottom:1px solid var(--border); background:rgba(245,242,236,0.95); flex-shrink:0; overflow-x:auto; scrollbar-width:none; }
        .mode-nav::-webkit-scrollbar { display:none; }
        .mode-tab { display:flex; align-items:center; gap:6px; padding:5px 12px; border-radius:7px; border:none; background:none; font-family:'Syne Mono',monospace; font-size:11px; font-weight:600; color:var(--ink4); cursor:pointer; transition:all 0.15s; white-space:nowrap; text-decoration:none; }
        .mode-tab:hover  { background:var(--sand2); color:var(--ink2); }
        .mode-tab.active { background:var(--ink); color:#fff; }
        .mode-tab.active svg { opacity:1; }
        .mode-tab svg { opacity:0.5; }

        .output-scroll { flex:1; overflow-y:auto; scrollbar-width:thin; scrollbar-color:var(--sand3) transparent; }
        .output-scroll::-webkit-scrollbar { width:4px; }
        .output-scroll::-webkit-scrollbar-thumb { background:var(--sand3); border-radius:4px; }
        .output-inner  { max-width:820px; margin:0 auto; padding:24px 24px 16px; display:flex; flex-direction:column; gap:16px; }

        .out-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; min-height:340px; color:var(--ink4); text-align:center; animation:up 0.4s cubic-bezier(.4,0,.2,1) both; }
        .out-empty-icon { width:56px; height:56px; border-radius:14px; border:1px solid var(--border); background:var(--sand2); display:flex; align-items:center; justify-content:center; }
        .out-empty p     { font-size:14px; font-weight:600; color:var(--ink3); font-family:'Syne',sans-serif; }
        .out-empty small { font-size:11px; color:var(--ink4); font-family:'Syne Mono',monospace; line-height:1.65; max-width:280px; }

        .doc-suggestions { display:grid; grid-template-columns:1fr 1fr; gap:10px; max-width:560px; width:100%; margin-top:4px; }
        .doc-sug-card { padding:14px 16px; border-radius:var(--r); border:1px solid var(--border); background:#fff; cursor:pointer; transition:all 0.18s; text-align:left; display:flex; align-items:center; gap:10px; box-shadow:0 1px 3px rgba(0,0,0,0.04); }
        .doc-sug-card:hover { border-color:var(--amber); box-shadow:0 4px 16px rgba(200,135,58,0.1); transform:translateY(-2px); }
        .doc-sug-icon  { font-size:18px; flex-shrink:0; }
        .doc-sug-label { font-size:12.5px; font-weight:600; color:var(--ink); line-height:1.35; }
        .doc-sug-hint  { font-size:10.5px; color:var(--ink4); font-family:'Syne Mono',monospace; margin-top:2px; }

        .out-generating { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:20px; min-height:340px; animation:up 0.3s cubic-bezier(.4,0,.2,1) both; }
        .doc-spinner    { width:44px; height:44px; border:3px solid var(--sand3); border-top-color:var(--amber); border-radius:50%; animation:spin 0.85s linear infinite; }
        .gen-label      { font-family:'Syne Mono',monospace; font-size:12px; color:var(--ink3); text-align:center; line-height:1.6; }
        .gen-sub        { font-size:10px; color:var(--ink4); margin-top:3px; }

        .ai-row     { display:flex; gap:14px; animation:rowIn 0.3s cubic-bezier(.4,0,.2,1) both; }
        .ai-avatar  { width:28px; height:28px; flex-shrink:0; border-radius:7px; border:1px solid var(--border); background:#fff; display:flex; align-items:center; justify-content:center; color:var(--amber); margin-top:3px; box-shadow:0 1px 4px rgba(0,0,0,0.06); }
        .ai-content { flex:1; min-width:0; display:flex; flex-direction:column; gap:14px; }

        .done-card  { background:#fff; border:1px solid var(--border); border-radius:var(--r-lg); padding:24px; display:flex; flex-direction:column; gap:18px; box-shadow:0 2px 12px rgba(0,0,0,0.05); animation:checkIn 0.3s cubic-bezier(.4,0,.2,1) both; }
        .done-top   { display:flex; align-items:center; gap:14px; }
        .done-check { width:44px; height:44px; border-radius:11px; background:rgba(63,207,142,0.1); border:1px solid rgba(63,207,142,0.25); display:flex; align-items:center; justify-content:center; flex-shrink:0; }
        .done-title { font-family:'Syne',sans-serif; font-size:15px; font-weight:700; color:var(--ink); margin-bottom:3px; }
        .done-name  { font-family:'Syne Mono',monospace; font-size:11px; color:var(--ink4); word-break:break-all; }
        .done-meta  { display:flex; gap:8px; flex-wrap:wrap; }
        .done-chip  { display:flex; align-items:center; gap:5px; font-family:'Syne Mono',monospace; font-size:10.5px; color:var(--ink4); background:var(--sand2); border:1px solid var(--border); border-radius:20px; padding:3px 10px; }
        .done-chip span { width:5px; height:5px; border-radius:50%; background:var(--amber); flex-shrink:0; }
        .done-actions { display:flex; gap:8px; }
        .dl-btn   { flex:1; display:flex; align-items:center; justify-content:center; gap:7px; padding:11px 0; border-radius:var(--r); border:none; background:var(--ink); color:#fff; font-family:'Syne',sans-serif; font-size:13px; font-weight:700; cursor:pointer; transition:all 0.15s; }
        .dl-btn:hover { background:var(--amber); }
        .new-doc-btn { padding:11px 18px; border-radius:var(--r); border:1px solid var(--border); background:transparent; color:var(--ink3); font-family:'Syne',sans-serif; font-size:12.5px; font-weight:600; cursor:pointer; transition:all 0.15s; white-space:nowrap; }
        .new-doc-btn:hover { background:var(--sand2); color:var(--ink); }

        .error-strip { padding:9px 14px; border-radius:8px; background:rgba(239,68,68,0.07); border:1px solid rgba(239,68,68,0.2); font-family:'Syne Mono',monospace; font-size:11px; color:#dc2626; display:flex; align-items:center; gap:8px; }

        .input-area  { padding:12px 24px 18px; border-top:1px solid var(--border); flex-shrink:0; background:rgba(245,242,236,0.92); backdrop-filter:blur(10px); position:relative; }
        .input-inner { max-width:820px; margin:0 auto; }
        .input-shell { display:flex; align-items:center; gap:8px; background:#fff; border:1.5px solid var(--border); border-radius:14px; padding:10px 10px 10px 12px; transition:border-color 0.2s,box-shadow 0.2s; box-shadow:0 2px 8px rgba(0,0,0,0.04); }
        .input-shell:focus-within { border-color:var(--amber); box-shadow:0 0 0 3px rgba(200,135,58,0.1),0 2px 8px rgba(0,0,0,0.04); }
        .input-shell input { flex:1; border:none; outline:none; background:none; font-size:14.5px; font-family:'Syne',sans-serif; color:var(--ink); line-height:1.6; min-width:0; }
        .input-shell input::placeholder { color:var(--ink4); }

        .plus-btn { width:32px; height:32px; border-radius:8px; border:1px solid var(--border); background:var(--sand2); display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; transition:all 0.15s; color:var(--ink3); }
        .plus-btn:hover  { background:var(--sand3); color:var(--ink); border-color:var(--ink4); }
        .plus-btn.active { background:var(--amber-bg); border-color:var(--amber); color:var(--amber); }

        .plus-popover { position:absolute; bottom:calc(100% + 8px); left:24px; width:220px; background:#fff; border:1px solid var(--border); border-radius:12px; box-shadow:0 8px 32px rgba(0,0,0,0.12); padding:8px; z-index:50; animation:popIn 0.18s cubic-bezier(.4,0,.2,1) both; }
        .plus-popover-title { font-family:'Syne Mono',monospace; font-size:9.5px; letter-spacing:0.14em; text-transform:uppercase; color:var(--ink4); padding:4px 8px 8px; }
        .plus-popover-item { display:flex; align-items:center; gap:9px; width:100%; padding:8px 10px; border-radius:8px; border:none; background:none; cursor:pointer; font-family:'Syne',sans-serif; font-size:12.5px; font-weight:500; color:var(--ink2); transition:all 0.12s; text-align:left; }
        .plus-popover-item:hover  { background:var(--sand2); color:var(--ink); }
        .plus-popover-item.active { background:var(--amber-bg); color:var(--amber); }
        .plus-popover-icon { font-size:14px; width:24px; text-align:center; flex-shrink:0; }

        /* Mode badge in input bar */
        .mode-badge-input { display:flex; align-items:center; gap:5px; font-size:10px; font-family:'Syne Mono',monospace; color:var(--ink4); background:var(--sand2); border:1px solid var(--border); border-radius:6px; padding:3px 8px; white-space:nowrap; flex-shrink:0; }
        .mode-badge-input.user-mode { color:var(--amber); border-color:rgba(200,135,58,0.3); background:var(--amber-bg); }

        .run-btn { display:flex; align-items:center; gap:6px; padding:0 18px; height:36px; border-radius:var(--r); border:none; background:var(--ink); color:#fff; font-family:'Syne',sans-serif; font-size:13px; font-weight:700; cursor:pointer; transition:all 0.15s; white-space:nowrap; flex-shrink:0; }
        .run-btn:hover:not(:disabled) { background:var(--amber); }
        .run-btn:disabled { opacity:0.28; cursor:not-allowed; }
        .run-btn:active:not(:disabled) { transform:scale(0.97); }
        .btn-spinner { width:12px; height:12px; border:2px solid rgba(255,255,255,0.3); border-top-color:#fff; border-radius:50%; animation:spin 0.65s linear infinite; flex-shrink:0; }
        .ctx-chips { display:flex; align-items:center; gap:5px; flex-wrap:wrap; flex:1; min-width:0; overflow:hidden; }
        .ctx-chip  { display:flex; align-items:center; gap:4px; font-size:10.5px; font-family:'Syne Mono',monospace; color:var(--ink4); background:var(--sand2); border:1px solid var(--border); border-radius:20px; padding:2px 8px; white-space:nowrap; }
        .ctx-dot   { width:4px; height:4px; border-radius:50%; background:var(--amber); flex-shrink:0; }
        .input-footer { display:flex; align-items:center; justify-content:space-between; margin-top:7px; }
        .hint { font-family:'Syne Mono',monospace; font-size:9.5px; color:var(--ink4); letter-spacing:0.05em; }

        .overlay { display:none; }

        @media (max-width: 768px) {
          .sidebar { position:fixed !important; top:0; left:0; height:100dvh; z-index:100; width:0 !important; }
          .sidebar.open { width:min(280px,90vw) !important; }
          .overlay { display:block; position:fixed; inset:0; background:rgba(15,14,11,0.65); z-index:90; opacity:0; pointer-events:none; transition:opacity 0.25s ease; }
          .overlay.show { opacity:1; pointer-events:all; }
          .output-inner { padding:16px 14px; }
          .input-area { padding:10px 14px 14px; }
          .topbar { padding:0 14px; }
          .mode-nav { padding:0 14px; }
          .done-card { padding:18px; }
          .doc-suggestions { grid-template-columns:1fr; max-width:100%; }
          .plus-popover { left:14px; width:calc(100vw - 28px); max-width:300px; }
          .mode-badge-input { display:none; }
          @media (max-width:380px) {
            .run-btn { padding:0 12px; font-size:12px; }
            .model-badge { display:none; }
          }
        }
      `}</style>

      <div className="shell">
        <div className={`overlay ${isMobile && sidebarOpen ? "show" : ""}`} onClick={() => setSidebarOpen(false)} />

        {/* ── SIDEBAR ── */}
        <aside className={`sidebar ${sidebarOpen ? "open" : "closed"}`}>
          <div className="sb-top">
            <div className="sb-wordmark">AA Nexus AI</div>
            <div className="sb-tabs">
              <button className={`sb-tab ${sidebarTab === "type"    ? "active" : ""}`} onClick={() => setSidebarTab("type")}>📄 Type</button>
              <button className={`sb-tab ${sidebarTab === "options" ? "active" : ""}`} onClick={() => setSidebarTab("options")}>⚙ Options</button>
              <button className={`sb-tab ${sidebarTab === "content" ? "active" : ""}`} onClick={() => setSidebarTab("content")}>✏ Content</button>
            </div>
          </div>
          <div className="sb-rule" />
          <div className="sb-body">

            {/* ── TAB: TYPE ── */}
            {sidebarTab === "type" && (
              <div className="type-list">
                {DOC_TYPES.map(d => (
                  <button key={d.id} className={`type-item ${docType === d.id ? "active" : ""}`}
                    onClick={() => { setDocType(d.id); if (isMobile) setSidebarOpen(false); }}>
                    <div className="type-icon-wrap">{d.icon}</div>
                    <div className="type-meta">
                      <span className="type-name">{d.label}</span>
                      <span className="type-desc">{d.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* ── TAB: OPTIONS ── */}
            {sidebarTab === "options" && (
              <>
                <span className="sb-label">Tone</span>
                <div className="tone-grid">
                  {TONES.map(t => (
                    <button key={t} className={`tone-btn ${tone === t ? "active" : ""}`} onClick={() => setTone(t)}>{t}</button>
                  ))}
                </div>

                <span className="sb-label">{isPptx ? "Slides" : "Pages"} — {pages}</span>
                <div className="pages-row">
                  <input type="range" min="2" max="12" value={pages} onChange={e => setPages(e.target.value)} />
                  <span className="pages-val">{pages}</span>
                </div>

                <span className="sb-label">Theme</span>
                <div className="theme-swatch-row">
                  <div className="theme-swatch" style={{background: selectedTheme.swatch}} />
                  <span className="theme-swatch-label">{selectedTheme.label}</span>
                </div>
                <select className="theme-select" value={theme} onChange={e => setTheme(e.target.value)}>
                  {ALL_THEMES.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>

                <span className="sb-label">Additional Details</span>
                <textarea className="sb-textarea" rows={5} value={details}
                  onChange={e => setDetails(e.target.value)}
                  placeholder="Key points, audience, sections, data to include…" />
              </>
            )}

            {/* ── TAB: CONTENT ── */}
            {sidebarTab === "content" && (
              <>
                <span className="sb-label">Content Source</span>
                <div className="mode-toggle">
                  <button className={`mode-toggle-btn ${contentMode === "ai" ? "active" : ""}`}
                    onClick={() => setContentMode("ai")}>
                    🤖 AI Write
                  </button>
                  <button className={`mode-toggle-btn ${contentMode === "user" ? "active" : ""}`}
                    onClick={() => setContentMode("user")}>
                    ✏ My Content
                  </button>
                </div>

                {contentMode === "ai" ? (
                  <p className="content-note">
                    AI will generate the full document body based on your topic, details, tone, and page count.
                  </p>
                ) : (
                  <>
                    <p className="content-note">
                      Paste your own content below. Use ALL CAPS lines or lines ending with ":" as section headings. Bullet markers (•, -, *) become lists.
                    </p>
                    <textarea
                      className="sb-textarea"
                      rows={12}
                      value={userContent}
                      onChange={e => setUserContent(e.target.value)}
                      placeholder={"INTRODUCTION\nYour intro text here…\n\nKEY FINDINGS:\n• Finding one\n• Finding two\n\nCONCLUSION\nWrap up text…"}
                    />
                  </>
                )}
              </>
            )}

          </div>

          <div className="sb-footer">
            {error && <div className="sb-error">{error}</div>}
            <button className="gen-btn" onClick={generate}
              disabled={!topic.trim() || loading || (contentMode === "user" && !userContent.trim())}>
              {loading
                ? <><div className="btn-spinner" style={{border:"2px solid rgba(26,24,20,0.2)",borderTopColor:"var(--ink)"}} /> Building…</>
                : <>📄 Generate {isPptx ? "Presentation" : "Document"}</>
              }
            </button>
          </div>
        </aside>

        {/* ── MAIN ── */}
        <main className="main">
          {/* Topbar */}
          <div className="topbar">
            <button className="toggle-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
            <span className="topbar-title">AA<span className="topbar-slash">/</span>Docs</span>
            <span className="model-badge">{currentType?.icon} {currentType?.label}</span>
            <div className="topbar-right">
              <div className="online-pill"><div className="online-dot" /> Claude</div>
              {loading && <span className="status-pill live">generating…</span>}
              {!loading && step === "done" && <span className="status-pill done">ready</span>}
            </div>
          </div>

          {/* Mode nav */}
          <nav className="mode-nav">
            {MODE_TABS.map(({ href, label, icon }) => (
              <Link key={href} href={href} className={`mode-tab ${pathname === href ? "active" : ""}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
                {label}
              </Link>
            ))}
          </nav>

          {/* Output */}
          <div className="output-scroll">
            <div className="output-inner">

              {step === "idle" && (
                <div className="out-empty">
                  <div className="out-empty-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{color:"var(--ink4)"}}>
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <polyline points="14 2 14 8 20 8"/>
                      <line x1="16" y1="13" x2="8" y2="13"/>
                      <line x1="16" y1="17" x2="8" y2="17"/>
                    </svg>
                  </div>
                  <p>Ready to generate</p>
                  <small>Type a topic below, pick a doc type with +, then hit Generate</small>
                  <div className="doc-suggestions">
                    {[
                      { icon:"📄", label:"Q3 Financial Review",      hint:"PDF · Professional · 6 pages" },
                      { icon:"📊", label:"2025 Product Roadmap",      hint:"PPTX · 8 slides"              },
                      { icon:"📝", label:"AI in Healthcare Summary",  hint:"Summary · Academic · 2 pages" },
                      { icon:"📋", label:"SaaS Platform Proposal",    hint:"Proposal · Professional"      },
                    ].map((s) => (
                      <button key={s.label} className="doc-sug-card" onClick={() => setTopic(s.label)}>
                        <span className="doc-sug-icon">{s.icon}</span>
                        <div>
                          <div className="doc-sug-label">{s.label}</div>
                          <div className="doc-sug-hint">{s.hint}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === "generating" && (
                <div className="out-generating">
                  <div className="doc-spinner" />
                  <div className="gen-label">
                    {contentMode === "user" ? "Formatting your content" : `AI is writing your ${isPptx ? "presentation" : "document"}`}…
                    <div className="gen-sub">This usually takes 20–45 seconds</div>
                  </div>
                </div>
              )}

              {step === "done" && dlUrl && (
                <div className="ai-row">
                  <div className="ai-avatar">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <circle cx="12" cy="12" r="3"/>
                      <path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/>
                    </svg>
                  </div>
                  <div className="ai-content">
                    <div className="done-card">
                      <div className="done-top">
                        <div className="done-check">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3fcf8e" strokeWidth="2.5" strokeLinecap="round">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        </div>
                        <div>
                          <div className="done-title">Your file is ready</div>
                          <div className="done-name">{dlName}</div>
                        </div>
                      </div>
                      <div className="done-meta">
                        <span className="done-chip"><span />{currentType?.label}</span>
                        <span className="done-chip"><span />{tone}</span>
                        <span className="done-chip"><span />{pages} {isPptx ? "slides" : "pages"}</span>
                        <span className="done-chip"><span />{contentMode === "user" ? "My content" : "AI written"}</span>
                        {selectedTheme.id && <span className="done-chip"><span />{selectedTheme.label}</span>}
                        {topic && <span className="done-chip"><span />{topic.slice(0,28)}{topic.length>28?"…":""}</span>}
                      </div>
                      <div className="done-actions">
                        <button className="dl-btn" onClick={download}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7 10 12 15 17 10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                          </svg>
                          Download {isPptx ? "PPTX" : "PDF"}
                        </button>
                        <button className="new-doc-btn" onClick={reset}>New doc</button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {error && step !== "idle" && (
                <div className="error-strip">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  {error}
                </div>
              )}

            </div>
          </div>

          {/* Input bar */}
          <div className="input-area">
            <div className="input-inner">
              <div className="input-shell">
                <button className={`plus-btn ${showPlus ? "active" : ""}`}
                  onClick={() => setShowPlus(!showPlus)} title="Choose doc type">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                </button>
                <input
                  type="text"
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") generate(); }}
                  placeholder="Document topic or title…"
                  aria-label="Document topic"
                />
                {/* Show content mode badge in bar */}
                <span className={`mode-badge-input ${contentMode === "user" ? "user-mode" : ""}`}>
                  {contentMode === "user" ? "✏ My Content" : "🤖 AI"}
                </span>
                <button className="run-btn" onClick={generate}
                  disabled={!topic.trim() || loading || (contentMode === "user" && !userContent.trim())}>
                  {loading
                    ? <><div className="btn-spinner" /> Building</>
                    : <><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Generate</>
                  }
                </button>
              </div>
              <div className="input-footer">
                <div className="ctx-chips">
                  <span className="ctx-chip"><span className="ctx-dot" />{currentType?.label}</span>
                  <span className="ctx-chip">{tone}</span>
                  <span className="ctx-chip">{pages} {isPptx ? "slides" : "pages"}</span>
                  {selectedTheme.id && <span className="ctx-chip">{selectedTheme.label}</span>}
                </div>
                <span className="hint">↵ generate</span>
              </div>
            </div>
            {showPlus && (
              <PlusPopover
                current={docType}
                onSelect={(id) => setDocType(id)}
                onClose={() => setShowPlus(false)}
              />
            )}
          </div>
        </main>
      </div>
    </>
  );
}