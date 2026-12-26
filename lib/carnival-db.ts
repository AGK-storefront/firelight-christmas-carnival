import { timingSafeEqual } from "node:crypto";
import { FieldPath, FieldValue, type DocumentData, type Transaction } from "firebase-admin/firestore";
import { firestore } from "./firestore";
import { findStation, stations, type BoardRow, type Collection, type Snapshot, type StationId, type Turn } from "./carnival";

/*
 * Firestore layout
 *
 *   meta/event      One small document holding everything that every poll needs:
 *                   event settings, the live queues and the leaderboards. Each
 *                   status poll costs two document reads (this + the guest).
 *                   Every queue change runs in a transaction on this document,
 *                   which serialises them and enforces the queue rules.
 *   guests/{id}     Name and Mini Jesus collection for one player pass.
 *   turns/{id}      Permanent record of every turn, including finished and
 *                   cancelled ones (numeric IDs, in order of joining).
 */

type ActiveTurn = { guest: string; name: string; station: StationId; state: "waiting" | "playing" };
type LeaderEntry = { name: string; score: number };
type EventDoc = {
  date: string;
  forcedClosed: boolean;
  nextTurn: number;
  active: Record<string, ActiveTurn>;
  leaders: Partial<Record<"star" | "67", Record<string, LeaderEntry>>>;
};
type GuestDoc = { name: string; collection?: Partial<Record<StationId, { giftSeen: boolean }>> };
type TurnDoc = { id: number; guest: string; name: string; station: StationId; state: string; score: number | null };

const db = () => firestore();
const eventRef = () => db().collection("meta").doc("event");
const guestRef = (id: string) => db().collection("guests").doc(id);
const turnRef = (id: number) => db().collection("turns").doc(String(id));

export class UserError extends Error {
  constructor(message: string, public status = 422) { super(message); }
}

function readEvent(data: DocumentData | undefined): EventDoc {
  return {
    date: typeof data?.date === "string" ? data.date : "",
    forcedClosed: data?.forcedClosed === true,
    nextTurn: typeof data?.nextTurn === "number" ? data.nextTurn : 1,
    active: data?.active ?? {},
    leaders: data?.leaders ?? {},
  };
}

/** Games close at 9:55 PM Malaysia time on the event date, or when staff freeze them. */
function isClosed(event: EventDoc) {
  return event.forcedClosed || Boolean(event.date && Date.now() >= Date.parse(`${event.date}T21:55:00+08:00`));
}

function activeList(event: EventDoc) {
  return Object.entries(event.active).map(([id, turn]) => ({ id: Number(id), ...turn })).sort((a, b) => a.id - b.id);
}

function queuePosition(event: EventDoc, turnId: number, station: StationId) {
  return activeList(event).filter(t => t.station === station && t.state === "waiting" && t.id <= turnId).length;
}

// ---------------------------------------------------------------- cookies & staff

function cookies(request: Request) {
  return Object.fromEntries((request.headers.get("cookie") || "").split(";").filter(Boolean).map(value => {
    const [name, ...rest] = value.trim().split("=");
    return [name, rest.join("=")];
  }));
}

function isHttps(request: Request) {
  // App Hosting terminates TLS at the load balancer and forwards the original scheme.
  const forwarded = request.headers.get("x-forwarded-proto");
  return (forwarded ? forwarded.split(",")[0].trim() : new URL(request.url).protocol.replace(":", "")) === "https";
}

export function passWithCookie(request: Request, token: string, crew = false) {
  const secure = isHttps(request) ? "; Secure" : "";
  return `${crew ? "carnival_staff" : "carnival_pass"}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${crew ? 64800 : 2592000}${secure}`;
}

export function deviceId(request: Request) {
  const pass = cookies(request).carnival_pass;
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pass || "") ? pass : null;
}

