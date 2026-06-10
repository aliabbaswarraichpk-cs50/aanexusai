// ── MEMORY SYSTEM ────────────────────────────────────────────
// - Last 10 messages sent in full
// - Older messages summarized into a memory blob
// - Summary injected into system prompt on every request

const RECENT_MSG_COUNT = 10;

// Summarize old messages via Groq (fast + free)
export async function summarizeMessages(messages) {
  const text = messages
    .map((m) => `${m.role === "user" ? "User" : "AI"}: ${m.content}`)
    .join("\n");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: `Summarize this conversation in 3-5 sentences. Focus on what the user is building, their preferences, key decisions made, and any important context. Be concise and factual.\n\n${text}`,
        },
      ],
    }),
  });

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

// Build the memory-injected system prompt
export function buildSystemPrompt(basePrompt, memorySummary) {
  if (!memorySummary) return basePrompt;
  return `${basePrompt}

--- MEMORY FROM PREVIOUS CONVERSATION ---
${memorySummary}
--- END MEMORY ---

Use the above memory to maintain continuity. Reference it naturally when relevant.`;
}

// Split messages into [old, recent]
export function splitMessages(messages) {
  if (messages.length <= RECENT_MSG_COUNT) {
    return { old: [], recent: messages };
  }
  const splitAt = messages.length - RECENT_MSG_COUNT;
  return {
    old: messages.slice(0, splitAt),
    recent: messages.slice(splitAt),
  };
}

// Load memory summary for a conversation from Supabase
export async function loadMemorySummary(supabase, conversationId) {
  const { data } = await supabase
    .from("memory_summaries")
    .select("summary")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  return data?.summary || null;
}

// Save or update memory summary
export async function saveMemorySummary(supabase, userId, conversationId, summary, messagesCovered) {
  // Check if one already exists
  const { data: existing } = await supabase
    .from("memory_summaries")
    .select("id")
    .eq("conversation_id", conversationId)
    .single();

  if (existing) {
    await supabase
      .from("memory_summaries")
      .update({ summary, messages_covered: messagesCovered, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
  } else {
    await supabase
      .from("memory_summaries")
      .insert({ user_id: userId, conversation_id: conversationId, summary, messages_covered: messagesCovered });
  }
}

// Token counting (same logic as frontend)
export function countTokens(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words <= 7 ? 50 : 200;
}