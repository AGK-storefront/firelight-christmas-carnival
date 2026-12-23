"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { findStation, type StationId } from "../lib/carnival";

type QR = { addData: (text: string) => void; make: () => void; getModuleCount: () => number; isDark: (row: number, column: number) => boolean };
const libraries = new Map<string, Promise<void>>();
function load(path: string) {
  const previous = libraries.get(path);
  if (previous) return previous;
  const reading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/vendor/" + path;
    script.onload = () => resolve();
    script.onerror = () => { libraries.delete(path); script.remove(); reject(new Error("Could not load QR tools.")); };
    document.head.appendChild(script);
  });
  libraries.set(path, reading);
  return reading;
}

function globals() {
  return window as unknown as {
    qrcode: (version: number, correction: string) => QR;
    jsQR: (data: Uint8ClampedArray, width: number, height: number) => {data: string} | null;
  };
}

export function SignQR({ url }: { url: string }) {
  const [graphic, setGraphic] = useState<{ path: string; width: number } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    load("qrcode.js").then(() => {
      if (!active) return;
      const qr = globals().qrcode(0, "M");
      qr.addData(url);
      qr.make();
      const width = qr.getModuleCount();
      const marks = [];
      for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) if (qr.isDark(y, x)) marks.push(`M${x} ${y}h1v1h-1z`);
      setGraphic({ path: marks.join(""), width });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [url]);
  if (!graphic) return <p>{failed ? "QR generation failed. Reload and try again." : "Preparing QR…"}</p>;
  return <svg className="sign-qr" viewBox={`-4 -4 ${graphic.width + 8} ${graphic.width + 8}`} role="img" aria-label="Scannable QR sign" shapeRendering="crispEdges"><path fill="#13281f" d={graphic.path}/></svg>;
}

export function Scanner({ onRead, onClose }: { onRead: (station: StationId) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ onRead, onClose });
  useEffect(() => { callbacks.current = { onRead, onClose }; }, [onRead, onClose]);
  const [message, setMessage] = useState("Allow camera access, then point at a printed station sign.");
  useEffect(() => {
    let disposed = false, frame = 0, stream: MediaStream | undefined;
    let last = 0;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable. Scan the sign with your phone’s camera app.");
      await load("jsQR.js");
      if (disposed) return;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
      if (disposed) { stream.getTracks().forEach(track => track.stop()); return; }
      const camera = video.current;
      if (!camera) return;
      camera.srcObject = stream;
      await camera.play();
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Camera unavailable. Use your phone’s camera app.");
      function tick(time: number) {
        if (disposed || !camera || !context) return;
        if (time - last > 140 && camera.videoWidth) {
          last = time;
          canvas.width = 480;
          canvas.height = Math.round(camera.videoHeight * 480 / camera.videoWidth);
          context.drawImage(camera, 0, 0, canvas.width, canvas.height);
          const data = context.getImageData(0, 0, canvas.width, canvas.height);
          const result = globals().jsQR(data.data, data.width, data.height);
          if (result) {
            try {
              const url = new URL(result.data);
              const station = findStation(url.searchParams.get("play"));
              if (url.origin !== location.origin || !station) throw new Error();
              callbacks.current.onRead(station.id);
              return;
            } catch { setMessage("That QR isn’t a sign for this carnival. Try the sign at your station."); }
          }
        }
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    start().catch((error: Error) => { if (!disposed) setMessage(error.name === "NotAllowedError" ? "Camera access was declined. Scan with your phone’s camera app and open the link." : (error.message || "Camera unavailable.")); });
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") callbacks.current.onClose(); };
    document.addEventListener("keydown", escape);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track => track.stop());
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="scan-title">
    <button autoFocus className="icon-button close" aria-label="Close scanner" onClick={onClose}><X size={22}/></button>
    <span className="feature-icon"><Camera size={23}/></span>
    <h2 id="scan-title">Scan a station</h2><p>{message}</p>
    <div className="camera"><video ref={video} playsInline muted autoPlay/><div className="camera-guide"/></div>
  </section></div>;
}
