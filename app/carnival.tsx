"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, Check, Clock3, Gift, LockKeyhole, Monitor, Printer, Sparkle, Trophy, X } from "lucide-react";
import { findStation, stations, type Snapshot, type Station, type StationId, type Turn } from "../lib/carnival";
import { Scanner, SignQR } from "./qr";
import Challenge from "./challenge";
import Artwork from "./artwork";
import Courtyard, { stationArt } from "./courtyard";

const empty: Snapshot = { guest:null, crew:false, closed:false, date:"", turns:[], collection:[], staffQueue:[], leaders:{star:[], "67":[]} };
type View = "pass" | "leaderboard" | "projector" | "staff";

async function api<T = { show?: boolean }>(action: string, data?: object): Promise<T> {
  const response = await fetch("/api/" + action, data ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  } : { cache: "no-store" });
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error || "Could not reach the event. Try again.");
  return result;
}

function StationIcon({ station }: { station: Station }) {
  return <span className={`station-icon icon-${station.id}`} aria-hidden="true">
    {station.id === "67" ? <b>67</b> : <img src={`/pixel/${stationArt[station.id].sprite}.png`} alt=""/>}
  </span>;
}

function Features({ state, revealed }: { state: Snapshot; revealed?: StationId }) {
  return <section className="collection" aria-labelledby="collection-heading">
    <div className="section-head"><div><h2 id="collection-heading">Mini Jesus collection</h2></div>
      <span className="count">{state.collection.length} / 3</span></div>
    <div className="figurines">
      {stations.map(station => {
        const owned = state.collection.some(item => item.station === station.id);
        return <div key={station.id} className={`figurine ${owned ? "owned" : ""} ${revealed === station.id ? "just-unlocked" : ""}`}>
          <span className="figurine-art"><img src="/pixel/gift.png" alt=""/><span className="figurine-status">{owned ? <Check size={14}/> : <LockKeyhole size={12}/>}</span></span>
          <strong>{station.short}</strong><span className="small">{owned ? "Unlocked" : "Locked"}</span>
        </div>;
      })}
    </div>
    
  </section>;
}

function Leaderboards({ state, projector }: { state: Snapshot; projector: boolean }) {
  return <div className={`board-view ${projector ? "projector" : ""}`}>
    <div className="page-lead score-header">{projector && <Artwork kind="flame" className="projector-flame firelight"/>}<span className="eyebrow"><Trophy size={16}/> CHRISTMAS UNWRAPPED</span><h1>Leaderboard</h1>
      <p>{state.closed ? "Final scores · 10:00 PM prize announcements" : "Each player’s best score · top score earns a prize in each game"}</p>
    </div>
    <div className="winter-frame"><Artwork kind="scene" className="winter-scene"/></div>
    <div className="boards">{stations.filter(s => s.scored).map(station => {
      const rows = state.leaders[station.id as "star" | "67"];
      return <section className="board panel" key={station.id}>
        <div className="board-title"><StationIcon station={station}/><h2>{station.name}</h2></div>
        <div className="board-label"><span>RANK / PLAYER</span><span>SCORE</span></div>
        {rows.length === 0 && <p className="empty-board">Scores will appear after the first completed turn.</p>}
        <ol className="rank-list">{(projector ? rows.slice(0, 8) : rows).map((row, index) =>
          <li className={row.rank === 1 ? "top-rank" : ""} key={index}><span className="rank">{row.rank}</span><strong>{row.name}</strong><b>{row.score}</b></li>
        )}</ol>
        {projector && rows.length > 8 && <p className="small">Full results are available on the player leaderboard.</p>}
      </section>;
    })}</div>
    {projector && <a className="quiet-link projector-back" href="?view=leaderboard">Back to player leaderboard</a>}
  </div>;
}

function FinalScore({ station, turn, busy, onComplete }: { station: Station; turn: Turn; busy: boolean; onComplete: (turn: number, score?: number) => void }) {
  const [score, setScore] = useState("");
  const fallback = useRef<HTMLDetailsElement>(null);
  const submit = (event: FormEvent) => { event.preventDefault(); onComplete(turn.id, station.scored ? Number(score) : undefined); };
  if (station.id === "67") return <div className="score-form">
    <Challenge player={turn.name} disabled={busy} onScore={value => {
      if (fallback.current) fallback.current.open = true;
      setScore(value);
      onComplete(turn.id, Number(value));
    }}/>
    <p>Save the result after the round to complete this turn and update the leaderboard.</p>
    <details ref={fallback}>
      <summary style={{cursor:"pointer"}}>{score ? "Review score" : "Enter a score manually"}</summary>
      <form className="score-form" onSubmit={submit}>
        <label>Final score<input aria-label="Final score" type="number" inputMode="numeric" min={0} max={216} step={1} required value={score} onChange={e => setScore(e.target.value)} placeholder="0–216"/></label>
        <button className="primary" disabled={busy}>Save score and complete</button>
      </form>
    </details>
  </div>;
  return <form className="score-form" onSubmit={submit}>
    {station.scored && <label>Final score<input aria-label="Final score" type="number" inputMode="numeric" min={0} max={100} step={5} required value={score} onChange={e => setScore(e.target.value)} placeholder="0–100"/></label>}
    <button className="primary" disabled={busy}>{station.scored ? "Save score and complete" : "Complete station"}</button>
  </form>;
}

