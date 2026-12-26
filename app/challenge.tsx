"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

type Props = { player?: string; disabled?: boolean; onScore?: (score: string) => void };

export default function Challenge({ player, disabled, onScore }: Props) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!open) return;
    const modal = dialog.current!;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.showModal();
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      const { type, score } = event.data ?? {};
      if (type === "challenge-close") setOpen(false);
      if (type === "challenge-result" && onScore && !disabled &&
          Number.isInteger(score) && score >= 0 && score <= 216) {
        onScore(String(score));
        setOpen(false);
      }
    }
    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      modal.close();
      document.body.style.overflow = scroll;
    };
  }, [open, onScore, disabled]);
  return <>
    <button type="button" className={onScore ? "primary gold-button" : "secondary"}
      disabled={disabled} onClick={() => setOpen(true)}>
      <Camera size={18}/> {onScore ? "Play 67 Challenge" : "Practice 67"}
    </button>
    {open && <dialog ref={dialog} className="challenge-dialog" aria-label="67 Challenge"
      onCancel={() => setOpen(false)}>
      <div className="challenge-bar">
        <strong>{onScore ? "Playing · " + (player || "Current guest") : "Practice · No score saved"}</strong>
        <button type="button" className="secondary" onClick={() => setOpen(false)}><X size={16}/> Staff desk</button>
      </div>
      <iframe title="The 67 Challenge" ref={frame} allow="camera 'self'"
        src={onScore ? "/challenge/play.html?turn=1" : "/challenge/play.html"} />
    </dialog>}
  </>;
}
