"use client";
import ReactMarkdown from "react-markdown";
import { useState, useRef, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";

const MAX_TOKENS = 4000;
const TOKEN_SHORT = 50;
const TOKEN_LONG  = 200;

function countTokensForMessage(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words <= 7 ? TOKEN_SHORT : TOKEN_LONG;
}

const MODELS = [
  { id: "llama-3.1-8b-instant",    name: "Llama 3.1", size: "8B",  speed: "Fast"     },
  { id: "llama-3.3-70b-versatile", name: "Llama 3.3", size: "70B", speed: "Smart"    },
  { id: "gemma2-9b-it",            name: "Gemma 2",   size: "9B",  speed: "Balanced" },
];

// Quick-insert options shown in the + popover for Chat
const CHAT_INSERTS = [
  { icon: "💻", label: "Code snippet",    text: "Here's my code:\n\n```\n\n```\n\nCan you help me " },
  { icon: "🐛", label: "Debug this",      text: "I have a bug. Here's the error:\n\n" },
  { icon: "📝", label: "Summarise",       text: "Please summarise the following:\n\n" },
  { icon: "🌐", label: "Translate",       text: "Translate the following to English:\n\n" },
  { icon: "✅", label: "Review my work",  text: "Please review and give feedback on:\n\n" },
  { icon: "❓", label: "Explain concept", text: "Explain this concept simply:\n\n" },
];

async function detectFileType(codeContent) {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 100,
        messages: [{ role: "user", content: `Detect the programming language/file type of this code. Respond with ONLY a JSON object like: {"ext": "js", "mime": "text/javascript", "label": "JavaScript"}. No markdown, no explanation.\n\nCode:\n${codeContent.slice(0, 800)}` }]
      })
    });
    const data = await res.json();
    return JSON.parse(data.content?.[0]?.text?.trim().replace(/```json|```/g, "") || "{}");
  } catch { return { ext: "txt", mime: "text/plain", label: "Text" }; }
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function exportChatAsTxt(messages) {
  const text = messages.map((m) =>
    `[${m.role === "user" ? "YOU" : "AI"}]\n${m.content}`
  ).join("\n\n" + "─".repeat(50) + "\n\n");
  downloadBlob(text, `aanexusai-chat-${Date.now()}.txt`, "text/plain");
}

