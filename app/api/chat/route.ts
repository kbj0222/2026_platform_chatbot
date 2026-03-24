import { NextRequest } from "next/server";

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json();

    const response = await fetch("http://10.235.62.173:18789/v1/responses", {
      method: "POST",
      headers: {
        Authorization:
          "Bearer 5ececa4c09131fdd1864500415e29766cabe7d944c51ad6e",
        "Content-Type": "application/json",
        "x-openclaw-agent-id": "main",
        "x-openclaw-session-key": "demo",
      },
      body: JSON.stringify({
        model: "openclaw:main",
        input: message,
        stream: true,
      }),
    });

    if (!response.ok || !response.body) {
      const errText = await response.text();
      return new Response(
        JSON.stringify({ error: `API error ${response.status}: ${errText}` }),
        { status: 502, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(response.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
