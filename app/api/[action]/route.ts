import {
  cancelTurn, deviceId, finishTurn, freezeEvent, isStaff, joinQueue, leaveQueue, markGiftSeen,
  passWithCookie, registerGuest, setEventDate, signInStaff, snapshot, startTurn, UserError,
} from "../../../lib/carnival-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const response = (data: unknown, status = 200, cookie?: string) => Response.json(data, { status, headers: {
  "Cache-Control": "no-store",
  ...(cookie ? {"Set-Cookie": cookie} : {}),
}});

/** The public origin, as seen by the browser (App Hosting sits behind a proxy). */
function publicOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host") || url.host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export async function GET(request: Request, context: { params: Promise<{action: string}> }) {
  if ((await context.params).action !== "status") return response({ error: "Not found." }, 404);
  try {
    return response(await snapshot(request));
  } catch (error) {
    console.error("Carnival status failed", error);
    return response({ error: "Could not reach the event. Try again." }, 500);
  }
}

export async function POST(request: Request, context: { params: Promise<{action: string}> }) {
  const origin = request.headers.get("origin");
  if (origin && origin !== publicOrigin(request)) return response({ error: "Open the original event link." }, 403);
  try {
    const { action } = await context.params;
    const data = await request.json() as Record<string, unknown>;
    const id = deviceId(request);
    if (action === "register") {
      const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/gu, " ") : "";
      if (!name || name.length > 40 || /[\u0000-\u001f\u007f]/u.test(name)) throw new UserError("Enter a display name up to 40 characters.");
      const created = await registerGuest(id, name);
      return created ? response({ ok: true }, 201, passWithCookie(request, created)) : response({ ok: true });
    }
    if (action === "staff-login") return response({ ok: true }, 200, passWithCookie(request, await signInStaff(data.code), true));
    if (action === "staff-logout") return response({ ok: true }, 200, "carnival_staff=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
    if (["join", "leave", "gift-seen"].includes(action)) {
      if (!id) throw new UserError("Register before taking a turn.", 401);
      if (action === "join") await joinQueue(id, data.station);
      if (action === "leave") await leaveQueue(id);
      if (action === "gift-seen") return response({ ok: true, show: await markGiftSeen(id, data.station) });
      return response({ ok: true });
    }
    if (!await isStaff(request)) return response({ error: "Staff access is required." }, 403);
    if (action === "event") {
      const date = data.date;
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date) throw new UserError("Enter the event date.");
      await setEventDate(date);
    } else if (action === "freeze") {
      await freezeEvent();
    } else {
      const turn = data.turn;
      if (typeof turn !== "number" || !Number.isSafeInteger(turn) || turn < 1) throw new UserError("Select a guest turn.");
      if (action === "start") await startTurn(turn);
      else if (action === "complete") await finishTurn(turn, data.score);
      else if (action === "cancel") await cancelTurn(turn);
      else return response({ error: "Not found." }, 404);
    }
    return response({ ok: true });
  } catch (error) {
    if (error instanceof UserError) return response({ error: error.message }, error.status);
    if (error instanceof SyntaxError) return response({ error: "Invalid request." }, 400);
    console.error("Carnival action failed", error);
    return response({ error: "The request could not be saved. Try again." }, 500);
  }
}