function Crew({ state, busy, run, ready, origin }: { state: Snapshot; busy: boolean; run: (action: string, data: object) => Promise<boolean>; ready: boolean; origin: string }) {
  const [code, setCode] = useState("");
  const [station, setStation] = useState<StationId>("bethlehem");
  const [settings, setSettings] = useState<"none" | "signs" | "event">("none");
  const [date, setDate] = useState("");
  const [closing, setClosing] = useState(false);
  useEffect(() => { setDate(state.date); }, [state.date]);
  const selected = findStation(station)!;
  const pending = state.staffQueue.filter(t => t.station === station && t.state === "waiting");
  const current = state.staffQueue.find(t => t.station === station && t.state === "playing");
  if (!ready) return <p className="status-line">Loading staff desk…</p>;
  if (!state.crew) return <section className="panel login">
    <span className="eyebrow"><LockKeyhole size={15}/> GAME MASTERS</span><h1>Staff desk</h1>
    <p>Enter the organizer’s access code to manage turns and scores.</p>
    <form onSubmit={e => { e.preventDefault(); void run("staff-login", {code}); }}>
      <label htmlFor="staff-code">Staff access code</label>
      <input id="staff-code" value={code} onChange={e => setCode(e.target.value)} required type="password" autoComplete="current-password"/>
      <button className="primary" disabled={busy}>Open staff desk</button>
    </form>
  </section>;
  return <div className="staff-view">
    <div className="page-lead"><span className="eyebrow"><LockKeyhole size={15}/> GAME MASTERS</span><h1>Staff desk</h1>
      <p>{state.closed ? "The leaderboards are frozen." : "Call the next guest, then confirm the result after they play."}</p>
    </div>
    <div className="staff-nav no-print">
      <Challenge/>
      <button className="secondary" onClick={() => setSettings(settings === "signs" ? "none" : "signs")}><Printer size={17}/> QR signs</button>
      <button className="secondary" onClick={() => setSettings(settings === "event" ? "none" : "event")}>Event settings</button>
      <button className="quiet-link" disabled={busy} onClick={() => void run("staff-logout", {})}>Sign out</button>
    </div>
    {settings === "signs" && <section className="panel staff-settings print-area"><div className="section-head no-print"><div><h2>Print the four QR signs</h2><p>Use the guest-accessible event URL before printing.</p></div><button className="primary" onClick={() => print()}><Printer size={17}/> Print</button></div>
      <div className="signs">{[{ name:"Entrance registration", id:"" }, ...stations].map(entry => {
        const url = origin + "/" + (entry.id ? "?play=" + entry.id : "");
        return <article className="sign" key={entry.id}>
          <Artwork kind="flame" className="sign-logo firelight"/><span className="eyebrow">CHRISTMAS UNWRAPPED</span><h3>{entry.name}</h3><SignQR url={url}/>
          <p>{entry.id ? "Scan to join the queue" : "Scan to get your game pass"}</p><small>{url}</small>
        </article>;
      })}</div>
    </section>}
    {settings === "event" && <section className="panel staff-settings">
      <h2>Event settings</h2><p>The games and scores close at 9:55 PM in Malaysia on this date.</p>
      <form className="inline-form" onSubmit={e => { e.preventDefault(); void run("event", {date}); }}>
        <label>Event date<input type="date" value={date} onChange={e => setDate(e.target.value)} required/></label>
        <button className="primary" disabled={busy}>Save date</button>
      </form>
      {!state.closed && <div className="freeze">
        {closing ? <><p>Close every queue and freeze both leaderboards now?</p><button className="danger" disabled={busy} onClick={() => void run("freeze", {})}>Confirm freeze</button> <button className="quiet-link" onClick={() => setClosing(false)}>Cancel</button></>
        : <button className="secondary" onClick={() => setClosing(true)}>Freeze games now</button>}
      </div>}
    </section>}
    <div className="tabs no-print" aria-label="Select game station">{stations.map(s => <button key={s.id} className={station === s.id ? "active" : ""} aria-pressed={station === s.id} onClick={() => setStation(s.id)}>{s.short}<span>{state.staffQueue.filter(t => t.station === s.id && t.state === "waiting").length}</span></button>)}</div>
    <div className="staff-columns no-print">
      <section className="panel turn-panel"><div className="board-title"><StationIcon station={selected}/><h2>Current turn</h2></div>
        {current ? <><h3>{current.name}</h3>
          <FinalScore key={current.id} station={selected} turn={current} busy={busy || state.closed} onComplete={(id, score) => void run("complete", {turn:id, score})}/>
          <button className="quiet-link" disabled={busy} onClick={() => void run("cancel", {turn:current.id})}>Cancel turn</button>
        </> : <p className="empty-board">{state.closed ? "Games are closed." : "Call the next guest from the queue."}</p>}
      </section>
      <section className="panel turn-panel"><div className="board-title"><Clock3 size={21}/><h2>Waiting queue</h2></div>
        {pending.length === 0 && <p className="empty-board">Guests appear here after scanning the station sign.</p>}
        <ol className="queue-list">{pending.map((turn,i) => <li key={turn.id}><span>{i+1}</span><strong>{turn.name}</strong>
          <div>{i === 0 && <button className="secondary" disabled={busy || Boolean(current) || state.closed} onClick={() => void run("start", {turn:turn.id})}>Start</button>}
          <button className="icon-button" aria-label={`Remove ${turn.name} from queue`} disabled={busy} onClick={() => void run("cancel", {turn:turn.id})}><X size={18}/></button></div>
        </li>)}</ol>
      </section>
    </div>
  </div>;
}

