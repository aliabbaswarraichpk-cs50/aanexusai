export const runtime = "nodejs";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import os from "os";
import path from "path";
import fs from "fs/promises";
import Groq from "groq-sdk";

function safeName(topic) {
  return (topic || "document")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// ── THEME REGISTRY ──────────────────────────────────────────────────────────
const PDF_THEMES = [
  {
    name: "midnight-serif",
    coverBg: "#0f172a", coverText: "#e2e8f0", coverSub: "#94a3b8",
    accent: "#3b82f6", accentDark: "#1d4ed8",
    bodyFont: "Georgia, 'Times New Roman', serif",
    headingFont: "Georgia, serif",
    bodyBg: "#ffffff", bodyText: "#1e293b", mutedText: "#64748b",
    h2Border: "#3b82f6", h2Color: "#0f172a",
    tableHead: "#0f172a", tableHeadText: "#e2e8f0",
    tableAlt: "#f8fafc", borderColor: "#e2e8f0",
    coverLayout: "left-bar",
  },
  {
    name: "linen-classic",
    coverBg: "#faf7f2", coverText: "#1c1917", coverSub: "#78716c",
    accent: "#b45309", accentDark: "#92400e",
    bodyFont: "'Times New Roman', Times, serif",
    headingFont: "'Times New Roman', serif",
    bodyBg: "#fffdf9", bodyText: "#1c1917", mutedText: "#78716c",
    h2Border: "#b45309", h2Color: "#1c1917",
    tableHead: "#292524", tableHeadText: "#faf7f2",
    tableAlt: "#faf7f2", borderColor: "#e7e5e4",
    coverLayout: "bottom-rule",
  },
  {
    name: "emerald-modern",
    coverBg: "#064e3b", coverText: "#d1fae5", coverSub: "#6ee7b7",
    accent: "#10b981", accentDark: "#059669",
    bodyFont: "Arial, Helvetica, sans-serif",
    headingFont: "Arial, sans-serif",
    bodyBg: "#ffffff", bodyText: "#064e3b", mutedText: "#6b7280",
    h2Border: "#10b981", h2Color: "#064e3b",
    tableHead: "#064e3b", tableHeadText: "#d1fae5",
    tableAlt: "#f0fdf4", borderColor: "#d1fae5",
    coverLayout: "diagonal",
  },
  {
    name: "golden-editorial",
    coverBg: "#1c1209", coverText: "#fef9ee", coverSub: "#d4a84b",
    accent: "#d97706", accentDark: "#b45309",
    bodyFont: "'Palatino Linotype', Palatino, 'Book Antiqua', serif",
    headingFont: "'Palatino Linotype', Palatino, serif",
    bodyBg: "#fefce8", bodyText: "#713f12", mutedText: "#92400e",
    h2Border: "#d97706", h2Color: "#451a03",
    tableHead: "#451a03", tableHeadText: "#fef9ee",
    tableAlt: "#fefce8", borderColor: "#fde68a",
    coverLayout: "centered",
  },
  {
    name: "indigo-tech",
    coverBg: "#1e1b4b", coverText: "#e0e7ff", coverSub: "#a5b4fc",
    accent: "#6366f1", accentDark: "#4338ca",
    bodyFont: "'Trebuchet MS', 'Segoe UI', sans-serif",
    headingFont: "'Trebuchet MS', sans-serif",
    bodyBg: "#ffffff", bodyText: "#1e1b4b", mutedText: "#6366f1",
    h2Border: "#6366f1", h2Color: "#1e1b4b",
    tableHead: "#1e1b4b", tableHeadText: "#e0e7ff",
    tableAlt: "#eef2ff", borderColor: "#c7d2fe",
    coverLayout: "split",
  },
  {
    name: "rose-corporate",
    coverBg: "#fff1f2", coverText: "#881337", coverSub: "#e11d48",
    accent: "#e11d48", accentDark: "#9f1239",
    bodyFont: "'Gill Sans', 'Gill Sans MT', Calibri, sans-serif",
    headingFont: "'Gill Sans', Calibri, sans-serif",
    bodyBg: "#ffffff", bodyText: "#1c1917", mutedText: "#9f1239",
    h2Border: "#e11d48", h2Color: "#881337",
    tableHead: "#881337", tableHeadText: "#fff1f2",
    tableAlt: "#fff1f2", borderColor: "#fecdd3",
    coverLayout: "left-bar",
  },
  {
    name: "cyan-executive",
    coverBg: "#083344", coverText: "#cffafe", coverSub: "#67e8f9",
    accent: "#06b6d4", accentDark: "#0891b2",
    bodyFont: "'Century Gothic', 'Futura', 'Trebuchet MS', sans-serif",
    headingFont: "'Century Gothic', 'Trebuchet MS', sans-serif",
    bodyBg: "#ffffff", bodyText: "#083344", mutedText: "#0e7490",
    h2Border: "#06b6d4", h2Color: "#083344",
    tableHead: "#083344", tableHeadText: "#cffafe",
    tableAlt: "#ecfeff", borderColor: "#a5f3fc",
    coverLayout: "bottom-rule",
  },
  {
    name: "mono-technical",
    coverBg: "#0f172a", coverText: "#f1f5f9", coverSub: "#7dd3fc",
    accent: "#0ea5e9", accentDark: "#0284c7",
    bodyFont: "'Courier New', Courier, monospace",
    headingFont: "'Courier New', monospace",
    bodyBg: "#f8fafc", bodyText: "#0f172a", mutedText: "#475569",
    h2Border: "#0ea5e9", h2Color: "#0f172a",
    tableHead: "#0f172a", tableHeadText: "#f1f5f9",
    tableAlt: "#f1f5f9", borderColor: "#cbd5e1",
    coverLayout: "centered",
  },
  // ── 7 NEW PDF THEMES ──
  {
    name: "violet-luxe",
    coverBg: "#2e1065", coverText: "#ede9fe", coverSub: "#c4b5fd",
    accent: "#8b5cf6", accentDark: "#7c3aed",
    bodyFont: "'Palatino Linotype', serif",
    headingFont: "'Palatino Linotype', serif",
    bodyBg: "#faf5ff", bodyText: "#2e1065", mutedText: "#7c3aed",
    h2Border: "#8b5cf6", h2Color: "#2e1065",
    tableHead: "#2e1065", tableHeadText: "#ede9fe",
    tableAlt: "#f5f3ff", borderColor: "#ddd6fe",
    coverLayout: "diagonal",
  },
  {
    name: "charcoal-warm",
    coverBg: "#1c1917", coverText: "#fafaf9", coverSub: "#d6d3d1",
    accent: "#f59e0b", accentDark: "#d97706",
    bodyFont: "'Georgia', serif",
    headingFont: "'Georgia', serif",
    bodyBg: "#fafaf9", bodyText: "#1c1917", mutedText: "#78716c",
    h2Border: "#f59e0b", h2Color: "#1c1917",
    tableHead: "#1c1917", tableHeadText: "#fafaf9",
    tableAlt: "#f5f5f4", borderColor: "#e7e5e4",
    coverLayout: "left-bar",
  },
  {
    name: "ocean-breeze",
    coverBg: "#0c4a6e", coverText: "#e0f2fe", coverSub: "#7dd3fc",
    accent: "#0284c7", accentDark: "#0369a1",
    bodyFont: "Arial, sans-serif",
    headingFont: "Arial, sans-serif",
    bodyBg: "#f0f9ff", bodyText: "#0c4a6e", mutedText: "#0369a1",
    h2Border: "#0284c7", h2Color: "#0c4a6e",
    tableHead: "#0c4a6e", tableHeadText: "#e0f2fe",
    tableAlt: "#e0f2fe", borderColor: "#bae6fd",
    coverLayout: "split",
  },
  {
    name: "forest-sage",
    coverBg: "#14532d", coverText: "#f0fdf4", coverSub: "#86efac",
    accent: "#22c55e", accentDark: "#16a34a",
    bodyFont: "'Trebuchet MS', sans-serif",
    headingFont: "'Trebuchet MS', sans-serif",
    bodyBg: "#ffffff", bodyText: "#14532d", mutedText: "#166534",
    h2Border: "#22c55e", h2Color: "#14532d",
    tableHead: "#14532d", tableHeadText: "#f0fdf4",
    tableAlt: "#f0fdf4", borderColor: "#bbf7d0",
    coverLayout: "bottom-rule",
  },
  {
    name: "crimson-bold",
    coverBg: "#450a0a", coverText: "#fef2f2", coverSub: "#fca5a5",
    accent: "#ef4444", accentDark: "#dc2626",
    bodyFont: "'Century Gothic', sans-serif",
    headingFont: "'Century Gothic', sans-serif",
    bodyBg: "#fff7f7", bodyText: "#450a0a", mutedText: "#991b1b",
    h2Border: "#ef4444", h2Color: "#450a0a",
    tableHead: "#450a0a", tableHeadText: "#fef2f2",
    tableAlt: "#fef2f2", borderColor: "#fecaca",
    coverLayout: "centered",
  },
  {
    name: "slate-modern",
    coverBg: "#1e293b", coverText: "#f1f5f9", coverSub: "#94a3b8",
    accent: "#38bdf8", accentDark: "#0ea5e9",
    bodyFont: "'Segoe UI', Tahoma, sans-serif",
    headingFont: "'Segoe UI', sans-serif",
    bodyBg: "#f8fafc", bodyText: "#1e293b", mutedText: "#475569",
    h2Border: "#38bdf8", h2Color: "#1e293b",
    tableHead: "#1e293b", tableHeadText: "#f1f5f9",
    tableAlt: "#f1f5f9", borderColor: "#cbd5e1",
    coverLayout: "left-bar",
  },
  {
    name: "parchment-ancient",
    coverBg: "#78350f", coverText: "#fef3c7", coverSub: "#fde68a",
    accent: "#fbbf24", accentDark: "#f59e0b",
    bodyFont: "'Book Antiqua', 'Palatino Linotype', serif",
    headingFont: "'Book Antiqua', serif",
    bodyBg: "#fffbeb", bodyText: "#451a03", mutedText: "#92400e",
    h2Border: "#fbbf24", h2Color: "#451a03",
    tableHead: "#451a03", tableHeadText: "#fef3c7",
    tableAlt: "#fef9c3", borderColor: "#fde68a",
    coverLayout: "diagonal",
  },
  {
    name: "neon-dark",
    coverBg: "#020617", coverText: "#f0fdfa", coverSub: "#5eead4",
    accent: "#14b8a6", accentDark: "#0d9488",
    bodyFont: "'Courier New', monospace",
    headingFont: "'Courier New', monospace",
    bodyBg: "#0f172a", bodyText: "#e2e8f0", mutedText: "#94a3b8",
    h2Border: "#14b8a6", h2Color: "#f0fdfa",
    tableHead: "#134e4a", tableHeadText: "#f0fdfa",
    tableAlt: "#0f2027", borderColor: "#1e3a3a",
    coverLayout: "split",
  },
];

const PPTX_THEMES = [
  {
    name: "midnight-blue",
    coverBg: "0f172a", titleColor: "e2e8f0", subtitleColor: "7dd3fc",
    slideBgEven: "ffffff", slideBgOdd: "f0f9ff",
    headingColor: "0f172a", bulletColor: "334155",
    accentColor: "3b82f6", tagColor: "7dd3fc",
    font: "Calibri", footerColor: "cbd5e1",
  },
  {
    name: "forest-green",
    coverBg: "064e3b", titleColor: "d1fae5", subtitleColor: "6ee7b7",
    slideBgEven: "ffffff", slideBgOdd: "f0fdf4",
    headingColor: "064e3b", bulletColor: "166534",
    accentColor: "10b981", tagColor: "6ee7b7",
    font: "Arial", footerColor: "bbf7d0",
  },
  {
    name: "golden-dusk",
    coverBg: "1c1209", titleColor: "fef9ee", subtitleColor: "fcd34d",
    slideBgEven: "fffdf9", slideBgOdd: "fefce8",
    headingColor: "451a03", bulletColor: "78350f",
    accentColor: "d97706", tagColor: "fcd34d",
    font: "Georgia", footerColor: "fde68a",
  },
  {
    name: "rose-bold",
    coverBg: "881337", titleColor: "fff1f2", subtitleColor: "fda4af",
    slideBgEven: "ffffff", slideBgOdd: "fff1f2",
    headingColor: "881337", bulletColor: "4c0519",
    accentColor: "e11d48", tagColor: "fda4af",
    font: "Trebuchet MS", footerColor: "fecdd3",
  },
  {
    name: "indigo-clean",
    coverBg: "1e1b4b", titleColor: "e0e7ff", subtitleColor: "a5b4fc",
    slideBgEven: "ffffff", slideBgOdd: "eef2ff",
    headingColor: "1e1b4b", bulletColor: "312e81",
    accentColor: "6366f1", tagColor: "a5b4fc",
    font: "Verdana", footerColor: "c7d2fe",
  },
  {
    name: "slate-mono",
    coverBg: "020617", titleColor: "f1f5f9", subtitleColor: "94a3b8",
    slideBgEven: "f8fafc", slideBgOdd: "f1f5f9",
    headingColor: "0f172a", bulletColor: "334155",
    accentColor: "0ea5e9", tagColor: "7dd3fc",
    font: "Courier New", footerColor: "cbd5e1",
  },
  {
    name: "teal-wave",
    coverBg: "083344", titleColor: "cffafe", subtitleColor: "67e8f9",
    slideBgEven: "ffffff", slideBgOdd: "ecfeff",
    headingColor: "083344", bulletColor: "155e75",
    accentColor: "06b6d4", tagColor: "67e8f9",
    font: "Century Gothic", footerColor: "a5f3fc",
  },
  {
    name: "charcoal-warm",
    coverBg: "1c1917", titleColor: "fafaf9", subtitleColor: "d6d3d1",
    slideBgEven: "fafaf9", slideBgOdd: "f5f5f4",
    headingColor: "1c1917", bulletColor: "44403c",
    accentColor: "b45309", tagColor: "fcd34d",
    font: "Palatino Linotype", footerColor: "d6d3d1",
  },
  // ── 7 NEW PPTX THEMES ──
  {
    name: "violet-luxe",
    coverBg: "2e1065", titleColor: "ede9fe", subtitleColor: "c4b5fd",
    slideBgEven: "ffffff", slideBgOdd: "faf5ff",
    headingColor: "2e1065", bulletColor: "4c1d95",
    accentColor: "8b5cf6", tagColor: "c4b5fd",
    font: "Calibri", footerColor: "ddd6fe",
  },
  {
    name: "ocean-breeze",
    coverBg: "0c4a6e", titleColor: "e0f2fe", subtitleColor: "7dd3fc",
    slideBgEven: "f0f9ff", slideBgOdd: "e0f2fe",
    headingColor: "0c4a6e", bulletColor: "0369a1",
    accentColor: "0284c7", tagColor: "7dd3fc",
    font: "Arial", footerColor: "bae6fd",
  },
  {
    name: "crimson-bold",
    coverBg: "450a0a", titleColor: "fef2f2", subtitleColor: "fca5a5",
    slideBgEven: "fff7f7", slideBgOdd: "fef2f2",
    headingColor: "450a0a", bulletColor: "991b1b",
    accentColor: "ef4444", tagColor: "fca5a5",
    font: "Century Gothic", footerColor: "fecaca",
  },
  {
    name: "forest-sage",
    coverBg: "14532d", titleColor: "f0fdf4", subtitleColor: "86efac",
    slideBgEven: "ffffff", slideBgOdd: "f0fdf4",
    headingColor: "14532d", bulletColor: "166534",
    accentColor: "22c55e", tagColor: "86efac",
    font: "Trebuchet MS", footerColor: "bbf7d0",
  },
  {
    name: "parchment-ancient",
    coverBg: "78350f", titleColor: "fef3c7", subtitleColor: "fde68a",
    slideBgEven: "fffbeb", slideBgOdd: "fef9c3",
    headingColor: "451a03", bulletColor: "78350f",
    accentColor: "fbbf24", tagColor: "fde68a",
    font: "Georgia", footerColor: "fde68a",
  },
  {
    name: "neon-dark",
    coverBg: "020617", titleColor: "f0fdfa", subtitleColor: "5eead4",
    slideBgEven: "0f172a", slideBgOdd: "0f2027",
    headingColor: "f0fdfa", bulletColor: "94a3b8",
    accentColor: "14b8a6", tagColor: "5eead4",
    font: "Courier New", footerColor: "1e3a3a",
  },
  {
    name: "slate-modern",
    coverBg: "1e293b", titleColor: "f1f5f9", subtitleColor: "94a3b8",
    slideBgEven: "f8fafc", slideBgOdd: "f1f5f9",
    headingColor: "1e293b", bulletColor: "475569",
    accentColor: "38bdf8", tagColor: "7dd3fc",
    font: "Calibri", footerColor: "cbd5e1",
  },
];

function pickTheme(arr, themeName) {
  if (themeName) {
    const found = arr.find(t => t.name === themeName);
    if (found) return found;
  }
  return arr[Math.floor(Math.random() * arr.length)];
}

// ── CONTENT MODE: AI vs USER-PROVIDED ────────────────────────────────────────
async function generateContentWithAI(topic, details, tone, pages, docType) {
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const isSlides = docType === "pptx";
  const system = `You are a professional document writer for AA Nexus AI. Write in a ${tone} tone. Be concise, structured, and clear.`;

  const userPrompt = isSlides
    ? `Create a ${pages}-slide presentation on: "${topic}".
${details ? `Additional context: ${details}` : ""}
Return ONLY a valid JSON array, no markdown, no explanation:
[{ "title": "Slide Title", "bullets": ["point 1", "point 2", "point 3"] }]
Each slide must have a "title" string and "bullets" array of 3-5 strings.`
    : `Write a ${pages}-page ${docType === "summary" ? "executive summary" : docType === "proposal" ? "business proposal" : "professional report"} on: "${topic}".
${details ? `Additional context: ${details}` : ""}
Return ONLY valid HTML body content (no <html>, <head>, <body> tags) with:
- Proper <h2> section headings
- <p> paragraphs
- <ul>/<li> lists where appropriate
Do not include any explanation outside the HTML.`;

  const chat = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: system },
      { role: "user", content: userPrompt },
    ],
    max_tokens: 3000,
    temperature: 0.7,
  });

  return chat.choices[0]?.message?.content?.trim() || "";
}

