import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import {
  splitMessages,
  summarizeMessages,
  buildSystemPrompt,
  loadMemorySummary,
  saveMemorySummary,
  countTokens,
} from "@/lib/memory";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    const { messages, model, systemPrompt, conversationId } = await req.json();

    // ── AUTH ────────────────────────────────────────────────
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const serviceClient = createServiceClient();

    // ── CONVERSATION ────────────────────────────────────────
    let convId = conversationId;

    // Create a new conversation if none exists
    if (!convId) {
      const { data: conv } = await serviceClient
        .from("conversations")
        .insert({ user_id: user.id, model: model || "llama-3.1-8b-instant" })
        .select("id")
        .single();
      convId = conv?.id;
    }

    // ── MEMORY ──────────────────────────────────────────────
    const memorySummary = convId ? await loadMemorySummary(supabase, convId) : null;
    const { old: oldMessages, recent: recentMessages } = splitMessages(messages);

    // If there are old messages not yet summarized, summarize them
    if (oldMessages.length > 0 && convId) {
      const newSummary = await summarizeMessages([
        ...(memorySummary ? [{ role: "system", content: `Previous summary: ${memorySummary}` }] : []),
        ...oldMessages,
      ]);
      await saveMemorySummary(serviceClient, user.id, convId, newSummary, messages.length - recentMessages.length);
    }

    const finalSystemPrompt = buildSystemPrompt(
      systemPrompt || "You are a helpful assistant.",
      memorySummary
    );

    // ── SAVE USER MESSAGE ───────────────────────────────────
    const lastUserMsg = messages[messages.length - 1];
    const userTokens  = countTokens(lastUserMsg.content);

    if (convId && lastUserMsg.role === "user") {
      await serviceClient.from("messages").insert({
        conversation_id: convId,
        user_id:         user.id,
        role:            "user",
        content:         lastUserMsg.content,
        tokens_used:     userTokens,
      });
    }

    // ── TRACK DAILY TOKEN USAGE ─────────────────────────────
    if (convId) {
      await serviceClient.rpc("increment_token_usage", {
        p_user_id: user.id,
        p_tokens:  userTokens,
      });
    }

    // ── GROQ STREAMING ──────────────────────────────────────
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type":  "application/json",
        Authorization:   `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model:       model || "llama-3.1-8b-instant",
        stream:      true,
        max_tokens:  2048,
        messages: [
          { role: "system", content: finalSystemPrompt },
          ...recentMessages,
        ],
      }),
    });

    if (!groqRes.ok) {
      const err = await groqRes.text();
      return new Response(`data: ${JSON.stringify({ error: err })}\n\n`, { status: 500 });
    }

    // ── STREAM RESPONSE + SAVE ASSISTANT MESSAGE ────────────
    let fullResponse = "";

    const stream = new ReadableStream({
      async start(controller) {
        const reader  = groqRes.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          for (const line of decoder.decode(value).split("\n")) {
            if (!line.startsWith("data: ")) continue;
            const d = line.slice(6).trim();
            if (d === "[DONE]") {
              // Save assistant message to DB
              if (convId && fullResponse) {
                await serviceClient.from("messages").insert({
                  conversation_id: convId,
                  user_id:         user.id,
                  role:            "assistant",
                  content:         fullResponse,
                  tokens_used:     0, // assistant tokens not deducted from user quota
                });
              }
              controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
              break;
            }
            try {
              const parsed = JSON.parse(d);
              const text   = parsed.choices?.[0]?.delta?.content || "";
              fullResponse += text;
              controller.enqueue(
                new TextEncoder().encode(`data: ${JSON.stringify({ text })}\n\n`)
              );
            } catch {}
          }
        }
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type":  "text/event-stream",
        "Cache-Control": "no-cache",
        "X-Conv-Id":     convId || "", // Send conversation ID back to client
      },
    });

  } catch (err) {
    console.error("Chat API error:", err);
    return new Response(
      `data: ${JSON.stringify({ text: "Server error: " + err.message })}\n\ndata: [DONE]\n\n`,
      { status: 200, headers: { "Content-Type": "text/event-stream" } }
    );
  }
}