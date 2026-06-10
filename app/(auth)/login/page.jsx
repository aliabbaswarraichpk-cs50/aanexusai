"use client";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [mode,     setMode]     = useState("login"); // "login" | "signup"
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [name,     setName]     = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [success,  setSuccess]  = useState("");
  const [mounted,  setMounted]  = useState(false);

  const supabase = createClient();
  const router   = useRouter();

  useEffect(() => {
    setMounted(true);
    // If already logged in, redirect
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) router.replace("/chat");
    });
  }, []);

  async function handleSubmit() {
    setError("");
    setSuccess("");
    if (!email || !password) { setError("Email and password required."); return; }
    if (mode === "signup" && !name) { setError("Please enter your name."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }

    setLoading(true);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setError(error.message); setLoading(false); return; }
      router.replace("/chat");
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
        },
      });
      if (error) { setError(error.message); setLoading(false); return; }
      setSuccess("Account created! Check your email to confirm, or just continue if confirmation is disabled.");
      setLoading(false);
    }
  }

  if (!mounted) return null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=Syne+Mono&family=Lora:ital,wght@0,400;1,400&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; background: #f5f2ec; font-family: 'Syne', sans-serif; -webkit-font-smoothing: antialiased; }
        :root {
          --sand: #f5f2ec; --sand2: #ede9e0; --ink: #1a1814; --ink2: #3d3a34;
          --ink3: #7a766e; --ink4: #b0ab9f; --amber: #c8873a; --amber2: #e6a254;
          --amber-bg: rgba(200,135,58,0.08); --border: rgba(26,24,20,0.1);
          --r: 10px; --r-lg: 16px;
        }
        @keyframes up { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }

        .page { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 24px; background: var(--sand); }

        .card {
          width: 100%; max-width: 400px;
          background: #fff;
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 36px 32px 32px;
          box-shadow: 0 4px 24px rgba(0,0,0,0.06);
          animation: up 0.4s cubic-bezier(.4,0,.2,1) both;
        }

        .logo { font-size: 11px; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; color: var(--amber2); font-family: 'Syne Mono', monospace; margin-bottom: 24px; }

        .heading { font-family: 'Lora', serif; font-size: 26px; font-weight: 400; color: var(--ink); letter-spacing: -0.5px; margin-bottom: 6px; }
        .heading em { font-style: italic; color: var(--ink3); }

        .subtext { font-size: 13px; color: var(--ink3); margin-bottom: 28px; line-height: 1.6; }

        .field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
        .field label { font-size: 11px; font-weight: 600; color: var(--ink3); letter-spacing: 0.06em; text-transform: uppercase; font-family: 'Syne Mono', monospace; }
        .field input {
          padding: 11px 14px; border-radius: var(--r); border: 1.5px solid var(--border);
          font-size: 14px; font-family: 'Syne', sans-serif; color: var(--ink);
          outline: none; background: var(--sand); transition: border-color 0.2s, box-shadow 0.2s;
        }
        .field input:focus { border-color: var(--amber); box-shadow: 0 0 0 3px rgba(200,135,58,0.1); background: #fff; }
        .field input::placeholder { color: var(--ink4); }

        .btn-primary {
          width: 100%; padding: 13px; border-radius: var(--r); border: none;
          background: var(--ink); color: #fff; font-family: 'Syne', sans-serif;
          font-size: 14px; font-weight: 600; cursor: pointer; margin-top: 8px;
          transition: all 0.15s; display: flex; align-items: center; justify-content: center; gap: 8px;
        }
        .btn-primary:hover { background: var(--amber); }
        .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

        .divider { display: flex; align-items: center; gap: 10px; margin: 20px 0; }
        .divider-line { flex: 1; height: 1px; background: var(--border); }
        .divider-text { font-size: 11px; color: var(--ink4); font-family: 'Syne Mono', monospace; }

        .toggle-row { text-align: center; margin-top: 20px; font-size: 13px; color: var(--ink3); }
        .toggle-btn { background: none; border: none; color: var(--amber); font-family: 'Syne', sans-serif; font-size: 13px; font-weight: 600; cursor: pointer; padding: 0; text-decoration: underline; text-underline-offset: 3px; }

        .error-box { background: rgba(239,68,68,0.07); border: 1px solid rgba(239,68,68,0.25); border-radius: var(--r); padding: 10px 14px; font-size: 13px; color: #dc2626; margin-bottom: 14px; line-height: 1.5; }
        .success-box { background: rgba(63,207,142,0.07); border: 1px solid rgba(63,207,142,0.25); border-radius: var(--r); padding: 10px 14px; font-size: 13px; color: #059669; margin-bottom: 14px; line-height: 1.5; }

        .spinner { width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div className="page">
        <div className="card">
          <div className="logo">AA Nexus AI</div>

          <div className="heading">
            {mode === "login" ? <>Welcome <em>back</em></> : <>Create an <em>account</em></>}
          </div>
          <div className="subtext">
            {mode === "login"
              ? "Sign in to access your AI workspace and chat history."
              : "Join AA Nexus AI. Your chats and memory are saved automatically."}
          </div>

          {error   && <div className="error-box">{error}</div>}
          {success && <div className="success-box">{success}</div>}

          {mode === "signup" && (
            <div className="field">
              <label>Your Name</label>
              <input type="text" placeholder="Ali Abbas" value={name}
                onChange={(e) => setName(e.target.value)} />
            </div>
          )}

          <div className="field">
            <label>Email</label>
            <input type="email" placeholder="you@example.com" value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()} />
          </div>

          <div className="field">
            <label>Password</label>
            <input type="password" placeholder="min 8 characters" value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()} />
          </div>

          <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading
              ? <><div className="spinner" /> {mode === "login" ? "Signing in…" : "Creating account…"}</>
              : mode === "login" ? "Sign in" : "Create account"
            }
          </button>

          <div className="toggle-row">
            {mode === "login" ? (
              <>No account?{" "}
                <button className="toggle-btn" onClick={() => { setMode("signup"); setError(""); setSuccess(""); }}>
                  Sign up free
                </button>
              </>
            ) : (
              <>Already have one?{" "}
                <button className="toggle-btn" onClick={() => { setMode("login"); setError(""); setSuccess(""); }}>
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}