export default function Carnival() {
  const [state, setState] = useState(empty);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [view, setView] = useState<View>("pass");
  const [origin, setOrigin] = useState("");
  const [pending, setPending] = useState<StationId>();
  const [scan, setScan] = useState(false);
  const [gift, setGift] = useState<Station>();
  const [revealed, setRevealed] = useState<StationId>();
  const [motionPaused, setMotionPaused] = useState(false);
  const rewardDialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const lastRequest = useRef(0);
  const notified = useRef<Set<StationId>>(new Set());

  const refresh = useCallback(async () => {
    const sequence = ++lastRequest.current;
    try {
      const snapshot = await api<Snapshot>("status");
      if (sequence === lastRequest.current) { setState(snapshot); setOnline(true); setReady(true); }
    } catch { if (sequence === lastRequest.current) setOnline(false); }
  }, []);

  const run = useCallback(async (action: string, data: object) => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await api(action, data);
      await refresh();
      return true;
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Please try again."); return false; }
    finally { inFlight.current = false; setBusy(false); }
  }, [refresh]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const requested = url.searchParams.get("view");
    if (requested === "leaderboard" || requested === "projector" || requested === "staff") setView(requested);
    const station = findStation(url.searchParams.get("play"));
    if (station) {
      setPending(station.id);
      url.searchParams.delete("play");
      history.replaceState(null, "", url.href);
    }
    setOrigin(url.origin);
    void refresh();
    const interval = setInterval(() => { if (!inFlight.current && !document.hidden) void refresh(); }, 4000);
    const focus = () => { if (!inFlight.current) void refresh(); };
    window.addEventListener("focus", focus);
    return () => { clearInterval(interval); window.removeEventListener("focus", focus); };
  }, [refresh]);

  useEffect(() => {
    if (!state.guest || !pending || busy) return;
    const target = pending;
    setPending(undefined);
    void run("join", {station:target});
  }, [state.guest, pending, busy, run]);

  useEffect(() => {
    if (view !== "pass" || !state.guest || gift || scan) return;
    const unlocked = state.collection.find(item => !item.gift_seen && !notified.current.has(item.station));
    if (!unlocked) return;
    notified.current.add(unlocked.station);
    api("gift-seen", {station: unlocked.station}).then(result => {
      if (result.show) setGift(findStation(unlocked.station));
      void refresh();
    }).catch(() => { notified.current.delete(unlocked.station); });
  }, [view, state.guest, state.collection, scan, gift, refresh]);

  useEffect(() => {
    const sync = () => setMotionPaused(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    if (gift && rewardDialog.current && !rewardDialog.current.open) rewardDialog.current.showModal();
  }, [gift]);

  function dismissGift() {
    setRevealed(gift?.id);
    setGift(undefined);
  }

  const active = state.closed ? undefined : state.turns[0];
  const activeStation = findStation(active?.station);
  const pendingStation = findStation(pending);
  return <div className={`shell view-${view}${motionPaused ? " motion-paused" : ""}`}>
    <header className="header no-print"><a href="/" className="brand"><Artwork kind="flame" className="brand-flame firelight"/></a>
      <nav aria-label="Main menu"><a href="/" className={view==="pass" ? "selected" : ""}>Game pass</a><a href="?view=leaderboard" className={view==="leaderboard" || view==="projector" ? "selected" : ""}>Leaderboard</a></nav>
    </header>
    <main>
      {(!online || error) && <p className="notice" role="alert">{error || "Connection interrupted. Reconnecting to the carnival…"}</p>}
      {(view === "leaderboard" || view === "projector") && <>
        <Leaderboards state={state} projector={view === "projector"}/>
        {view === "leaderboard" && <a className="secondary screen-link" href="?view=projector"><Monitor size={18}/> Projector view</a>}
      </>}
      {view === "staff" && <Crew state={state} busy={busy} run={run} ready={ready} origin={origin}/>}
      {view === "pass" && <>
        <section className="pass-hero" aria-labelledby="welcome">
          <h1 id="welcome">Christmas<br className="mobile-title-break"/> Unwrapped</h1>
          <p className="event-subtitle">Firelight Christmas Party 2026</p>
          <Courtyard/>
          {!ready ? <p className="hero-description">Loading the carnival…</p> : state.guest ?
            <div className="pass-action">
              {state.closed ? <p className="hero-description">The games have closed. Follow the final scores and join us for the 10 PM gift exchange.</p> :
                <button className="primary gold-button scan-button" onClick={() => { setError(""); setScan(true); }}><Camera size={19}/> Scan station QR</button>}
            </div> :
            <div className="registration">
              <p>{pendingStation ? `Choose a name to join the queue for ${pendingStation.name}.` : "Get your pass to play and collect a Mini Jesus at each station."}</p>
              <form className="register" onSubmit={e => { e.preventDefault(); void run("register", {name}); }}>
                <label htmlFor="name">Your display name</label>
                <div><input id="name" name="name" value={name} onChange={e => setName(e.target.value)} maxLength={40} required autoComplete="nickname" placeholder="e.g. Merry Maker"/><button type="submit" className="primary gold-button" disabled={busy}>Get my pass</button></div>
              </form>
            </div>}
        </section>
        {active && activeStation && <section className={`queue-banner ${active.state === "playing" ? "your-turn" : ""}`} aria-live="polite">
          <span className="queue-position" aria-hidden="true">{active.state === "playing" ? "GO" : String(active.position).padStart(2, "0")}</span><div><span className="eyebrow">{active.state === "playing" ? "YOU’RE UP" : "IN THE QUEUE"}</span>
          <h2>{activeStation.name}</h2><p>{active.state === "playing" ? "Head to the game master to play." : `Position ${active.position} in the waiting line. The game master will call your name.`}</p></div>
          {active.state === "waiting" && <button className="secondary" disabled={busy} onClick={() => void run("leave", {})}>Leave queue</button>}
        </section>}
        {state.guest && !active && !state.closed && <p className="idle-queue">Ready to play, {state.guest.name}. Scan a station sign to join its queue.</p>}
        <Features state={state} revealed={revealed}/>
        <section className="stations"><div className="section-head"><div><span className="eyebrow"><Sparkle size={15}/> PLAY IN ANY ORDER</span><h2>The game stations</h2></div></div>
          <div className="station-grid">{stations.map(station => {
            const record = state.collection.find(item => item.station === station.id);
            return <article className="panel station" id={`station-${station.id}`} key={station.id}>
              <div className="station-top"><StationIcon station={station}/><span className="station-ref">{station.verse}</span></div>
              <h3>{station.name}</h3><p>{station.detail}</p>
              <div className="station-foot">{record ? <span className="done"><Check size={15}/> Completed</span> : <span>{station.scored ? "Leaderboard game" : "One play per guest"}</span>}{record?.best != null && <b>Best {record.best}</b>}</div>
            </article>;
          })}</div>
        </section>
      </>}
    </main>
    <footer className="footer no-print"><span><Sparkle size={15}/> Christmas Unwrapped</span><a href="?view=staff"><LockKeyhole size={15}/> Staff desk</a></footer>
    {scan && <Scanner onRead={station => { setScan(false); setPending(station); }} onClose={() => setScan(false)}/>}
    {gift && <dialog ref={rewardDialog} className="modal gift-modal" aria-labelledby="gift-title" onCancel={dismissGift}>
      <img src="/pixel/gift.png" alt="Mini Jesus figurine"/><span className="eyebrow"><Gift size={16}/> {gift.name}</span>
      <h2 id="gift-title">Collect your Mini Jesus!</h2><p>Show this screen to the game master and pick up your figurine before you leave the station.</p>
      <button autoFocus className="primary" onClick={dismissGift}>Got it</button>
    </dialog>}
  </div>;
}
