"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";

const MODES = [
  { id: "chat",     path: "/chat",     icon: "💬", label: "Chat"     },
  { id: "code",     path: "/code",     icon: "💻", label: "Code"     },
  { id: "document", path: "/document", icon: "📄", label: "Document" },
];

export default function ModeShell({ mode, title, subtitle, children }) {
  const pathname = usePathname();

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=Syne+Mono&family=Lora:ital,wght@0,400;1,400&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; overflow: hidden; background: #f5f2ec; }
        :root {
          --sand:#f5f2ec; --sand2:#ede9e0; --sand3:#e0dbd0;
          --ink:#1a1814; --ink2:#3d3a34; --ink3:#7a766e; --ink4:#b0ab9f;
          --amber:#c8873a; --amber2:#e6a254; --amber-bg:rgba(200,135,58,0.08);
          --border:rgba(26,24,20,0.1); --border2:rgba(26,24,20,0.07);
          --r:10px; --r-lg:16px;
        }

        .ms-shell     { display:flex; flex-direction:column; height:100dvh; background:var(--sand); font-family:'Syne',sans-serif; color:var(--ink); -webkit-font-smoothing:antialiased; }

        /* TOP NAV */
        .ms-nav       { display:flex; align-items:center; height:52px; padding:0 24px; background:#fff; border-bottom:1px solid var(--border); flex-shrink:0; gap:0; }
        .ms-brand     { font-family:'Syne Mono',monospace; font-size:12.5px; font-weight:700; color:var(--ink); letter-spacing:0.06em; text-decoration:none; margin-right:28px; flex-shrink:0; }
        .ms-brand em  { color:var(--amber); font-style:normal; }
        .ms-tabs      { display:flex; gap:2px; overflow-x:auto; scrollbar-width:none; }
        .ms-tabs::-webkit-scrollbar { display:none; }
        .ms-tab       { display:flex; align-items:center; gap:7px; padding:6px 14px; border-radius:8px; text-decoration:none; font-size:12px; font-weight:600; color:var(--ink3); transition:all 0.15s; white-space:nowrap; font-family:'Syne',sans-serif; border:1px solid transparent; }
        .ms-tab:hover { background:var(--sand2); color:var(--ink2); }
        .ms-tab.active { background:var(--ink); color:#fff; border-color:var(--ink); }
        .ms-tab-icon  { font-size:13px; line-height:1; }

        /* PAGE HEADER */
        .ms-header    { padding:20px 28px 0; flex-shrink:0; display:flex; align-items:baseline; gap:12px; }
        .ms-title     { font-size:18px; font-weight:800; color:var(--ink); letter-spacing:-0.03em; }
        .ms-subtitle  { font-family:'Syne Mono',monospace; font-size:9.5px; color:var(--ink4); letter-spacing:0.12em; text-transform:uppercase; }

        /* BODY */
        .ms-body      { flex:1; overflow:hidden; padding:16px 28px 24px; display:flex; flex-direction:column; }

        @media(max-width:768px) {
          .ms-nav   { padding:0 14px; }
          .ms-header{ padding:14px 14px 0; }
          .ms-body  { padding:12px 14px 16px; }
          .ms-tab   { padding:6px 10px; }
        }
      `}</style>

      <div className="ms-shell">
        <nav className="ms-nav">
          <a href="/chat" className="ms-brand">AA<em>Nexus</em>AI</a>
          <div className="ms-tabs">
            {MODES.map(m => (
              <Link key={m.id} href={m.path}
                className={`ms-tab ${pathname === m.path || mode === m.id ? "active" : ""}`}>
                <span className="ms-tab-icon">{m.icon}</span>
                {m.label}
              </Link>
            ))}
          </div>
        </nav>

        <div className="ms-header">
          <div className="ms-title">{title}</div>
          {subtitle && <div className="ms-subtitle">{subtitle}</div>}
        </div>

        <div className="ms-body">
          {children}
        </div>
      </div>
    </>
  );
}