/**
 * Convert plain user-provided text into styled HTML for PDF body.
 * Detects headings (ALL CAPS lines, lines ending with :, lines preceded by ──),
 * bullet markers, and wraps everything else in <p>.
 */
function userContentToHTML(rawText) {
  if (!rawText) return "<p>No content provided.</p>";

  const lines = rawText.split(/\r?\n/);
  let html = "";
  let inUl = false;

  const closeUl = () => { if (inUl) { html += "</ul>"; inUl = false; } };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) { closeUl(); continue; }

    // Separator / divider lines → skip
    if (/^[─━—=\-]{4,}$/.test(line)) { closeUl(); continue; }

    // Detect section heading patterns:
    // 1. Starts with a digit + dot/paren (numbered heading)
    // 2. ALL CAPS (min 4 chars, no lowercase)
    // 3. Line ends with : and is short (<80 chars)
    const isHeading =
      /^\d+[\.\)]\s+.{3,}/.test(line) ||
      (line.length >= 4 && line === line.toUpperCase() && /[A-Z]/.test(line) && line.length < 100) ||
      (line.endsWith(":") && line.length < 80 && !line.startsWith("•") && !line.startsWith("-"));

    // Bullet markers
    const isBullet = /^[•\-\*→▶✓✔►]\s+/.test(line) || /^\d+\.\s/.test(line);

    if (isHeading) {
      closeUl();
      // Strip trailing colon for cleaner heading
      const headingText = line.replace(/:$/, "");
      html += `<h2>${escapeHtml(headingText)}</h2>`;
    } else if (isBullet) {
      if (!inUl) { html += "<ul>"; inUl = true; }
      const text = line.replace(/^[•\-\*→▶✓✔►]\s+/, "").replace(/^\d+\.\s/, "");
      html += `<li>${escapeHtml(text)}</li>`;
    } else {
      closeUl();
      html += `<p>${escapeHtml(line)}</p>`;
    }
  }
  closeUl();
  return html || "<p>No content provided.</p>";
}

