"use client";
import { useEffect, useRef } from "react";
import { mountArtwork } from "./firelight-art";

const art = {
  flame: [38, 58, "Firelight"],
  church: [150, 88, "Mega Subang church with its orange cross, teal windows and covered side entrance"],
  scene: [360, 116, "Mary, Joseph and baby Jesus in the manger, with three wise men beside Mega Subang church in falling snow"],
} as const;

export default function Artwork({ kind, className }: { kind: keyof typeof art; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) return mountArtwork(canvas.current, kind);
  }, [kind]);
  const [width, height, label] = art[kind];
  return <canvas ref={canvas} className={className} width={width} height={height} role="img" aria-label={label}/>;
}
