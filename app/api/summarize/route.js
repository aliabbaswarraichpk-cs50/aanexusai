import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import { summarizeMessages, saveMemorySummary } from "@/lib/memory";

export async function POST(req) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { messages, conversationId } = await req.json();
  if (!messages?.length || !conversationId) {
    return new Response("Missing messages or conversationId", { status: 400 });
  }

  const summary = await summarizeMessages(messages);
  const serviceClient = createServiceClient();
  await saveMemorySummary(serviceClient, user.id, conversationId, summary, messages.length);

  return Response.json({ summary });
}