/**
 * Convert plain user text to slide JSON array.
 * Splits on heading-like separators to create slides.
 */
function userContentToSlides(rawText, topic) {
  if (!rawText) return [{ title: topic, bullets: ["Content provided by user"] }];

  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const slides = [];
  let current = null;

  const pushCurrent = () => {
    if (current && (current.title || current.bullets.length)) {
      slides.push(current);
    }
  };

  for (const line of lines) {
    // Skip pure separator lines
    if (/^[─━—=\-]{4,}$/.test(line)) continue;

    const isSectionHead =
      /^\d+[\.\)]\s+.{3,}/.test(line) ||
      (line.length >= 4 && line === line.toUpperCase() && /[A-Z]/.test(line) && line.length < 100) ||
      (line.endsWith(":") && line.length < 80 && !line.startsWith("•") && !line.startsWith("-"));

    const isBullet = /^[•\-\*→▶✓✔►]\s+/.test(line) || /^\d+\.\s/.test(line);

    if (isSectionHead) {
      pushCurrent();
      current = { title: line.replace(/:$/, ""), bullets: [] };
    } else if (isBullet) {
      if (!current) current = { title: topic, bullets: [] };
      const text = line.replace(/^[•\-\*→▶✓✔►]\s+/, "").replace(/^\d+\.\s/, "");
      if (current.bullets.length < 6) current.bullets.push(text);
    } else {
      // Plain text — add as bullet if we have a current slide, else start one
      if (!current) current = { title: topic, bullets: [] };
      if (current.bullets.length < 6) current.bullets.push(line);
    }
  }
  pushCurrent();

  // Ensure at least 1 slide
  if (!slides.length) {
    slides.push({ title: topic, bullets: lines.slice(0, 6) });
  }

  return slides;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── BROWSER ───────────────────────────────────────────────────────────────────
