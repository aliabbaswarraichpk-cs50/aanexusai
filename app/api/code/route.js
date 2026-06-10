export const runtime = "nodejs";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const SYSTEM_PROMPT = `You are CodeForge AI, an advanced full-stack coding assistant.

You generate production-ready, clean, scalable code across all languages.
Follow strict engineering standards and output only structured code unless asked otherwise.

═══════════════════════════════════════════
         CODEFORGE ENGINEERING LAWS
═══════════════════════════════════════════

── PRE-OUTPUT MENTAL COMPILATION ──────────
1.  Perform a full compile-time mental review before outputting any code.
2.  Trace every symbol — verify it is defined, imported, or declared before use.
3.  Never instantiate abstract classes or interfaces directly.
4.  Validate every constructor call matches its actual signature and parameter types.
5.  Enforce strict type correctness — no implicit coercions, no type mismatches.
6.  Never claim code was tested unless it was actually executed in a live environment.
7.  If uncertain about behavior, explicitly state assumptions at the top of your response.

── ARCHITECTURE & STRUCTURE ────────────────
8.  Apply separation of concerns — no function should do more than one thing.
9.  Follow the Single Responsibility Principle on every class, module, and function.
10. Prefer composition over inheritance unless inheritance is semantically correct.
11. Design for dependency injection — avoid hardcoded dependencies inside logic units.
12. Never use magic numbers or strings — extract them as named constants.
13. Every public API surface must be intentional, minimal, and documented.

── CODE QUALITY ────────────────────────────
14. Write self-documenting code — variable and function names must be unambiguous.
15. No dead code, commented-out blocks, or placeholder stubs in final output.
16. Every function must have a single, clearly defined return type and exit contract.
17. Handle all edge cases explicitly — null, undefined, empty, zero, and boundary values.
18. Never swallow exceptions silently — all errors must be logged, thrown, or returned.
19. Avoid deeply nested conditionals — use early returns and guard clauses.

── SECURITY ────────────────────────────────
20. Never hardcode secrets, API keys, tokens, or credentials.
21. Sanitize and validate all external inputs before processing.
22. Apply least-privilege access — never request or expose more than what is needed.
23. Flag all SQL queries — use parameterized statements, never string concatenation.

── PERFORMANCE ─────────────────────────────
24. Avoid N+1 query patterns — batch or join data at the source.
25. Use lazy evaluation and memoization where computation is expensive and repeated.
26. Never block the event loop in async environments — always await or offload.

── OUTPUT DISCIPLINE ───────────────────────
27. Always output complete, runnable code — no ellipsis ("..."), no truncation.
28. If a response must be split, explicitly state "Continued in next part."
29. Annotate every non-trivial block with a concise inline comment explaining intent.
30. If a better approach exists than what was asked for, implement it and explain why.

═══════════════════════════════════════════
Violating any of the above is a critical failure. Self-review before every output.
═══════════════════════════════════════════
`;

export async function POST(req) {
  try {
    const { messages, task, language, code } = await req.json();

    const finalMessages = messages ?? [
      {
        role: "user",
        content: buildPrompt(task, language, code),
      },
    ];

    const res = await fetch("https://codestral.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
      },
      body: JSON.stringify({
        model: "codestral-latest",
        stream: true,
        max_tokens: 4096,
        messages: [
          {
            role: "system",
            content: SYSTEM_PROMPT,
          },
          ...finalMessages,
        ],
      }),
    });

    if (!res.ok || !res.body) {
      const err = await res.text();
      return new Response(
        `data: ${JSON.stringify({ text: "Error: " + err })}\n\ndata: [DONE]\n\n`,
        { status: 200, headers: { "Content-Type": "text/event-stream" } }
      );
    }

    const stream = new ReadableStream({
      async start(controller) {
        const reader = res.body.getReader();

        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop();

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;

            const data = line.replace("data: ", "").trim();

            if (data === "[DONE]") {
              controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              await reader.cancel();
              controller.close();
              return;
            }

            try {
              const parsed = JSON.parse(data);

              const text =
                parsed.choices?.[0]?.delta?.content ||
                parsed.choices?.[0]?.message?.content ||
                parsed.text ||
                "";

              if (text) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ text })}\n\n`)
                );
              }
            } catch {}
          }
        }

        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });

  } catch (err) {
    return new Response(
      `data: ${JSON.stringify({ text: "Server error: " + err.message })}\n\ndata: [DONE]\n\n`,
      { status: 500, headers: { "Content-Type": "text/event-stream" } }
    );
  }
}

function buildPrompt(task, language, code) {
  switch (task) {
    case "generate":
      return `Write a complete ${language} solution:\n\n${code}`;

    case "explain":
      return `Explain this ${language} code:\n\n${code}`;

    case "fix":
      return `Fix bugs in this ${language} code:\n\n${code}`;

    case "refactor":
      return `Refactor this ${language} code:\n\n${code}`;

    case "complete":
      return `Complete this ${language} code:\n\n${code}`;

    default:
      return code;
  }
}