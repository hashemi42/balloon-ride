import { EVENTS } from "@/lib/track";

/**
 * Counts test events by writing one log line each. On Vercel, read them under
 * Logs and filter by "balloon:". Swap in a real analytics tool later.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 100) return new Response(null, { status: 413 });
  let event: unknown;
  try {
    event = (JSON.parse(raw) as { event?: unknown } | null)?.event;
  } catch {
    return new Response(null, { status: 400 });
  }
  const known = EVENTS.find((name) => name === event);
  if (!known) return new Response(null, { status: 400 });
  console.log(`balloon:${known}`);
  return new Response(null, { status: 204 });
}