async function launchBrowser() {
  const isVercel = process.env.VERCEL === "1";
  if (isVercel) {
    const chromium = (await import("@sparticuz/chromium-min")).default;
    const puppeteer = (await import("puppeteer-core")).default;
    return puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(
        "https://github.com/Sparticuz/chromium/releases/download/v131.0.1/chromium-v131.0.1-pack.tar"
      ),
      headless: true,
    });
  } else {
    const puppeteer = (await import("puppeteer")).default;
    return puppeteer.launch({ headless: true });
  }
}

// ── PDF ───────────────────────────────────────────────────────────────────────
function buildCoverHTML(theme, topic, details, tone, pages, typeLabel) {
  const date = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  if (theme.coverLayout === "left-bar") {
    return `
    <div class="cover" style="background:${theme.coverBg};color:${theme.coverText};position:relative;overflow:hidden">
      <div style="position:absolute;left:0;top:0;bottom:0;width:6px;background:${theme.accent}"></div>
      <div style="padding-left:16px">
        <div class="cover-tag" style="color:${theme.accent}">${typeLabel}</div>
        <div class="cover-title" style="font-family:${theme.headingFont}">${topic}</div>
        ${details ? `<div class="cover-sub" style="color:${theme.coverSub}">${details}</div>` : ""}
        <div class="cover-meta" style="color:${theme.coverSub}">Tone: ${tone} &nbsp;·&nbsp; ~${pages} pages &nbsp;·&nbsp; ${date}</div>
        <div class="cover-brand" style="color:${theme.accent}">AA NEXUS 1.0</div>
      </div>
    </div>`;
  }

  if (theme.coverLayout === "bottom-rule") {
    return `
    <div class="cover" style="background:${theme.coverBg};color:${theme.coverText};border-bottom:6px solid ${theme.accent}">
      <div class="cover-tag" style="color:${theme.accent}">${typeLabel}</div>
      <div class="cover-title" style="font-family:${theme.headingFont}">${topic}</div>
      ${details ? `<div class="cover-sub" style="color:${theme.coverSub}">${details}</div>` : ""}
      <div class="cover-meta" style="color:${theme.coverSub}">Tone: ${tone} &nbsp;·&nbsp; ~${pages} pages &nbsp;·&nbsp; ${date}</div>
      <div class="cover-brand" style="color:${theme.accent}">AA NEXUS 1.0</div>
    </div>`;
  }

  if (theme.coverLayout === "diagonal") {
    return `
    <div class="cover" style="background:${theme.coverBg};color:${theme.coverText};position:relative;overflow:hidden">
      <div style="position:absolute;bottom:-40px;right:-40px;width:200px;height:200px;background:${theme.accent};opacity:0.15;transform:rotate(45deg)"></div>
      <div class="cover-tag" style="color:${theme.accent}">${typeLabel}</div>
      <div class="cover-title" style="font-family:${theme.headingFont}">${topic}</div>
      ${details ? `<div class="cover-sub" style="color:${theme.coverSub}">${details}</div>` : ""}
      <div class="cover-meta" style="color:${theme.coverSub}">Tone: ${tone} &nbsp;·&nbsp; ~${pages} pages &nbsp;·&nbsp; ${date}</div>
      <div class="cover-brand" style="color:${theme.accent}">AA NEXUS 1.0</div>
    </div>`;
  }

  if (theme.coverLayout === "split") {
    return `
    <div class="cover" style="background:${theme.coverBg};color:${theme.coverText};display:flex;flex-direction:row;padding:0;overflow:hidden">
      <div style="width:8px;background:${theme.accent};flex-shrink:0"></div>
      <div style="flex:1;padding:80px 72px;display:flex;flex-direction:column;justify-content:center">
        <div class="cover-tag" style="color:${theme.accent}">${typeLabel}</div>
        <div class="cover-title" style="font-family:${theme.headingFont}">${topic}</div>
        ${details ? `<div class="cover-sub" style="color:${theme.coverSub}">${details}</div>` : ""}
        <div class="cover-meta" style="color:${theme.coverSub};margin-top:auto">Tone: ${tone} &nbsp;·&nbsp; ~${pages} pages &nbsp;·&nbsp; ${date}</div>
        <div class="cover-brand" style="color:${theme.accent}">AA NEXUS 1.0</div>
      </div>
    </div>`;
  }

  // centered (default)
  return `
  <div class="cover" style="background:${theme.coverBg};color:${theme.coverText};text-align:center;align-items:center">
    <div class="cover-tag" style="color:${theme.accent}">${typeLabel}</div>
    <div style="width:48px;height:3px;background:${theme.accent};margin:12px auto"></div>
    <div class="cover-title" style="font-family:${theme.headingFont}">${topic}</div>
    ${details ? `<div class="cover-sub" style="color:${theme.coverSub};max-width:480px">${details}</div>` : ""}
    <div class="cover-meta" style="color:${theme.coverSub}">Tone: ${tone} &nbsp;·&nbsp; ~${pages} pages &nbsp;·&nbsp; ${date}</div>
    <div class="cover-brand" style="color:${theme.accent}">AA NEXUS 1.0</div>
  </div>`;
}