function highlight(code) {
  const esc = (s) => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  let s = esc(code);
  s = s.replace(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g, '<span class="tok-str">$1$2$1</span>');
  s = s.replace(/(\/\/[^\n]*)/g,      '<span class="tok-cmt">$1</span>');
  s = s.replace(/(\/\*[\s\S]*?\*\/)/g,'<span class="tok-cmt">$1</span>');
  s = s.replace(/(#[^\n]*)/g,         '<span class="tok-cmt">$1</span>');
  "async await function return const let var if else for while do switch case break continue import export default class extends new try catch finally throw typeof instanceof void delete in of yield from"
    .split(" ").forEach(k => {
      s = s.replace(new RegExp(`\\b(${k})\\b(?![^<]*>)`, "g"), '<span class="tok-kw">$1</span>');
    });
  s = s.replace(/\b(\d+\.?\d*)\b(?![^<]*>)/g, '<span class="tok-num">$1</span>');
  s = s.replace(/\b(true|false|null|undefined|None|True|False)\b(?![^<]*>)/g, '<span class="tok-bool">$1</span>');
  s = s.replace(/\b([a-zA-Z_$][a-zA-Z0-9_$]*)(?=\()(?![^<]*>)/g, '<span class="tok-fn">$1</span>');
  return s;
}

function parseContent(text) {
  const blocks = []; const codeRe = /```(\w*)\n?([\s\S]*?)```/g;
  let last = 0, m;
  while ((m = codeRe.exec(text)) !== null) {
    if (m.index > last) blocks.push({ type: "text", content: text.slice(last, m.index) });
    blocks.push({ type: "code", lang: m[1] || "", content: m[2].trimEnd() });
    last = m.index + m[0].length;
  }
  if (last < text.length) blocks.push({ type: "text", content: text.slice(last) });
  return blocks;
}

function CodeBlock({ lang, content }) {
  const [copied, setCopied]           = useState(false);
  const [downloading, setDownloading] = useState(false);
  const lines  = content.split("\n");
  const hLines = highlight(content).split("\n");

  function copy() {
    navigator.clipboard.writeText(content).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }

  async function downloadCode() {
    setDownloading(true);
    const EXT_MAP = { javascript:"js", typescript:"ts", python:"py", java:"java", cpp:"cpp", c:"c", css:"css", html:"html", json:"json", yaml:"yaml", sh:"sh", bash:"sh", ruby:"rb", go:"go", rust:"rs", php:"php", swift:"swift", kotlin:"kt", sql:"sql", markdown:"md", tsx:"tsx", jsx:"jsx" };
    let ext = lang ? (EXT_MAP[lang.toLowerCase()] || lang) : null;
    let mime = "text/plain";
    if (!ext) { const d = await detectFileType(content); ext = d.ext; mime = d.mime; }
    else { mime = ext === "html" ? "text/html" : ext === "json" ? "application/json" : ext === "css" ? "text/css" : "text/plain"; }
    downloadBlob(content, `code.${ext}`, mime);
    setDownloading(false);
  }

  return (
    <div className="code-block">
      <div className="code-header">
        <div className="code-dots"><span className="dot red"/><span className="dot yellow"/><span className="dot green"/></div>
        <span className="code-lang">{lang || "code"}</span>
        <button className="copy-btn" onClick={downloadCode} disabled={downloading}>
          {downloading
            ? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10" strokeDasharray="31" strokeDashoffset="10" style={{animation:"spin 0.8s linear infinite"}}/></svg>
            : <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          }
          {downloading ? "Detecting…" : "Download"}
        </button>
        <button className="copy-btn" onClick={copy}>
          {copied
            ? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
            : <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          }
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <div className="code-body">
        <div className="line-nums">{lines.map((_,i) => <div key={i} className="ln">{i+1}</div>)}</div>
        <pre className="code-pre">{hLines.map((line,i) => <div key={i} className="code-line" dangerouslySetInnerHTML={{__html: line || " "}}/>)}</pre>
      </div>
    </div>
  );
}

function Message({ m, loading, isLast, userAvatar, initials }) {
  const blocks     = parseContent(m.content || "");
  const isUser     = m.role === "user";
  const showTyping = loading && isLast && m.role === "assistant" && !m.content;
  const showCursor = loading && isLast && m.role === "assistant" && m.content;

  if (isUser) {
    return (
      <div className="row row-user">
        <div className="user-msg">{m.content}</div>
        <div className="user-avatar">
          {userAvatar
            ? <img src={userAvatar} alt="avatar" onError={(e) => e.target.style.display="none"} />
            : <span>{initials || "U"}</span>
          }
        </div>
      </div>
    );
  }

  return (
    <div className="row row-ai">
      <div className="ai-avatar-sm">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/>
        </svg>
      </div>
      <div className="ai-content">
        {showTyping ? (
          <div className="typing-wrap"><span/><span/><span/></div>
        ) : (
          blocks.map((b, i) =>
            b.type === "code" ? <CodeBlock key={i} lang={b.lang} content={b.content} /> : (
              <div key={i} className="ai-text">
                <ReactMarkdown>{b.content}</ReactMarkdown>
                {showCursor && i === blocks.length - 1 && <span className="cursor"/>}
              </div>
            )
          )
        )}
      </div>
    </div>
  );
}

function TokenBar({ used, max }) {
  const pct = Math.min((used / max) * 100, 100);
  const cls = pct >= 100 ? "full" : pct >= 80 ? "warn" : "";
  return (
    <div className="token-bar-wrap">
      <div className="token-bar-track">
        <div className={`token-bar-fill ${cls}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`token-bar-label ${cls}`}>{used} / {max}</span>
    </div>
  );
}

function LimitModal({ models, currentModel, onRetry, onNewChat }) {
  const [selected, setSelected] = useState(currentModel);
  return (
    <div style={{ position:"fixed",inset:0,background:"rgba(15,14,11,0.6)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,backdropFilter:"blur(4px)",padding:"0 16px" }}>
      <div style={{ background:"var(--sand)",borderRadius:16,padding:"28px 24px 24px",width:"100%",maxWidth:360,border:"1px solid var(--border)",boxShadow:"0 12px 48px rgba(0,0,0,0.2)",animation:"modalIn 0.22s cubic-bezier(.4,0,.2,1) both" }}>
        <div style={{ width:42,height:42,borderRadius:11,marginBottom:16,background:"var(--amber-bg)",border:"1px solid rgba(200,135,58,0.28)",display:"flex",alignItems:"center",justifyContent:"center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c8873a" strokeWidth="2" strokeLinecap="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        </div>
        <div style={{ fontSize:15,fontWeight:700,color:"var(--ink)",marginBottom:6 }}>Token limit reached</div>
        <div style={{ fontSize:12.5,color:"var(--ink3)",lineHeight:1.7,marginBottom:16 }}>
          You've used all <strong style={{ color:"var(--ink2)" }}>4,000 tokens</strong>. Switch model or start fresh.
        </div>
        <div style={{ display:"flex",flexDirection:"column",gap:4,marginBottom:20 }}>
          {models.map(m => {
            const active = selected === m.id;
            return (
              <button key={m.id} onClick={() => setSelected(m.id)} style={{ display:"flex",alignItems:"center",gap:10,padding:"9px 12px",borderRadius:9,cursor:"pointer",textAlign:"left",fontFamily:"inherit",background:active?"var(--amber-bg)":"transparent",border:active?"1px solid rgba(200,135,58,0.3)":"1px solid transparent" }}>
                <div style={{ width:7,height:7,borderRadius:"50%",flexShrink:0,background:active?"var(--amber2)":"transparent",border:active?"1.5px solid var(--amber2)":"1.5px solid var(--ink4)" }}/>
                <div>
                  <div style={{ fontSize:12,fontWeight:600,fontFamily:"'Syne Mono',monospace",color:active?"var(--amber)":"var(--ink2)" }}>{m.name} · {m.size}</div>
                  <div style={{ fontSize:10,color:active?"rgba(200,135,58,0.6)":"var(--ink4)",fontFamily:"'Syne Mono',monospace",marginTop:1 }}>{m.speed}</div>
                </div>
              </button>
            );
          })}
        </div>
        <div style={{ height:1,background:"var(--border2)",marginBottom:16 }}/>
        <div style={{ display:"flex",gap:8 }}>
          <button onClick={() => onRetry(selected)} style={{ flex:1,padding:"10px 0",borderRadius:9,border:"none",background:"var(--ink)",color:"var(--sand)",fontFamily:"'Syne',sans-serif",fontSize:12.5,fontWeight:600,cursor:"pointer" }}>Retry with model</button>
          <button onClick={onNewChat} style={{ flex:1,padding:"10px 0",borderRadius:9,border:"1px solid var(--border)",background:"transparent",color:"var(--ink3)",fontFamily:"'Syne',sans-serif",fontSize:12.5,fontWeight:600,cursor:"pointer" }}>New chat</button>
        </div>
      </div>
    </div>
  );
}

// Plus popover for Chat quick-inserts
function PlusPopover({ onSelect, onClose }) {
  return (
    <>
      <div style={{ position:"fixed",inset:0,zIndex:49 }} onClick={onClose}/>
      <div className="plus-popover">
        <div className="plus-popover-title">Quick insert</div>
        {CHAT_INSERTS.map((item) => (
          <button key={item.label} className="plus-popover-item" onClick={() => { onSelect(item.text); onClose(); }}>
            <span className="plus-popover-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export default function ChatPage() {
  const [messages,       setMessages]       = useState([]);
  const [input,          setInput]          = useState("");
  const [model,          setModel]          = useState(MODELS[0].id);
  const [systemPrompt,   setSystemPrompt]   = useState("You are a helpful assistant.");
  const [loading,        setLoading]        = useState(false);
  const [sidebarOpen,    setSidebarOpen]    = useState(false);
  const [isMobile,       setIsMobile]       = useState(false);
  const [mounted,        setMounted]        = useState(false);
  const [showLimit,      setShowLimit]      = useState(false);
  const [tokensUsed,     setTokensUsed]     = useState(0);
  const [user,           setUser]           = useState(null);
  const [profile,        setProfile]        = useState(null);
  const [conversations,  setConversations]  = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showPlus,       setShowPlus]       = useState(false);

  const bottomRef = useRef(null);
  const taRef     = useRef(null);
  const supabase  = createClient();
  const router    = useRouter();
  const pathname  = usePathname();

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = (e) => { setIsMobile(e.matches); setSidebarOpen(!e.matches); };
    update(mq); mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setMounted(true);
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.replace("/login"); return; }
      setUser(user);
      loadProfile(user.id);
      loadConversations(user.id);
    });
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function loadProfile(userId) {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
    if (data) setProfile(data);
  }

  async function loadConversations(userId) {
    const { data } = await supabase
      .from("conversations").select("id, title, model, updated_at")
      .eq("user_id", userId).order("updated_at", { ascending: false }).limit(20);
    if (data) setConversations(data);
  }

  async function loadConversationMessages(convId) {
    setLoadingHistory(true);
    setConversationId(convId);
    setTokensUsed(0);
    const { data } = await supabase
      .from("messages").select("role, content, tokens_used")
      .eq("conversation_id", convId).order("created_at", { ascending: true });
    if (data) {
      setMessages(data.map(m => ({ role: m.role, content: m.content })));
      const total = data.filter(m => m.role === "user").reduce((s, m) => s + (m.tokens_used || 0), 0);
      setTokensUsed(total);
    }
    setLoadingHistory(false);
    if (isMobile) setSidebarOpen(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  function resize(el) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 130) + "px";
  }

  function handleRetryWithModel(newModel) { setModel(newModel); setShowLimit(false); }

  function handleNewChat() {
    setMessages([]); setInput(""); setTokensUsed(0);
    setConversationId(null); setShowLimit(false);
    if (taRef.current) taRef.current.style.height = "auto";
    if (isMobile) setSidebarOpen(false);
  }

  function handlePlusInsert(text) {
    setInput(prev => prev + text);
    taRef.current?.focus();
    setTimeout(() => resize(taRef.current), 10);
  }

  const inputTokenCost = input.trim() ? countTokensForMessage(input) : 0;
  const wouldExceed    = tokensUsed + inputTokenCost > MAX_TOKENS;
  const nearLimit      = tokensUsed >= MAX_TOKENS * 0.8 && tokensUsed < MAX_TOKENS;

  async function send() {
    if (!input.trim() || loading) return;
    const cost = countTokensForMessage(input);
    if (tokensUsed + cost > MAX_TOKENS) { setShowLimit(true); return; }

    const userMsg = { role: "user", content: input };
    const hist    = [...messages, userMsg];
    setMessages(hist);
    setInput("");
    if (taRef.current) taRef.current.style.height = "auto";
    setLoading(true);
    setTokensUsed(prev => prev + cost);
    setMessages([...hist, { role: "assistant", content: "" }]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: hist, model, systemPrompt, conversationId }),
      });

      const newConvId = res.headers.get("X-Conv-Id");
      if (newConvId && !conversationId) {
        setConversationId(newConvId);
        if (user) loadConversations(user.id);
      }

      const reader = res.body.getReader();
      const dec    = new TextDecoder();
      let full     = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const line of dec.decode(value).split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const d = line.slice(6).trim();
          if (d === "[DONE]") break;
          try { full += JSON.parse(d).text; setMessages([...hist, { role: "assistant", content: full }]); } catch {}
        }
      }
    } catch (e) {
      setMessages([...hist, { role: "assistant", content: "Error: " + e.message }]);
    }
    setLoading(false);
  }

  if (!mounted) return null;

  const activeModel = MODELS.find(m => m.id === model) || MODELS[0];
  const initials    = profile?.display_name
    ? profile.display_name.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase()
    : user?.email?.[0]?.toUpperCase() || "U";

  const MODE_TABS = [
    { href:"/chat",     label:"Chat",  icon:<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/> },
    { href:"/code",     label:"Code",  icon:<><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></> },
    { href:"/document", label:"Docs",  icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
  ];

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
        @keyframes modalIn { from{opacity:0;transform:scale(0.95) translateY(8px)} to{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes up      { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
        @keyframes rowIn   { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes bounce  { 0%,80%,100%{transform:translateY(0);opacity:0.4} 40%{transform:translateY(-5px);opacity:1} }
        @keyframes blink   { 50%{opacity:0} }
        @keyframes glow    { 0%,100%{box-shadow:0 0 0 0 rgba(63,207,142,0.4)} 50%{box-shadow:0 0 0 4px rgba(63,207,142,0)} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        @keyframes barPulse{ 0%,100%{opacity:1} 50%{opacity:0.6} }
        @keyframes popIn   { from{opacity:0;transform:translateY(8px) scale(0.97)} to{opacity:1;transform:translateY(0) scale(1)} }

        .shell { display:flex; height:100dvh; background:var(--sand); font-family:'Syne',sans-serif; color:var(--ink); -webkit-font-smoothing:antialiased; }

        /* SIDEBAR */
        .sidebar { width:260px; flex-shrink:0; display:flex; flex-direction:column; background:var(--ink); color:var(--sand); overflow:hidden; transition:width 0.3s cubic-bezier(.4,0,.2,1); position:relative; z-index:10; }
        .sidebar.closed { width:0; } .sidebar.open { width:260px; }
        .sb-top { padding:22px 20px 0; flex-shrink:0; }
        .sb-wordmark { font-size:11px; font-weight:600; letter-spacing:0.2em; text-transform:uppercase; color:var(--amber2); white-space:nowrap; margin-bottom:16px; font-family:'Syne Mono',monospace; }
        .sb-rule { height:1px; background:rgba(255,255,255,0.07); margin:14px 20px; flex-shrink:0; }
        .sb-body { flex:1; overflow-y:auto; padding:0 20px; display:flex; flex-direction:column; gap:16px; }
        .sb-body::-webkit-scrollbar { width:3px; }
        .sb-body::-webkit-scrollbar-thumb { background:rgba(255,255,255,0.1); }
        .sb-label { font-family:'Syne Mono',monospace; font-size:9.5px; letter-spacing:0.14em; text-transform:uppercase; color:rgba(255,255,255,0.3); display:block; margin-bottom:8px; white-space:nowrap; }

        .profile-card { display:flex; align-items:center; gap:10px; padding:10px 12px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); border-radius:var(--r); }
        .profile-avatar { width:32px; height:32px; border-radius:8px; background:var(--amber-bg); border:1px solid rgba(200,135,58,0.3); display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:700; color:var(--amber2); flex-shrink:0; overflow:hidden; }
        .profile-avatar img { width:100%; height:100%; object-fit:cover; }
        .profile-info { flex:1; min-width:0; }
        .profile-name  { font-size:12px; font-weight:600; color:rgba(255,255,255,0.85); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .profile-email { font-size:10px; color:rgba(255,255,255,0.35); font-family:'Syne Mono',monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .signout-btn { background:none; border:none; color:rgba(255,255,255,0.3); cursor:pointer; padding:4px; transition:color 0.15s; flex-shrink:0; border-radius:5px; }
        .signout-btn:hover { color:rgba(239,68,68,0.7); }

        .conv-list { display:flex; flex-direction:column; gap:3px; }
        .conv-item { padding:8px 10px; border-radius:var(--r); cursor:pointer; transition:all 0.15s; border:1px solid transparent; display:flex; align-items:center; gap:8px; }
        .conv-item:hover { background:rgba(255,255,255,0.05); }
        .conv-item.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.2); }
        .conv-title { font-size:11.5px; color:rgba(255,255,255,0.7); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; }
        .conv-item.active .conv-title { color:var(--amber2); }
        .conv-date  { font-size:9.5px; color:rgba(255,255,255,0.25); font-family:'Syne Mono',monospace; flex-shrink:0; }

        .model-list { display:flex; flex-direction:column; gap:4px; }
        .model-btn  { display:flex; align-items:center; gap:9px; padding:9px 11px; border-radius:var(--r); border:1px solid transparent; background:transparent; cursor:pointer; transition:all 0.15s; width:100%; text-align:left; }
        .model-btn:hover  { background:rgba(255,255,255,0.05); }
        .model-btn.active { background:var(--amber-bg); border-color:rgba(200,135,58,0.25); }
        .model-pip { width:6px; height:6px; border-radius:50%; border:1.5px solid rgba(255,255,255,0.2); flex-shrink:0; transition:all 0.15s; }
        .model-btn.active .model-pip { background:var(--amber2); border-color:var(--amber2); }
        .model-name  { font-size:12px; font-weight:600; color:rgba(255,255,255,0.85); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-family:'Syne Mono',monospace; }
        .model-speed { font-size:10px; color:rgba(255,255,255,0.35); font-family:'Syne Mono',monospace; margin-top:1px; }
        .model-btn.active .model-name  { color:var(--amber2); }
        .model-btn.active .model-speed { color:rgba(200,135,58,0.6); }

        .sys-textarea { width:100%; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); border-radius:var(--r); padding:10px 12px; font-size:12px; font-family:'Syne',sans-serif; color:rgba(255,255,255,0.7); outline:none; resize:none; line-height:1.65; transition:border-color 0.15s; }
        .sys-textarea:focus { border-color:rgba(200,135,58,0.4); }

        .token-bar-wrap  { display:flex; align-items:center; gap:8px; padding:4px 0; }
        .token-bar-track { flex:1; height:3px; background:rgba(255,255,255,0.08); border-radius:99px; overflow:hidden; }
        .token-bar-fill  { height:100%; border-radius:99px; background:rgba(255,255,255,0.25); transition:width 0.4s cubic-bezier(.4,0,.2,1), background 0.3s; }
        .token-bar-fill.warn { background:var(--amber); animation:barPulse 1.5s ease infinite; }
        .token-bar-fill.full { background:#ef4444; }
        .token-bar-label { font-family:'Syne Mono',monospace; font-size:9px; color:rgba(255,255,255,0.3); white-space:nowrap; }
        .token-bar-label.warn { color:var(--amber); } .token-bar-label.full { color:#ef4444; }

        .sb-footer { padding:16px 20px; flex-shrink:0; display:flex; flex-direction:column; gap:8px; }
        .new-btn { width:100%; padding:10px; border-radius:var(--r); border:1px solid rgba(255,255,255,0.1); background:transparent; font-family:'Syne',sans-serif; font-size:12.5px; font-weight:600; color:rgba(255,255,255,0.55); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px; transition:all 0.15s; }
        .new-btn:hover { background:rgba(200,135,58,0.12); border-color:rgba(200,135,58,0.3); color:var(--amber2); }
        .export-btn { width:100%; padding:9px; border-radius:var(--r); border:1px solid rgba(255,255,255,0.07); background:transparent; font-family:'Syne Mono',monospace; font-size:10.5px; color:rgba(255,255,255,0.35); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; transition:all 0.15s; }
        .export-btn:hover { background:rgba(255,255,255,0.04); color:rgba(255,255,255,0.6); }
        .export-btn:disabled { opacity:0.3; cursor:not-allowed; }

        /* MAIN */
        .main   { flex:1; display:flex; flex-direction:column; overflow:hidden; min-width:0; }
        .topbar { height:54px; display:flex; align-items:center; padding:0 20px; gap:12px; border-bottom:1px solid var(--border); flex-shrink:0; background:rgba(245,242,236,0.9); backdrop-filter:blur(10px); }
        .toggle-btn { width:32px; height:32px; display:flex; align-items:center; justify-content:center; border-radius:7px; border:1px solid var(--border); background:none; cursor:pointer; color:var(--ink3); transition:all 0.15s; flex-shrink:0; }
        .toggle-btn:hover { background:var(--sand2); color:var(--ink); }
        .topbar-title { font-size:13px; font-weight:700; letter-spacing:0.05em; color:var(--ink); text-transform:uppercase; }
        .topbar-slash { color:var(--ink4); margin:0 4px; }
        .model-badge  { font-family:'Syne Mono',monospace; font-size:11px; color:var(--amber); background:var(--amber-bg); border:1px solid rgba(200,135,58,0.2); border-radius:5px; padding:3px 8px; white-space:nowrap; }
        .topbar-right { margin-left:auto; display:flex; align-items:center; gap:8px; }
        .online-pill  { display:flex; align-items:center; gap:5px; font-family:'Syne Mono',monospace; font-size:10.5px; color:var(--ink3); }
        .online-dot   { width:6px; height:6px; border-radius:50%; background:#3fcf8e; animation:glow 2s ease infinite; }
        .token-pill   { font-family:'Syne Mono',monospace; font-size:10.5px; border:1px solid var(--border); border-radius:5px; padding:3px 8px; transition:all 0.2s; color:var(--ink4); }
        .token-pill.warn { color:var(--amber); border-color:rgba(200,135,58,0.35); background:var(--amber-bg); }
        .token-pill.full { color:#ef4444; border-color:rgba(239,68,68,0.3); background:rgba(239,68,68,0.07); }

        .mode-nav { display:flex; align-items:center; gap:2px; padding:0 20px; height:40px; border-bottom:1px solid var(--border); background:rgba(245,242,236,0.95); flex-shrink:0; overflow-x:auto; scrollbar-width:none; }
        .mode-nav::-webkit-scrollbar { display:none; }
        .mode-tab { display:flex; align-items:center; gap:6px; padding:5px 12px; border-radius:7px; border:none; background:none; font-family:'Syne Mono',monospace; font-size:11px; font-weight:600; color:var(--ink4); cursor:pointer; transition:all 0.15s; white-space:nowrap; text-decoration:none; }
        .mode-tab:hover  { background:var(--sand2); color:var(--ink2); }
        .mode-tab.active { background:var(--ink); color:#fff; }
        .mode-tab.active svg { opacity:1; }
        .mode-tab svg { opacity:0.5; }

        /* MESSAGES */
        .messages { flex:1; overflow-y:auto; scrollbar-width:thin; scrollbar-color:var(--sand3) transparent; }
        .messages::-webkit-scrollbar { width:4px; }
        .messages::-webkit-scrollbar-thumb { background:var(--sand3); border-radius:4px; }
        .msgs-inner { max-width:820px; margin:0 auto; padding:32px 24px 16px; display:flex; flex-direction:column; gap:0; }
        .empty { max-width:820px; margin:0 auto; padding:40px 24px 0; display:flex; flex-direction:column; gap:0; animation:up 0.5s cubic-bezier(.4,0,.2,1) both; }
        .empty-kicker { font-family:'Syne Mono',monospace; font-size:10.5px; letter-spacing:0.18em; text-transform:uppercase; color:var(--amber); margin-bottom:10px; }
        .empty-h   { font-family:'Lora',serif; font-size:clamp(28px,5vw,52px); font-weight:400; line-height:1.12; letter-spacing:-1px; color:var(--ink); margin-bottom:6px; }
        .empty-h em { font-style:italic; color:var(--ink3); }
        .empty-sub { font-size:13.5px; color:var(--ink3); margin-bottom:32px; line-height:1.6; }
        .suggestions { display:grid; grid-template-columns:1fr 1fr; gap:10px; max-width:560px; }
        .sug-card { padding:14px 16px; border-radius:var(--r); border:1px solid var(--border); background:#fff; cursor:pointer; transition:all 0.18s; text-align:left; display:flex; flex-direction:column; gap:4px; box-shadow:0 1px 3px rgba(0,0,0,0.04); }
        .sug-card:hover { border-color:var(--amber); box-shadow:0 4px 16px rgba(200,135,58,0.1); transform:translateY(-2px); }
        .sug-label { font-size:12.5px; font-weight:600; color:var(--ink); line-height:1.35; }
        .sug-hint  { font-size:11px; color:var(--ink4); font-family:'Syne Mono',monospace; }
        .limit-banner { max-width:820px; margin:0 auto; padding:0 24px; }
        .limit-inner  { display:flex; align-items:center; gap:8px; padding:8px 14px; border-radius:8px; background:var(--amber-bg); border:1px solid rgba(200,135,58,0.25); font-family:'Syne Mono',monospace; font-size:11px; color:var(--amber); animation:up 0.3s cubic-bezier(.4,0,.2,1) both; }

        /* ROWS */
        .row { display:flex; gap:14px; padding:12px 0; animation:rowIn 0.3s cubic-bezier(.4,0,.2,1) both; }
        .row-user { justify-content:flex-end; align-items:flex-start; }
        .user-msg { max-width:68%; background:var(--ink); color:var(--sand); padding:12px 16px; border-radius:16px 16px 4px 16px; font-size:14px; line-height:1.75; white-space:pre-wrap; word-break:break-word; font-family:'Syne',sans-serif; }
        .user-avatar { width:30px; height:30px; border-radius:8px; overflow:hidden; flex-shrink:0; border:1.5px solid var(--border); background:var(--sand2); display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; color:var(--ink3); margin-top:2px; }
        .user-avatar img { width:100%; height:100%; object-fit:cover; }
        .row-ai { align-items:flex-start; }
        .ai-avatar-sm { width:28px; height:28px; flex-shrink:0; border-radius:7px; border:1px solid var(--border); background:#fff; display:flex; align-items:center; justify-content:center; color:var(--amber); margin-top:3px; box-shadow:0 1px 4px rgba(0,0,0,0.06); }
        .ai-content { flex:1; min-width:0; display:flex; flex-direction:column; gap:10px; }
        .ai-text { font-family:'Lora',serif; font-size:15px; line-height:1.85; color:var(--ink2); white-space:pre-wrap; word-break:break-word; }
        .typing-wrap { display:flex; gap:5px; padding:8px 0; align-items:center; }
        .typing-wrap span { width:6px; height:6px; border-radius:50%; background:var(--amber); animation:bounce 1.1s ease-in-out infinite; opacity:0.5; }
        .typing-wrap span:nth-child(2){animation-delay:0.13s} .typing-wrap span:nth-child(3){animation-delay:0.26s}
        .cursor { display:inline-block; width:2px; height:15px; background:var(--amber); margin-left:2px; vertical-align:-2px; border-radius:1px; animation:blink 0.85s step-end infinite; }

        /* CODE */
        .code-block { border-radius:var(--r); overflow:hidden; border:1px solid var(--code-border); background:var(--code-bg); font-size:13px; width:100%; }
        .ai-text h1,.ai-text h2,.ai-text h3 { font-family:'Syne',sans-serif; font-weight:700; color:var(--ink); margin:16px 0 8px; }
        .ai-text h1{font-size:20px} .ai-text h2{font-size:17px} .ai-text h3{font-size:15px}
        .ai-text p{margin:0 0 10px} .ai-text p:last-child{margin-bottom:0}
        .ai-text strong{font-weight:700;color:var(--ink)} .ai-text em{font-style:italic}
        .ai-text ul,.ai-text ol{padding-left:20px;margin:8px 0 12px;display:flex;flex-direction:column;gap:4px}
        .ai-text ul{list-style:disc} .ai-text ol{list-style:decimal}
        .ai-text li{font-family:'Lora',serif;font-size:15px;line-height:1.75;color:var(--ink2)}
        .ai-text a{color:var(--amber);text-decoration:underline;text-underline-offset:3px}
        .ai-text blockquote{border-left:3px solid var(--amber);padding:4px 0 4px 14px;margin:10px 0;color:var(--ink3);font-style:italic}
        .ai-text table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13.5px}
        .ai-text th{background:var(--sand2);font-family:'Syne',sans-serif;font-weight:600;padding:8px 12px;text-align:left;border:1px solid var(--border);font-size:12px;text-transform:uppercase;letter-spacing:0.05em}
        .ai-text td{padding:8px 12px;border:1px solid var(--border);color:var(--ink2);line-height:1.6}
        .ai-text code{font-family:'Syne Mono',monospace;font-size:12.5px;background:var(--sand2);border:1px solid var(--border);border-radius:4px;padding:1px 6px;color:var(--amber)}
        .ai-text hr{border:none;border-top:1px solid var(--border);margin:16px 0}
        .code-header { display:flex; align-items:center; gap:10px; padding:9px 14px; background:rgba(255,255,255,0.04); border-bottom:1px solid var(--code-border); }
        .code-dots { display:flex; gap:6px; align-items:center; }
        .dot{width:10px;height:10px;border-radius:50%} .dot.red{background:#ff5f57} .dot.yellow{background:#febc2e} .dot.green{background:#28c840}
        .code-lang { font-family:'Syne Mono',monospace; font-size:10.5px; color:rgba(255,255,255,0.3); flex:1; }
        .copy-btn { display:flex; align-items:center; gap:5px; background:none; border:1px solid rgba(255,255,255,0.12); border-radius:5px; padding:3px 9px; font-family:'Syne Mono',monospace; font-size:10.5px; color:rgba(255,255,255,0.4); cursor:pointer; transition:all 0.15s; flex-shrink:0; }
        .copy-btn:hover { background:rgba(255,255,255,0.07); color:rgba(255,255,255,0.7); }
        .copy-btn:disabled { opacity:0.4; cursor:not-allowed; }
        .code-body { display:flex; overflow-x:auto; padding:14px 0; }
        .line-nums { flex-shrink:0; padding:0 12px 0 14px; user-select:none; border-right:1px solid rgba(255,255,255,0.05); }
        .ln { font-family:'Syne Mono',monospace; font-size:12px; line-height:1.65; color:rgba(255,255,255,0.18); text-align:right; min-width:20px; }
        .code-pre { flex:1; padding:0 16px; margin:0; overflow-x:auto; white-space:pre; font-family:'Syne Mono',monospace; }
        .code-line { font-family:'Syne Mono',monospace; font-size:12.5px; line-height:1.65; color:#cdd6f4; }
        .tok-kw{color:#cba6f7;font-weight:500} .tok-str{color:#a6e3a1} .tok-cmt{color:#585b70;font-style:italic}
        .tok-num{color:#fab387} .tok-bool{color:#f38ba8} .tok-fn{color:#89dceb}

        /* LOADING HISTORY */
        .history-loading { display:flex; align-items:center; justify-content:center; gap:8px; padding:48px 0; color:var(--ink4); font-size:13px; font-family:'Syne Mono',monospace; }
        .history-spinner { width:16px; height:16px; border:2px solid var(--sand3); border-top-color:var(--amber); border-radius:50%; animation:spin 0.7s linear infinite; }

        /* INPUT */
        .input-area  { padding:12px 24px 18px; border-top:1px solid var(--border); flex-shrink:0; background:rgba(245,242,236,0.92); backdrop-filter:blur(10px); position:relative; }
        .input-inner { max-width:820px; margin:0 auto; }
        .input-shell { display:flex; align-items:flex-end; gap:8px; background:#fff; border:1.5px solid var(--border); border-radius:14px; padding:10px 10px 10px 12px; transition:border-color 0.2s,box-shadow 0.2s; box-shadow:0 2px 8px rgba(0,0,0,0.04); }
        .input-shell:focus-within { border-color:var(--amber); box-shadow:0 0 0 3px rgba(200,135,58,0.1),0 2px 8px rgba(0,0,0,0.04); }
        .input-shell.over-limit { border-color:#ef4444 !important; box-shadow:0 0 0 3px rgba(239,68,68,0.1) !important; }
        .input-shell textarea { flex:1; border:none; outline:none; background:none; font-size:14.5px; font-family:'Syne',sans-serif; color:var(--ink); resize:none; line-height:1.6; min-height:24px; max-height:130px; overflow-y:auto; padding:2px 0; }
        .input-shell textarea::placeholder { color:var(--ink4); }

        /* Plus button */
        .plus-btn { width:32px; height:32px; border-radius:8px; border:1px solid var(--border); background:var(--sand2); display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; transition:all 0.15s; color:var(--ink3); position:relative; }
        .plus-btn:hover { background:var(--sand3); color:var(--ink); border-color:var(--ink4); }
        .plus-btn.active { background:var(--amber-bg); border-color:var(--amber); color:var(--amber); }

        /* Plus popover */
        .plus-popover { position:absolute; bottom:calc(100% + 8px); left:24px; width:220px; background:#fff; border:1px solid var(--border); border-radius:12px; box-shadow:0 8px 32px rgba(0,0,0,0.12); padding:8px; z-index:50; animation:popIn 0.18s cubic-bezier(.4,0,.2,1) both; }
        .plus-popover-title { font-family:'Syne Mono',monospace; font-size:9.5px; letter-spacing:0.14em; text-transform:uppercase; color:var(--ink4); padding:4px 8px 8px; }
        .plus-popover-item { display:flex; align-items:center; gap:9px; width:100%; padding:8px 10px; border-radius:8px; border:none; background:none; cursor:pointer; font-family:'Syne',sans-serif; font-size:12.5px; font-weight:500; color:var(--ink2); transition:all 0.12s; text-align:left; }
        .plus-popover-item:hover { background:var(--sand2); color:var(--ink); }
        .plus-popover-icon { font-size:14px; width:24px; text-align:center; flex-shrink:0; }

        .send-btn { width:36px; height:36px; border-radius:9px; border:none; background:var(--ink); display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; transition:all 0.15s; }
        .send-btn:hover { background:var(--amber); transform:scale(1.05); }
        .send-btn:active { transform:scale(0.97); }
        .send-btn:disabled { opacity:0.25; cursor:not-allowed; transform:none; }
        .input-footer { display:flex; align-items:center; justify-content:space-between; margin-top:7px; }
        .hint { font-family:'Syne Mono',monospace; font-size:9.5px; color:var(--ink4); letter-spacing:0.05em; }
        .cost-preview { font-family:'Syne Mono',monospace; font-size:9.5px; color:var(--ink4); transition:color 0.2s; }
        .cost-preview.warn { color:var(--amber); } .cost-preview.over { color:#ef4444; }

        /* OVERLAY */
        .overlay { display:none; }

        @media (max-width: 768px) {
          .sidebar { position:fixed !important; top:0; left:0; height:100dvh; z-index:100; width:0 !important; }
          .sidebar.open { width:min(280px,85vw) !important; }
          .overlay { display:block; position:fixed; inset:0; background:rgba(15,14,11,0.65); z-index:90; opacity:0; pointer-events:none; transition:opacity 0.25s ease; }
          .overlay.show { opacity:1; pointer-events:all; }
          .suggestions { grid-template-columns:1fr; max-width:100%; }
          .user-msg { max-width:88%; }
          .msgs-inner,.empty { padding:20px 14px 0; }
          .topbar { padding:0 14px; }
          .input-area { padding:10px 14px 14px; }
          .empty-h { font-size:28px; }
          .limit-banner { padding:0 14px; }
          .mode-nav { padding:0 14px; }
          .plus-popover { left:14px; width:calc(100vw - 28px); max-width:320px; }
          /* Hide token pill on very small screens */
          @media (max-width:380px) { .token-pill { display:none; } }
        }
      `}</style>

      <div className="shell">
        <div className={`overlay ${isMobile && sidebarOpen ? "show" : ""}`} onClick={() => setSidebarOpen(false)} />
        {showLimit && <LimitModal models={MODELS} currentModel={model} onRetry={handleRetryWithModel} onNewChat={handleNewChat} />}

        {/* SIDEBAR */}
        <aside className={`sidebar ${sidebarOpen ? "open" : "closed"}`}>
          <div className="sb-top">
            <div className="sb-wordmark">AA Nexus AI</div>
            {user && (
              <div className="profile-card">
                <div className="profile-avatar">
                  {profile?.avatar_url
                    ? <img src={profile.avatar_url} alt="avatar" onError={(e) => e.target.style.display="none"} />
                    : initials
                  }
                </div>
                <div className="profile-info">
                  <div className="profile-name">{profile?.display_name || "User"}</div>
                  <div className="profile-email">{user.email}</div>
                </div>
                <button className="signout-btn" onClick={signOut} title="Sign out">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                  </svg>
                </button>
              </div>
            )}
          </div>
          <div className="sb-rule" />
          <div className="sb-body">
            {conversations.length > 0 && (
              <div>
                <span className="sb-label">History</span>
                <div className="conv-list">
                  {conversations.map((c) => (
                    <div key={c.id} className={`conv-item ${conversationId === c.id ? "active" : ""}`}
                      onClick={() => loadConversationMessages(c.id)}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{flexShrink:0,opacity:0.4}}>
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                      </svg>
                      <span className="conv-title">{c.title}</span>
                      <span className="conv-date">{new Date(c.updated_at).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <span className="sb-label">Model</span>
              <div className="model-list">
                {MODELS.map((m) => (
                  <button key={m.id} className={`model-btn ${model === m.id ? "active" : ""}`}
                    onClick={() => { setModel(m.id); if (isMobile) setSidebarOpen(false); }}>
                    <div className="model-pip" />
                    <div>
                      <div className="model-name">{m.name} · {m.size}</div>
                      <div className="model-speed">{m.speed}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="sb-label">Session Tokens</span>
              <TokenBar used={tokensUsed} max={MAX_TOKENS} />
            </div>
            <div>
              <span className="sb-label">System Prompt</span>
              <textarea className="sys-textarea" rows={4} value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} />
            </div>
          </div>
          <div className="sb-footer">
            <button className="new-btn" onClick={handleNewChat}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              New conversation
            </button>
            <button className="export-btn" disabled={messages.length === 0} onClick={() => exportChatAsTxt(messages)}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Export chat (.txt)
            </button>
          </div>
        </aside>

        {/* MAIN */}
        <main className="main">
          <div className="topbar">
            <button className="toggle-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
            <span className="topbar-title">AA<span className="topbar-slash">/</span>Nexus</span>
            <span className="model-badge">{activeModel.name} {activeModel.size}</span>
            <div className="topbar-right">
              <div className="online-pill"><div className="online-dot" /> Groq</div>
              {tokensUsed > 0 && (
                <span className={`token-pill ${tokensUsed >= MAX_TOKENS ? "full" : nearLimit ? "warn" : ""}`}>
                  {tokensUsed}/{MAX_TOKENS}
                </span>
              )}
            </div>
          </div>

          <nav className="mode-nav">
            {MODE_TABS.map(({ href, label, icon }) => (
              <Link key={href} href={href} className={`mode-tab ${pathname === href ? "active" : ""}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
                {label}
              </Link>
            ))}
          </nav>

          <div className="messages">
            {loadingHistory ? (
              <div className="history-loading"><div className="history-spinner" /> Loading conversation…</div>
            ) : messages.length === 0 ? (
              <div className="empty">
                <div className="empty-kicker">AA Nexus AI · Memory Workspace</div>
                <div className="empty-h">
                  {profile?.display_name
                    ? <>Hey {profile.display_name.split(" ")[0]},<br /><em>what are we building?</em></>
                    : <>What are we<br /><em>building today?</em></>
                  }
                </div>
                <div className="empty-sub">Your conversations are saved. I remember context across sessions.</div>
                <div className="suggestions">
                  {[
                    { label:"Explain async/await",   hint:"JavaScript · Concurrency" },
                    { label:"Write a REST API",       hint:"Node.js · Express"        },
                    { label:"Debug my React hook",   hint:"React · Hooks"            },
                    { label:"Database schema design",hint:"SQL · Architecture"       },
                  ].map((s) => (
                    <button key={s.label} className="sug-card" onClick={() => { setInput(s.label); taRef.current?.focus(); }}>
                      <span className="sug-label">{s.label}</span>
                      <span className="sug-hint">{s.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {nearLimit && (
                  <div className="limit-banner">
                    <div className="limit-inner">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      {MAX_TOKENS - tokensUsed} tokens remaining
                    </div>
                  </div>
                )}
                <div className="msgs-inner">
                  {messages.map((m, i) => (
                    <Message key={i} m={m} loading={loading} isLast={i === messages.length - 1}
                      userAvatar={profile?.avatar_url} initials={initials} />
                  ))}
                  <div ref={bottomRef} />
                </div>
              </>
            )}
          </div>

          {/* INPUT */}
          <div className="input-area">
            <div className="input-inner">
              <div className={`input-shell ${wouldExceed ? "over-limit" : ""}`}>
                {/* Plus button */}
                <button className={`plus-btn ${showPlus ? "active" : ""}`} onClick={() => setShowPlus(!showPlus)} title="Quick insert">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                </button>

                <textarea ref={taRef} rows={1} value={input}
                  onChange={(e) => { setInput(e.target.value); resize(e.target); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder={tokensUsed >= MAX_TOKENS ? "Token limit reached — start a new chat" : "Ask anything…"}
                />
                <button className="send-btn" onClick={send} disabled={!input.trim() || loading || tokensUsed >= MAX_TOKENS}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                  </svg>
                </button>
              </div>
              <div className="input-footer">
                <span className="hint">↵ send · ⇧↵ newline</span>
                {input.trim() && (
                  <span className={`cost-preview ${wouldExceed ? "over" : inputTokenCost === TOKEN_LONG ? "warn" : ""}`}>
                    {wouldExceed ? "⚠ exceeds limit" : `−${inputTokenCost} tokens`}
                  </span>
                )}
              </div>
            </div>
            {showPlus && <PlusPopover onSelect={handlePlusInsert} onClose={() => setShowPlus(false)} />}
          </div>
        </main>
      </div>
    </>
  );
}