function equal(left: string, right: string) {
  const a = new TextEncoder().encode(left), b = new TextEncoder().encode(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

const staffCode = () => process.env.STAFF_ACCESS_CODE;

async function staffSignature(expires: string) {
  const code = staffCode();
  if (!code) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`staff:${expires}`)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function signInStaff(input: unknown) {
  const code = staffCode();
  if (!code) throw new UserError("The organizer needs to set a staff access code.", 503);
  if (typeof input !== "string" || !equal(code, input.trim())) throw new UserError("That staff access code did not match.", 403);
  const expires = String(Date.now() + 64800000);
  return `${expires}.${await staffSignature(expires)}`;
}

export async function isStaff(request: Request) {
  const [expires, signature] = (cookies(request).carnival_staff || "").split(".");
  if (!/^\d{13}$/.test(expires) || Number(expires) < Date.now() || !/^[a-f0-9]{64}$/.test(signature || "")) return false;
  const actual = await staffSignature(expires);
  return actual !== null && equal(actual, signature);
}

// ---------------------------------------------------------------- reads

function board(entries: Record<string, LeaderEntry> | undefined): BoardRow[] {
  const rows = Object.entries(entries ?? {}).map(([guest, row]) => ({ guest, ...row }));
  rows.sort((a, b) => b.score - a.score
    || a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    || a.guest.localeCompare(b.guest));
  return rows.map(row => ({ rank: 1 + rows.filter(other => other.score > row.score).length, name: row.name, score: row.score }));
}

export async function snapshot(request: Request): Promise<Snapshot> {
  const id = deviceId(request);
  const crew = await isStaff(request);
  const [eventSnap, guestSnap] = await db().getAll(eventRef(), ...(id ? [guestRef(id)] : []));
  const event = readEvent(eventSnap.data());
  const guest = guestSnap?.exists ? guestSnap.data() as GuestDoc : null;
  const active = activeList(event);

  const turns: Turn[] = guest
    ? active.filter(t => t.guest === id).map(t => ({ id: t.id, station: t.station, state: t.state, position: queuePosition(event, t.id, t.station) }))
    : [];
  const collection: Collection[] = guest
    ? stations.filter(s => guest.collection?.[s.id]).map(s => ({
      station: s.id,
      gift_seen: guest.collection?.[s.id]?.giftSeen ? 1 : 0,
      best: s.scored ? event.leaders[s.id as "star" | "67"]?.[id!]?.score ?? null : null,
    }))
    : [];
  const staffQueue: Turn[] = crew
    ? active.map(t => ({ id: t.id, station: t.station, state: t.state, name: t.name, position: queuePosition(event, t.id, t.station) }))
    : [];

  return {
    guest: guest ? { name: guest.name } : null,
    crew,
    closed: isClosed(event),
    date: event.date,
    turns,
    collection,
    staffQueue,
    leaders: { star: board(event.leaders.star), "67": board(event.leaders["67"]) },
  };
}

// ---------------------------------------------------------------- guest actions

/** Returns a new pass ID, or null when the browser already holds a valid pass. */
export async function registerGuest(existing: string | null, name: string) {
  if (existing && (await guestRef(existing).get()).exists) return null;
  const id = crypto.randomUUID();
  await guestRef(id).create({ name, collection: {}, createdAt: FieldValue.serverTimestamp() });
  return id;
}

async function loadEvent(tx: Transaction) {
  return readEvent((await tx.get(eventRef())).data());
}

export async function joinQueue(id: string, input: unknown) {
  const station = findStation(input);
  if (!station) throw new UserError("Scan one of the carnival station signs.");
  await db().runTransaction(async tx => {
    const event = await loadEvent(tx);
    const guestSnap = await tx.get(guestRef(id));
    if (!guestSnap.exists) throw new UserError("Register before taking a turn.", 401);
    const guest = guestSnap.data() as GuestDoc;
    if (isClosed(event)) throw new UserError("The games are closed.", 409);
    const current = activeList(event).find(t => t.guest === id);
    if (current?.station === station.id) return;
    if (current) throw new UserError("You already have a turn. Leave that queue before joining a different one.", 409);
    if (station.id === "bethlehem" && guest.collection?.bethlehem) {
      throw new UserError("You’ve already completed Bethlehem. Try one of the other stations.", 409);
    }
    const turnId = event.nextTurn;
    const turn: ActiveTurn = { guest: id, name: guest.name, station: station.id, state: "waiting" };
    tx.set(eventRef(), { nextTurn: turnId + 1, active: { ...event.active, [turnId]: turn } }, { merge: true });
    tx.create(turnRef(turnId), { id: turnId, ...turn, score: null, createdAt: FieldValue.serverTimestamp() });
  });
}

export async function leaveQueue(id: string) {
  await db().runTransaction(async tx => {
    const event = await loadEvent(tx);
    const leaving = activeList(event).filter(t => t.guest === id && t.state === "waiting");
    if (!leaving.length) return;
    const active = { ...event.active };
    for (const t of leaving) {
      delete active[t.id];
      tx.update(turnRef(t.id), { state: "cancelled", updatedAt: FieldValue.serverTimestamp() });
    }
    tx.update(eventRef(), { active });
  });
}

/** Marks the reminder for a collected gift as shown. Returns true only the first time. */
export async function markGiftSeen(id: string, input: unknown) {
  const station = findStation(input);
  if (!station) throw new UserError("Unknown station.");
  return db().runTransaction(async tx => {
    const snap = await tx.get(guestRef(id));
    const entry = (snap.data() as GuestDoc | undefined)?.collection?.[station.id];
    if (!entry || entry.giftSeen) return false;
    tx.update(snap.ref, new FieldPath("collection", station.id, "giftSeen"), true);
    return true;
  });
}

// ---------------------------------------------------------------- staff actions

export async function setEventDate(date: string) {
  await eventRef().set({ date }, { merge: true });
}

export async function freezeEvent() {
  await eventRef().set({ forcedClosed: true }, { merge: true });
}

export async function startTurn(turnId: number) {
  await db().runTransaction(async tx => {
    const event = await loadEvent(tx);
    const turn = event.active[turnId];
    if (turn?.state === "playing") return;
    const active = activeList(event);
    const firstWaiting = active.find(t => turn && t.station === turn.station && t.state === "waiting");
    const stationBusy = active.some(t => turn && t.station === turn.station && t.state === "playing");
    if (!turn || isClosed(event) || stationBusy || firstWaiting?.id !== turnId) {
      throw new UserError("Start the first waiting guest after the current turn ends. Check that games are open.", 409);
    }
    tx.update(eventRef(), { active: { ...event.active, [turnId]: { ...turn, state: "playing" } } });
    tx.update(turnRef(turnId), { state: "playing", updatedAt: FieldValue.serverTimestamp() });
  });
}

export async function finishTurn(turnId: number, input: unknown) {
  await db().runTransaction(async tx => {
    const turnSnap = await tx.get(turnRef(turnId));
    const record = turnSnap.data() as TurnDoc | undefined;
    const station = findStation(record?.station);
    if (!record || !station) throw new UserError("This turn was not found.", 404);
    const score = station.scored ? input : null;
    if (station.scored && (typeof score !== "number" || !Number.isSafeInteger(score) || score < 0 || (station.id === "67" && score > 216) || (station.id === "star" && (score > 100 || score === 5 || score % 5 !== 0)))) {
      throw new UserError(station.id === "star" ? "Enter a valid basketball total from five shots, from 0 to 100." : "Enter a whole number from 0 to 216 for the 67 Challenge.");
    }
    if (record.state === "done" && record.score === score) return;

    const event = await loadEvent(tx);
    const guestSnap = await tx.get(guestRef(record.guest));
    const live = event.active[turnId];
    if (!live || live.state !== "playing" || isClosed(event)) {
      throw new UserError("This turn is already closed, or the scoreboard has been frozen.", 409);
    }

    const active = { ...event.active };
    delete active[turnId];
    const update: Record<string, unknown> = { active };
    if (station.scored && typeof score === "number") {
      const key = station.id as "star" | "67";
      const table = { ...(event.leaders[key] ?? {}) };
      const best = table[record.guest]?.score;
      if (best === undefined || score > best) table[record.guest] = { name: record.name, score };
      update.leaders = { ...event.leaders, [key]: table };
    }
    tx.update(eventRef(), update);
    tx.update(turnRef(turnId), { state: "done", score, updatedAt: FieldValue.serverTimestamp() });
    if (guestSnap.exists && !(guestSnap.data() as GuestDoc).collection?.[station.id]) {
      tx.update(guestSnap.ref, new FieldPath("collection", station.id), { giftSeen: false });
    }
  });
}

export async function cancelTurn(turnId: number) {
  await db().runTransaction(async tx => {
    const event = await loadEvent(tx);
    if (!event.active[turnId]) return;
    const active = { ...event.active };
    delete active[turnId];
    tx.update(eventRef(), { active });
    tx.update(turnRef(turnId), { state: "cancelled", updatedAt: FieldValue.serverTimestamp() });
  });
}