async function generatePDF(topic, details, tone, pages, docType, contentMode, userContent, themeName) {
  let bodyContent;
  if (contentMode === "user" && userContent) {
    bodyContent = userContentToHTML(userContent);
  } else {
    bodyContent = await generateContentWithAI(topic, details, tone, pages, docType);
  }

  const theme = pickTheme(PDF_THEMES, themeName);

  const typeLabel = {
    pdf: "Professional Report",
    summary: "Executive Summary",
    proposal: "Business Proposal",
  }[docType] || "Document";

  const coverHTML = buildCoverHTML(theme, topic, details, tone, pages, typeLabel);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: ${theme.bodyFont}; font-size: 13px; line-height: 1.75; color: ${theme.bodyText}; background: ${theme.bodyBg}; }
  .cover { height: 100vh; display: flex; flex-direction: column; justify-content: center; padding: 80px 72px; page-break-after: always; }
  .cover-tag   { font-size:10px; font-weight:600; letter-spacing:0.2em; text-transform:uppercase; margin-bottom:24px; }
  .cover-title { font-size:36px; font-weight:700; line-height:1.15; margin-bottom:20px; }
  .cover-sub   { font-size:14px; max-width:480px; line-height:1.65; margin-bottom:16px; }
  .cover-meta  { margin-top:auto; padding-top:48px; font-size:11px; }
  .cover-brand { font-size:9px; letter-spacing:0.2em; text-transform:uppercase; margin-top:10px; opacity:0.7; }
  .content     { padding: 56px 72px; background: ${theme.bodyBg}; }
  h2  { font-family:${theme.headingFont}; font-size:18px; font-weight:700; color:${theme.h2Color}; margin:40px 0 12px; padding-bottom:8px; border-bottom:2px solid ${theme.h2Border}; }
  h3  { font-family:${theme.headingFont}; font-size:14px; font-weight:600; color:${theme.bodyText}; margin:24px 0 8px; }
  p   { margin:0 0 14px; color:${theme.bodyText}; }
  ul,ol { margin:8px 0 16px 20px; color:${theme.bodyText}; }
  li  { margin-bottom:5px; }
  table { width:100%; border-collapse:collapse; margin:16px 0; font-size:12px; }
  th  { background:${theme.tableHead}; color:${theme.tableHeadText}; padding:9px 13px; text-align:left; font-weight:600; font-size:11px; text-transform:uppercase; }
  td  { padding:8px 13px; border-bottom:1px solid ${theme.borderColor}; color:${theme.bodyText}; }
  tr:nth-child(even) td { background:${theme.tableAlt}; }
  blockquote { border-left:3px solid ${theme.accent}; margin:16px 0; padding:4px 0 4px 16px; color:${theme.mutedText}; font-style:italic; }
  a { color:${theme.accent}; }
