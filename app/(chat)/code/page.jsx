"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ReactMarkdown from "react-markdown";

const LANGUAGES = [
  "JavaScript", "TypeScript", "Python", "HTML5", "CSS", "React/JSX",
  "Rust", "Go", "Java", "C++", "C#", "Swift", "Kotlin", "PHP",
  "Ruby", "SQL", "Bash", "YAML", "JSON",
];

const TASKS = [
  { id: "generate", label: "Generate", icon: "✦", desc: "Write code from description" },
  { id: "explain",  label: "Explain",  icon: "◎", desc: "Break down existing code"   },
  { id: "fix",      label: "Fix",      icon: "⚙", desc: "Debug and fix issues"       },
  { id: "refactor", label: "Refactor", icon: "⟳", desc: "Improve code quality"       },
  { id: "complete", label: "Complete", icon: "→", desc: "Fill in missing parts"       },
];

const MODE_TABS = [
  { href: "/chat",     label: "Chat",
    icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/> },
  { href: "/code",     label: "Code",
    icon: <><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></> },
  { href: "/document", label: "Docs",
    icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
];

function parseBlocks(text) {
  const blocks = [];
  const re = /```(\w*)\n?([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) blocks.push({ type: "text", content: text.slice(last, m.index).trim() });
    blocks.push({ type: "code", lang: m[1] || "", content: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    const tail = text.slice(last).trim();
    if (tail) blocks.push({ type: "text", content: tail });
  }
  return blocks;
}

function highlight(code) {
  const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  let s = esc(code);
  s = s.replace(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g, '<span class="tok-str">$1$2$1</span>');
  s = s.replace(/(\/\/[^\n]*)/g, '<span class="tok-cmt">$1</span>');
  s = s.replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="tok-cmt">$1</span>');
  s = s.replace(/(#[^\n{][^\n]*)/g, '<span class="tok-cmt">$1</span>');
  "async await function return const let var if else for while do switch case break continue import export default class extends new try catch finally throw typeof instanceof void delete in of yield from def pass with as lambda None True False"
    .split(" ").forEach(k => {
      s = s.replace(new RegExp(`\\b(${k})\\b(?![^<]*>)`, "g"), '<span class="tok-kw">$1</span>');
    });
  s = s.replace(/\b(\d+\.?\d*)\b(?![^<]*>)/g, '<span class="tok-num">$1</span>');
  s = s.replace(/\b([a-zA-Z_$][a-zA-Z0-9_$]*)(?=\s*\()(?![^<]*>)/g, '<span class="tok-fn">$1</span>');
  return s;
}

function CodeBlock({ lang, content, isStreaming }) {
  const [copied, setCopied] = useState(false);
  const lines = content.split("\n");
  const highlighted = highlight(content).split("\n");

  function copy() {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function download() {
    const EXT = {
      javascript:"js", typescript:"ts", python:"py", html:"html", html5:"html",
      css:"css", "react/jsx":"jsx", jsx:"jsx", rust:"rs", go:"go", java:"java",
      cpp:"cpp", "c++":"cpp", "c#":"cs", swift:"swift", kotlin:"kt", php:"php",
      ruby:"rb", sql:"sql", bash:"sh", yaml:"yaml", json:"json",
    };
    const ext = EXT[lang.toLowerCase()] || "txt";
    const blob = new Blob([content], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `code.${ext}`;
    a.click();
  }

  return (
    <div className="cb-wrap">
      <div className="cb-header">
        <div className="cb-header-left">
          <div className="cb-dots">
            <span className="dot red"/><span className="dot yellow"/><span className="dot green"/>
          </div>
          <span className="cb-lang">{lang || "code"}</span>
        </div>
        <div className="cb-actions">
          <button className="cb-btn" onClick={copy}>
            {copied
              ? <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>Copied!</>
              : <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Copy</>
            }
          </button>
          <button className="cb-btn" onClick={download}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download
          </button>
        </div>
      </div>
      <div className="cb-body">
        <div className="cb-gutter">
          {lines.map((_, i) => <div key={i} className="cb-ln">{i + 1}</div>)}
          {isStreaming && <div className="cb-ln">·</div>}
        </div>
        <pre className="cb-pre">
          {highlighted.map((line, i) => (
            <div key={i} className="cb-line" dangerouslySetInnerHTML={{ __html: line || "&nbsp;" }} />
          ))}
          {isStreaming && <div className="cb-line"><span className="cursor"/></div>}
        </pre>
      </div>
    </div>
  );
}

// ── MOBILE POPUP (reusable sheet that slides up from bottom) ──────────────────
function MobileSheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <span className="sheet-title">{title}</span>
          <button className="sheet-close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

export default function CodePage() {
  const [task,        setTask]        = useState("generate");
  const [lang,        setLang]        = useState("JavaScript");
  const [input,       setInput]       = useState("");
  const [blocks,      setBlocks]      = useState([]);
  const [raw,         setRaw]         = useState("");
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab,  setSidebarTab]  = useState("task");
  const [isMobile,    setIsMobile]    = useState(false);

  // Mobile bottom sheets
  const [langSheetOpen, setLangSheetOpen] = useState(false);
  const [taskSheetOpen, setTaskSheetOpen] = useState(false);
  const [modeSheetOpen, setModeSheetOpen] = useState(false);

  const abortRef  = useRef(null);
  const outputRef = useRef(null);
  const taRef     = useRef(null);
  const pathname  = usePathname();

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

  useEffect(() => {
    if (outputRef.current && loading) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [blocks, loading]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
  }, [input]);

  async function generate() {
    if (!input.trim() || loading) return;
    setLoading(true); setError(""); setBlocks([]); setRaw("");
    if (isMobile) setSidebarOpen(false);
    abortRef.current = new AbortController();
    try {
      const res = await fetch("/api/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, language: lang, code: input }),
        signal: abortRef.current.signal,
      });
      if (!res.ok) { setError("Request failed"); setLoading(false); return; }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "", full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const chunk = line.slice(6).trim();
            if (chunk === "[DONE]") break;
            try {
              const parsed = JSON.parse(chunk);
              const text = parsed.text || "";
              if (text) { full += text; setRaw(full); setBlocks(parseBlocks(full)); }
            } catch {}
          }
        }
      }
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    }
    setLoading(false);
  }

  function stop() { abortRef.current?.abort(); setLoading(false); }

  const currentTask = TASKS.find(t => t.id === task);
  const currentMode = MODE_TABS.find(t => t.href === pathname) || MODE_TABS[1];

  const placeholder = {
    generate: `Describe what you want to build…\n\ne.g. "A library management system with OOP and custom errors"`,
    explain:  "Paste the code you want explained…",
    fix:      "Paste the buggy code here…",
    refactor: "Paste the code you want improved…",
    complete: "Paste the partial code here…",
  }[task];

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
          --code-bg:#1e1c18; --code-border:#2e2c26; --r:10px; --r-lg:16px;
        }
        @keyframes spin   { to{transform:rotate(360deg)} }
        @keyframes blink  { 50%{opacity:0} }
        @keyframes rowIn  { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes pulse  { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes up     { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glow   { 0%,100%{box-shadow:0 0 0 0 rgba(63,207,142,0.4)} 50%{box-shadow:0 0 0 4px rgba(63,207,142,0)} }
        @keyframes sheetUp { from{transform:translateY(100%)} to{transform:translateY(0)} }
        @keyframes fadeIn  { from{opacity:0} to{opacity:1} }

        .shell { display:flex; height:100dvh; background:var(--sand); font-family:'Syne',sans-serif; color:var(--ink); -webkit-font-smoothing:antialiased; }

        /* ── SIDEBAR ── */
        .sidebar { width:240px; flex-shrink:0; display:flex; flex-direction:column; background:var(--ink); color:var(--sand); overflow:hidden; transition:width 0.3s cubic-bezier(.4,0,.2,1); position:relative; z-index:10; }
        .sidebar.closed { width:0; } .sidebar.open { width:240px; }
        .sb-top { padding:22px 20px 0; flex-shrink:0; }
        .sb-wordmark { font-size:11px; font-weight:600; letter-spacing:0.2em; text-transform:uppercase; color:var(--amber2); white-space:nowrap; margin-bottom:16px; font-family:'Syne Mono',monospace; }
        .sb-rule { height:1px; background:rgba(255,255,255,0.07); margin:14px 20px; flex-shrink:0; }
        .sb-body { flex:1; overflow-y:auto; padding:0 20px; display:flex; flex-direction:column; gap:2px; }
        .sb-body::-webkit-scrollbar { width:3px; }
        .sb-body::-webkit-scrollbar-thumb { background:rgba(255,255,255,0.1); }
        .sb-label { font-family:'Syne Mono',monospace; font-size:9.5px; letter-spacing:0.14em; text-transform:uppercase; color:rgba(255,255,255,0.3); display:block; margin-bottom:8px; padding:0 2px; white-space:nowrap; }
        .sb-tabs { display:flex; gap:2px; margin-bottom:14px; }
        .sb-tab { flex:1; padding:8px 4px; border-radius:var(--r); border:1px solid transparent; background:transparent; font-size:11px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.4); cursor:pointer; transition:all 0.15s; text-align:center; white-space:nowrap; }
        .sb-tab:hover { background:rgba(255,255,255,0.05); }
        .sb-tab.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.25); color:var(--amber2); }
        .task-list { display:flex; flex-direction:column; gap:3px; }
        .task-item { display:flex; align-items:center; gap:10px; padding:9px 10px; border-radius:var(--r); border:1px solid transparent; background:transparent; cursor:pointer; transition:all 0.15s; width:100%; text-align:left; }
        .task-item:hover { background:rgba(255,255,255,0.05); }
        .task-item.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.2); }
        .task-icon { font-size:13px; width:28px; height:28px; border-radius:7px; background:rgba(255,255,255,0.05); display:flex; align-items:center; justify-content:center; flex-shrink:0; color:rgba(255,255,255,0.5); transition:all 0.15s; }
        .task-item.active .task-icon { background:var(--amber-bg); color:var(--amber2); }
        .task-meta { flex:1; min-width:0; }
        .task-name { font-size:12px; font-weight:600; color:rgba(255,255,255,0.8); display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-family:'Syne',sans-serif; }
        .task-desc { font-size:10px; color:rgba(255,255,255,0.3); display:block; margin-top:1px; font-family:'Syne Mono',monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .task-item.active .task-name { color:var(--amber2); }
        .lang-grid { display:grid; grid-template-columns:1fr 1fr; gap:3px; }
        .lang-btn { padding:7px 8px; border-radius:7px; border:1px solid transparent; background:rgba(255,255,255,0.03); cursor:pointer; font-size:11px; font-family:'Syne Mono',monospace; color:rgba(255,255,255,0.45); transition:all 0.12s; text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .lang-btn:hover { background:rgba(255,255,255,0.07); color:rgba(255,255,255,0.8); }
        .lang-btn.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.3); color:var(--amber2); font-weight:600; }

        /* ── MAIN ── */
        .main { flex:1; display:flex; flex-direction:column; overflow:hidden; min-width:0; }
        .topbar { height:54px; display:flex; align-items:center; padding:0 20px; gap:12px; border-bottom:1px solid var(--border); flex-shrink:0; background:rgba(245,242,236,0.9); backdrop-filter:blur(10px); }
        .toggle-btn { width:32px; height:32px; display:flex; align-items:center; justify-content:center; border-radius:7px; border:1px solid var(--border); background:none; cursor:pointer; color:var(--ink3); transition:all 0.15s; flex-shrink:0; }
        .toggle-btn:hover { background:var(--sand2); color:var(--ink); }
        .topbar-title { font-size:13px; font-weight:700; letter-spacing:0.05em; color:var(--ink); text-transform:uppercase; }
        .topbar-slash { color:var(--ink4); margin:0 4px; }
        .model-badge { font-family:'Syne Mono',monospace; font-size:11px; color:var(--amber); background:var(--amber-bg); border:1px solid rgba(200,135,58,0.2); border-radius:5px; padding:3px 8px; white-space:nowrap; }
        .topbar-right { margin-left:auto; display:flex; align-items:center; gap:8px; }
        .online-pill { display:flex; align-items:center; gap:5px; font-family:'Syne Mono',monospace; font-size:10.5px; color:var(--ink3); }
        .online-dot { width:6px; height:6px; border-radius:50%; background:#3fcf8e; animation:glow 2s ease infinite; }
        .status-pill { font-family:'Syne Mono',monospace; font-size:10.5px; border:1px solid var(--border); border-radius:5px; padding:3px 8px; color:var(--ink4); }
        .status-pill.live { color:var(--amber); border-color:rgba(200,135,58,0.35); background:var(--amber-bg); }
        .mode-nav { display:flex; align-items:center; gap:2px; padding:0 20px; height:40px; border-bottom:1px solid var(--border); background:rgba(245,242,236,0.95); flex-shrink:0; overflow-x:auto; scrollbar-width:none; }
        .mode-nav::-webkit-scrollbar { display:none; }
        .mode-tab { display:flex; align-items:center; gap:6px; padding:5px 12px; border-radius:7px; border:none; background:none; font-family:'Syne Mono',monospace; font-size:11px; font-weight:600; color:var(--ink4); cursor:pointer; transition:all 0.15s; white-space:nowrap; text-decoration:none; }
        .mode-tab:hover { background:var(--sand2); color:var(--ink2); }
        .mode-tab.active { background:var(--ink); color:#fff; }
        .mode-tab.active svg { opacity:1; }
        .mode-tab svg { opacity:0.5; }
        .output-scroll { flex:1; overflow-y:auto; scrollbar-width:thin; scrollbar-color:var(--sand3) transparent; }
        .output-scroll::-webkit-scrollbar { width:4px; }
        .output-scroll::-webkit-scrollbar-thumb { background:var(--sand3); border-radius:4px; }
        .output-inner { max-width:820px; margin:0 auto; padding:24px 24px 16px; display:flex; flex-direction:column; gap:16px; }
        .out-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; min-height:280px; color:var(--ink4); text-align:center; animation:up 0.4s cubic-bezier(.4,0,.2,1) both; }
        .out-empty-icon { width:56px; height:56px; border-radius:14px; border:1px solid var(--border); background:var(--sand2); display:flex; align-items:center; justify-content:center; }
        .out-empty p { font-size:14px; font-weight:600; color:var(--ink3); font-family:'Syne',sans-serif; }
        .out-empty small { font-size:11px; color:var(--ink4); font-family:'Syne Mono',monospace; }
        .ai-row { display:flex; gap:14px; animation:rowIn 0.3s cubic-bezier(.4,0,.2,1) both; }
        .ai-avatar { width:28px; height:28px; flex-shrink:0; border-radius:7px; border:1px solid var(--border); background:#fff; display:flex; align-items:center; justify-content:center; color:var(--amber); margin-top:3px; box-shadow:0 1px 4px rgba(0,0,0,0.06); }
        .ai-content { flex:1; min-width:0; display:flex; flex-direction:column; gap:12px; }
        .ai-text { font-family:'Lora',serif; font-size:15px; line-height:1.85; color:var(--ink2); word-break:break-word; }
        .ai-text p { margin:0 0 10px; } .ai-text p:last-child { margin-bottom:0; }
        .ai-text strong { font-weight:700; color:var(--ink); }
        .ai-text em { font-style:italic; }
        .ai-text ul,.ai-text ol { padding-left:20px; margin:8px 0 12px; display:flex; flex-direction:column; gap:4px; }
        .ai-text ul { list-style:disc; } .ai-text ol { list-style:decimal; }
        .ai-text li { font-family:'Lora',serif; font-size:15px; line-height:1.75; color:var(--ink2); }
        .ai-text code { font-family:'Syne Mono',monospace; font-size:12.5px; background:var(--sand2); border:1px solid var(--border); border-radius:4px; padding:1px 6px; color:var(--amber); }
        .ai-text h1,.ai-text h2,.ai-text h3 { font-family:'Syne',sans-serif; font-weight:700; color:var(--ink); margin:16px 0 8px; }
        .ai-text h1{font-size:20px} .ai-text h2{font-size:17px} .ai-text h3{font-size:15px}
        .ai-text blockquote { border-left:3px solid var(--amber); padding:4px 0 4px 14px; margin:10px 0; color:var(--ink3); font-style:italic; }
        .cursor { display:inline-block; width:2px; height:15px; background:var(--amber); margin-left:2px; vertical-align:-2px; border-radius:1px; animation:blink 0.85s step-end infinite; }
        .typing-wrap { display:flex; gap:5px; padding:6px 0; align-items:center; }
        .typing-wrap span { width:7px; height:7px; border-radius:50%; background:var(--amber); opacity:0.5; animation:bounce 1.1s ease-in-out infinite; }
        .typing-wrap span:nth-child(2){animation-delay:.13s} .typing-wrap span:nth-child(3){animation-delay:.26s}
        @keyframes bounce{0%,80%,100%{transform:translateY(0);opacity:0.4}40%{transform:translateY(-5px);opacity:1}}
        .cb-wrap { border-radius:var(--r); overflow:hidden; border:1px solid var(--code-border); background:var(--code-bg); font-size:13px; width:100%; }
        .cb-header { display:flex; align-items:center; justify-content:space-between; padding:9px 14px; background:rgba(255,255,255,0.04); border-bottom:1px solid var(--code-border); gap:8px; }
        .cb-header-left { display:flex; align-items:center; gap:10px; }
        .cb-dots { display:flex; gap:6px; align-items:center; }
        .dot { width:10px; height:10px; border-radius:50%; } .dot.red{background:#ff5f57} .dot.yellow{background:#febc2e} .dot.green{background:#28c840}
        .cb-lang { font-family:'Syne Mono',monospace; font-size:10.5px; color:rgba(255,255,255,0.4); }
        .cb-actions { display:flex; gap:4px; }
        .cb-btn { display:flex; align-items:center; gap:5px; background:none; border:1px solid rgba(255,255,255,0.12); border-radius:5px; padding:3px 9px; font-family:'Syne Mono',monospace; font-size:10.5px; color:rgba(255,255,255,0.4); cursor:pointer; transition:all 0.15s; flex-shrink:0; }
        .cb-btn:hover { background:rgba(255,255,255,0.07); color:rgba(255,255,255,0.7); }
        .cb-body { display:flex; overflow-x:auto; padding:14px 0; }
        .cb-gutter { flex-shrink:0; padding:0 12px 0 14px; user-select:none; border-right:1px solid rgba(255,255,255,0.05); }
        .cb-ln { font-family:'Syne Mono',monospace; font-size:12px; line-height:1.65; color:rgba(255,255,255,0.18); text-align:right; min-width:20px; }
        .cb-pre { flex:1; padding:0 16px; margin:0; overflow-x:auto; white-space:pre; font-family:'Syne Mono',monospace; }
        .cb-line { font-family:'Syne Mono',monospace; font-size:12.5px; line-height:1.65; color:#cdd6f4; }
        .tok-kw{color:#cba6f7;font-weight:500} .tok-str{color:#a6e3a1} .tok-cmt{color:#585b70;font-style:italic}
        .tok-num{color:#fab387} .tok-bool{color:#f38ba8} .tok-fn{color:#89dceb}
        .error-strip { max-width:820px; margin:0 auto; padding:0 24px; }
        .error-inner { display:flex; align-items:center; gap:8px; padding:9px 14px; border-radius:8px; background:rgba(239,68,68,0.07); border:1px solid rgba(239,68,68,0.2); font-family:'Syne Mono',monospace; font-size:11px; color:#dc2626; }

        /* ── INPUT AREA ── */
        .input-area { padding:12px 24px 18px; border-top:1px solid var(--border); flex-shrink:0; background:rgba(245,242,236,0.92); backdrop-filter:blur(10px); }
        .input-inner { max-width:820px; margin:0 auto; }
        .input-shell { display:flex; flex-direction:column; background:#fff; border:1.5px solid var(--border); border-radius:14px; overflow:visible; transition:border-color 0.2s, box-shadow 0.2s; box-shadow:0 2px 8px rgba(0,0,0,0.04); }
        .input-shell:focus-within { border-color:var(--amber); box-shadow:0 0 0 3px rgba(200,135,58,0.1),0 2px 8px rgba(0,0,0,0.04); }
        .input-shell textarea { width:100%; border:none; outline:none; background:none; font-size:14.5px; font-family:'Syne',sans-serif; color:var(--ink); resize:none; line-height:1.6; min-height:52px; max-height:180px; overflow-y:auto; padding:12px 14px 6px; border-radius:14px 14px 0 0; }
        .input-shell textarea::placeholder { color:var(--ink4); }
        .input-footer { display:flex; align-items:center; justify-content:space-between; padding:6px 10px 10px; gap:8px; }
        .ctx-chips { display:flex; align-items:center; gap:5px; flex-wrap:wrap; flex:1; min-width:0; }
        .ctx-chip { display:flex; align-items:center; gap:4px; font-size:10.5px; font-family:'Syne Mono',monospace; color:var(--ink4); background:var(--sand2); border:1px solid var(--border); border-radius:20px; padding:2px 8px; white-space:nowrap; }
        .ctx-dot { width:4px; height:4px; border-radius:50%; background:var(--amber); }
        .btns-row { display:flex; align-items:center; gap:6px; flex-shrink:0; }
        .stop-btn { display:flex; align-items:center; gap:6px; padding:0 14px; height:36px; border-radius:var(--r); border:1px solid rgba(239,68,68,0.3); background:transparent; color:#dc2626; font-family:'Syne',sans-serif; font-size:12px; font-weight:600; cursor:pointer; transition:all 0.15s; white-space:nowrap; }
        .stop-btn:hover { background:rgba(239,68,68,0.07); }
        .run-btn { display:flex; align-items:center; gap:6px; padding:0 18px; height:36px; border-radius:var(--r); border:none; background:var(--ink); color:#fff; font-family:'Syne',sans-serif; font-size:13px; font-weight:700; cursor:pointer; transition:all 0.15s; white-space:nowrap; }
        .run-btn:hover:not(:disabled) { background:var(--amber); }
        .run-btn:disabled { opacity:0.28; cursor:not-allowed; }
        .run-btn:active:not(:disabled) { transform:scale(0.97); }
        .spinner { width:12px; height:12px; border:2px solid rgba(255,255,255,0.3); border-top-color:#fff; border-radius:50%; animation:spin 0.65s linear infinite; flex-shrink:0; }

        /* ── MOBILE TOOLBAR ── */
        .mobile-toolbar { display:none; border-bottom:1px solid var(--border2); padding:8px 10px; }
        .mob-toolbar-inner { display:flex; align-items:center; gap:6px; }
        .mob-pill-btn { display:flex; align-items:center; gap:5px; height:32px; padding:0 10px; border-radius:20px; border:1px solid var(--border); background:var(--sand2); font-size:11px; font-family:'Syne Mono',monospace; color:var(--ink2); cursor:pointer; transition:all 0.15s; white-space:nowrap; -webkit-tap-highlight-color:transparent; }
        .mob-pill-btn:active { background:var(--sand3); transform:scale(0.97); }
        .mob-pill-btn.accent { background:var(--amber-bg); border-color:rgba(200,135,58,0.3); color:var(--amber); }
        .mob-pill-icon { font-size:13px; }
        .mob-spacer { flex:1; }
        .mob-mode-btn { display:flex; align-items:center; gap:5px; height:32px; padding:0 10px; border-radius:20px; border:1px solid var(--border); background:var(--sand2); font-size:11px; font-family:'Syne Mono',monospace; color:var(--ink2); font-weight:600; cursor:pointer; transition:all 0.15s; white-space:nowrap; -webkit-tap-highlight-color:transparent; }
        .mob-mode-btn:active { background:var(--sand3); }

        /* ── BOTTOM SHEET ── */
        .sheet-backdrop { position:fixed; inset:0; background:rgba(15,14,11,0.55); z-index:200; animation:fadeIn 0.2s ease; -webkit-tap-highlight-color:transparent; }
        .sheet { position:fixed; bottom:0; left:0; right:0; background:#fff; border-radius:20px 20px 0 0; z-index:201; max-height:80dvh; display:flex; flex-direction:column; animation:sheetUp 0.28s cubic-bezier(.32,0,.67,0) both; padding-bottom:env(safe-area-inset-bottom); }
        .sheet-handle { width:36px; height:4px; border-radius:2px; background:var(--sand3); margin:12px auto 0; flex-shrink:0; }
        .sheet-header { display:flex; align-items:center; justify-content:space-between; padding:14px 20px 10px; flex-shrink:0; }
        .sheet-title { font-size:13px; font-weight:700; color:var(--ink); font-family:'Syne',sans-serif; letter-spacing:0.02em; }
        .sheet-close { width:28px; height:28px; border-radius:50%; border:1px solid var(--border); background:var(--sand2); display:flex; align-items:center; justify-content:center; cursor:pointer; color:var(--ink3); -webkit-tap-highlight-color:transparent; }
        .sheet-body { overflow-y:auto; padding:4px 16px 24px; flex:1; -webkit-overflow-scrolling:touch; }
        .sheet-body::-webkit-scrollbar { display:none; }

        /* Sheet content grids */
        .sheet-lang-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; }
        .sheet-lang-item { padding:10px 8px; border-radius:8px; border:1px solid var(--border); background:var(--sand2); font-size:12px; font-family:'Syne Mono',monospace; color:var(--ink2); cursor:pointer; text-align:center; transition:all 0.12s; -webkit-tap-highlight-color:transparent; }
        .sheet-lang-item:active { transform:scale(0.96); }
        .sheet-lang-item.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.35); color:var(--amber); font-weight:600; }
        .sheet-task-list { display:flex; flex-direction:column; gap:6px; }
        .sheet-task-item { display:flex; align-items:center; gap:12px; padding:12px 14px; border-radius:10px; border:1px solid var(--border); background:var(--sand2); cursor:pointer; transition:all 0.12s; -webkit-tap-highlight-color:transparent; }
        .sheet-task-item:active { transform:scale(0.98); }
        .sheet-task-item.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.3); }
        .sheet-task-icon { font-size:18px; width:36px; height:36px; border-radius:9px; background:#fff; border:1px solid var(--border); display:flex; align-items:center; justify-content:center; flex-shrink:0; }
        .sheet-task-item.active .sheet-task-icon { background:var(--amber-bg); border-color:rgba(200,135,58,0.2); }
        .sheet-task-name { font-size:13px; font-weight:700; color:var(--ink); font-family:'Syne',sans-serif; }
        .sheet-task-desc { font-size:11px; color:var(--ink4); font-family:'Syne Mono',monospace; margin-top:2px; }
        .sheet-task-item.active .sheet-task-name { color:var(--amber); }
        .sheet-mode-list { display:flex; flex-direction:column; gap:6px; }
        .sheet-mode-item { display:flex; align-items:center; gap:10px; padding:14px; border-radius:10px; border:1px solid var(--border); background:var(--sand2); text-decoration:none; color:var(--ink); font-family:'Syne',sans-serif; font-size:13px; font-weight:600; transition:all 0.12s; -webkit-tap-highlight-color:transparent; }
        .sheet-mode-item:active { transform:scale(0.98); }
        .sheet-mode-item.active { background:var(--ink); color:#fff; }
        .sheet-mode-item.active svg { opacity:1; }
        .sheet-mode-item svg { opacity:0.45; }

        /* ── OVERLAY (desktop sidebar) ── */
        .overlay { display:none; }

        @media (max-width: 768px) {
          .sidebar { position:fixed !important; top:0; left:0; height:100dvh; z-index:100; width:0 !important; }
          .sidebar.open { width:min(260px,85vw) !important; }
          .overlay { display:block; position:fixed; inset:0; background:rgba(15,14,11,0.65); z-index:90; opacity:0; pointer-events:none; transition:opacity 0.25s ease; }
          .overlay.show { opacity:1; pointer-events:all; }
          .output-inner { padding:16px 14px; }
          .input-area { padding:10px 14px 14px; }
          .topbar { padding:0 14px; }
          .mode-nav { display:none; }
          .mobile-toolbar { display:block; }
        }
      `}</style>

      <div className="shell">
        <div className={`overlay ${isMobile && sidebarOpen ? "show" : ""}`} onClick={() => setSidebarOpen(false)} />

        {/* SIDEBAR */}
        <aside className={`sidebar ${sidebarOpen ? "open" : "closed"}`}>
          <div className="sb-top">
            <div className="sb-wordmark">AA Nexus AI</div>
            <div className="sb-tabs">
              <button className={`sb-tab ${sidebarTab === "task" ? "active" : ""}`} onClick={() => setSidebarTab("task")}>⚡ Task</button>
              <button className={`sb-tab ${sidebarTab === "lang" ? "active" : ""}`} onClick={() => setSidebarTab("lang")}>&lt;/&gt; Lang</button>
            </div>
          </div>
          <div className="sb-rule" />
          <div className="sb-body">
            {sidebarTab === "task" ? (
              <div className="task-list">
                {TASKS.map(t => (
                  <button key={t.id} className={`task-item ${task === t.id ? "active" : ""}`}
                    onClick={() => { setTask(t.id); if (isMobile) setSidebarOpen(false); }}>
                    <div className="task-icon">{t.icon}</div>
                    <div className="task-meta">
                      <span className="task-name">{t.label}</span>
                      <span className="task-desc">{t.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <span className="sb-label">Select Language</span>
                <div className="lang-grid">
                  {LANGUAGES.map(l => (
                    <button key={l} className={`lang-btn ${lang === l ? "active" : ""}`}
                      onClick={() => { setLang(l); if (isMobile) setSidebarOpen(false); }}>
                      {l}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </aside>

        {/* BOTTOM SHEETS (mobile) */}
        <MobileSheet open={langSheetOpen} onClose={() => setLangSheetOpen(false)} title="Language">
          <div className="sheet-lang-grid">
            {LANGUAGES.map(l => (
              <button key={l} className={`sheet-lang-item ${lang === l ? "active" : ""}`}
                onClick={() => { setLang(l); setLangSheetOpen(false); }}>
                {l}
              </button>
            ))}
          </div>
        </MobileSheet>

        <MobileSheet open={taskSheetOpen} onClose={() => setTaskSheetOpen(false)} title="Task">
          <div className="sheet-task-list">
            {TASKS.map(t => (
              <button key={t.id} className={`sheet-task-item ${task === t.id ? "active" : ""}`}
                onClick={() => { setTask(t.id); setTaskSheetOpen(false); }}>
                <div className="sheet-task-icon">{t.icon}</div>
                <div>
                  <div className="sheet-task-name">{t.label}</div>
                  <div className="sheet-task-desc">{t.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </MobileSheet>

        <MobileSheet open={modeSheetOpen} onClose={() => setModeSheetOpen(false)} title="Mode">
          <div className="sheet-mode-list">
            {MODE_TABS.map(({ href, label, icon }) => (
              <Link key={href} href={href}
                className={`sheet-mode-item ${pathname === href ? "active" : ""}`}
                onClick={() => setModeSheetOpen(false)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
                {label}
              </Link>
            ))}
          </div>
        </MobileSheet>

        {/* MAIN */}
        <main className="main">
          {/* Topbar */}
          <div className="topbar">
            <button className="toggle-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
            <span className="topbar-title">AA<span className="topbar-slash">/</span>Code</span>
            <span className="model-badge">{lang}</span>
            <div className="topbar-right">
              <div className="online-pill"><div className="online-dot" /> Groq</div>
              {loading && <span className="status-pill live">streaming…</span>}
              {!loading && blocks.length > 0 && <span className="status-pill">done</span>}
            </div>
          </div>

          {/* Desktop mode nav */}
          <nav className="mode-nav">
            {MODE_TABS.map(({ href, label, icon }) => (
              <Link key={href} href={href} className={`mode-tab ${pathname === href ? "active" : ""}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
                {label}
              </Link>
            ))}
          </nav>

          {/* Output */}
          <div className="output-scroll" ref={outputRef}>
            <div className="output-inner">
              {blocks.length === 0 && !loading ? (
                <div className="out-empty">
                  <div className="out-empty-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{color:"var(--ink4)"}}>
                      <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
                    </svg>
                  </div>
                  <p>Nothing here yet</p>
                  <small>Choose a task, pick a language, describe what you need</small>
                </div>
              ) : (
                <>
                  {error && (
                    <div className="error-strip">
                      <div className="error-inner">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        {error}
                      </div>
                    </div>
                  )}
                  <div className="ai-row">
                    <div className="ai-avatar">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/>
                      </svg>
                    </div>
                    <div className="ai-content">
                      {loading && blocks.length === 0 ? (
                        <div className="typing-wrap"><span/><span/><span/></div>
                      ) : (
                        blocks.map((b, i) => {
                          const isLast = i === blocks.length - 1;
                          if (b.type === "code") {
                            return <CodeBlock key={i} lang={b.lang || lang} content={b.content} isStreaming={loading && isLast} />;
                          }
                          return (
                            <div key={i} className="ai-text">
                              <ReactMarkdown>{b.content}</ReactMarkdown>
                              {loading && isLast && !raw.includes("```") && <span className="cursor"/>}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Input */}
          <div className="input-area">
            <div className="input-inner">
              {error && blocks.length === 0 && (
                <div style={{marginBottom:8}}>
                  <div className="error-inner">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    {error}
                  </div>
                </div>
              )}
              <div className="input-shell">

                {/* ── MOBILE TOOLBAR ── */}
                <div className="mobile-toolbar">
                  <div className="mob-toolbar-inner">
                    {/* Language picker */}
                    <button
                      className="mob-pill-btn accent"
                      onClick={() => setLangSheetOpen(true)}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
                      </svg>
                      {lang}
                    </button>

                    {/* Task picker */}
                    <button
                      className="mob-pill-btn"
                      onClick={() => setTaskSheetOpen(true)}
                    >
                      <span className="mob-pill-icon">{currentTask?.icon}</span>
                      {currentTask?.label}
                    </button>

                    <div className="mob-spacer" />

                    {/* Mode switcher */}
                    <button
                      className="mob-mode-btn"
                      onClick={() => setModeSheetOpen(true)}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {currentMode.icon}
                      </svg>
                      {currentMode.label}
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                  </div>
                </div>

                <textarea ref={taRef} rows={2} value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) generate(); }}
                  placeholder={placeholder}
                  aria-label="Code prompt"
                />
                <div className="input-footer">
                  <div className="ctx-chips">
                    <span className="ctx-chip"><span className="ctx-dot"/>{currentTask?.label}</span>
                    <span className="ctx-chip">{lang}</span>
                    {input.trim() && <span className="ctx-chip">{input.trim().split(/\s+/).length}w</span>}
                  </div>
                  <div className="btns-row">
                    {loading && (
                      <button className="stop-btn" onClick={stop}>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>
                        Stop
                      </button>
                    )}
                    <button className="run-btn" onClick={generate} disabled={!input.trim() || loading}>
                      {loading
                        ? <><div className="spinner"/>Running</>
                        : <><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>Run</>
                      }
                    </button>
                  </div>
                </div>
              </div>
              <div style={{marginTop:6}}>
                <span style={{fontFamily:"'Syne Mono',monospace",fontSize:"9.5px",color:"var(--ink4)",letterSpacing:"0.05em"}}>
                  ⌘↵ run · ↵ newline
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}