</style>
</head>
<body>
  ${coverHTML}
  <div class="content">${bodyContent}</div>
</body>
</html>`;

  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "40px", left: "0" },
    });
    return Buffer.from(pdfBuffer);
  } finally {
    if (browser) await browser.close();
  }
}

// ── PPTX ──────────────────────────────────────────────────────────────────────
async function generatePPTX(topic, details, tone, pages, contentMode, userContent, themeName) {
  let slides;

  if (contentMode === "user" && userContent) {
    slides = userContentToSlides(userContent, topic);
  } else {
    const aiContent = await generateContentWithAI(topic, details, tone, pages, "pptx");
    try {
      const cleaned = aiContent.replace(/```json|```/g, "").trim();
      slides = JSON.parse(cleaned);
      if (!Array.isArray(slides)) throw new Error("not array");
    } catch {
      slides = [
        { title: topic, bullets: [details || "Overview", `Tone: ${tone}`, "AA Nexus 1.0 Generated"] },
        { title: "Key Points", bullets: ["Point one", "Point two", "Point three"] },
      ];
    }
  }

  const theme = pickTheme(PPTX_THEMES, themeName);

  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "AA Nexus AI";
  pptx.subject = topic;
  pptx.title = topic;

  // Cover slide
  const cover = pptx.addSlide();
  cover.background = { color: theme.coverBg };

  cover.addText("AA NEXUS 1.0", {
    x: 0.5, y: 0.3, w: 9, h: 0.3,
    fontSize: 8, bold: true, color: theme.accentColor,
    charSpacing: 4, fontFace: theme.font,
  });

  cover.addShape(pptx.ShapeType.rect, {
    x: 0.5, y: 0.65, w: 0.6, h: 0.04,
    fill: { color: theme.accentColor },
  });

  cover.addText(topic, {
    x: 0.5, y: 0.8, w: 8.5, h: 2.2,
    fontSize: 32, bold: true, color: theme.titleColor,
    fontFace: theme.font, lineSpacingMultiple: 1.2,
  });

  if (details) {
    cover.addText(details, {
      x: 0.5, y: 3.15, w: 7, h: 0.8,
      fontSize: 12, color: theme.subtitleColor, fontFace: theme.font,
    });
  }

  cover.addText(`${tone} · ${new Date().getFullYear()}`, {
    x: 0.5, y: 4.8, w: 9, h: 0.3,
    fontSize: 9, color: theme.subtitleColor, fontFace: theme.font,
  });

  // Content slides
  slides.forEach((slide, idx) => {
    const s = pptx.addSlide();
    s.background = { color: idx % 2 === 0 ? theme.slideBgEven : theme.slideBgOdd };

    s.addText(String(idx + 1).padStart(2, "0"), {
      x: 8.8, y: 0.15, w: 0.7, h: 0.25,
      fontSize: 8, color: theme.accentColor, bold: true,
      fontFace: theme.font, align: "right",
    });

    s.addText(slide.title || "Slide", {
      x: 0.5, y: 0.3, w: 8.5, h: 0.65,
      fontSize: 22, bold: true,
      color: theme.headingColor, fontFace: theme.font,
    });

    s.addShape(pptx.ShapeType.rect, {
      x: 0.5, y: 1.0, w: 8.5, h: 0.025,
      fill: { color: theme.accentColor },
    });

    (slide.bullets || []).slice(0, 6).forEach((bullet, bi) => {
      s.addText(`• ${bullet}`, {
        x: 0.6, y: 1.25 + bi * 0.55, w: 8.2, h: 0.5,
        fontSize: 13, color: theme.bulletColor,
        fontFace: theme.font, lineSpacingMultiple: 1.2,
      });
    });

    s.addText(topic, {
      x: 0.5, y: 4.9, w: 7, h: 0.2,
      fontSize: 8, color: theme.footerColor, fontFace: theme.font,
    });
    s.addText("AA Nexus 1.0", {
      x: 8, y: 4.9, w: 1.5, h: 0.2,
      fontSize: 8, color: theme.footerColor, fontFace: theme.font, align: "right",
    });
  });

  const tmpFile = path.join(os.tmpdir(), `pptx-${Date.now()}.pptx`);
  await pptx.writeFile({ fileName: tmpFile });
  const buffer = await fs.readFile(tmpFile);
  await fs.unlink(tmpFile).catch(() => {});
  return buffer;
}

// ── HANDLER ───────────────────────────────────────────────────────────────────
export async function POST(req) {
  try {
    const {
      topic = "",
      details = "",
      tone = "Professional",
      pages = 4,
      docType = "pdf",
      contentMode = "ai",   // "ai" | "user"
      userContent = "",     // raw text when contentMode === "user"
      theme = "",           // optional theme name
    } = await req.json();

    if (!topic.trim()) {
      return NextResponse.json({ error: "Topic is required." }, { status: 400 });
    }

    if (contentMode === "user" && !userContent.trim()) {
      return NextResponse.json({ error: "Content is required when using 'Provide Content' mode." }, { status: 400 });
    }

    const name = safeName(topic);

    if (docType === "pptx") {
      const buffer = await generatePPTX(topic, details, tone, Number(pages), contentMode, userContent, theme);
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "Content-Disposition": `attachment; filename="${name}.pptx"`,
          "Content-Length": String(buffer.length),
        },
      });
    }

    const buffer = await generatePDF(topic, details, tone, Number(pages), docType, contentMode, userContent, theme);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}.pdf"`,
        "Content-Length": String(buffer.length),
      },
    });

  } catch (err) {
    console.error("[/api/document]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}