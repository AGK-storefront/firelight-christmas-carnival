export const stations = [
  { id: "bethlehem", name: "The Bethlehem Mystery", short: "Bethlehem", verse: "Luke 2:11", detail: "Solve three clues and open the mystery chest.", icon: "chest", scored: false },
  { id: "star", name: "The Three Gifts", short: "Basketball", verse: "Matthew 2:1–12", detail: "Take five shots and follow the wise men’s journey.", icon: "star", scored: true },
  { id: "67", name: "The 67 Challenge", short: "67 Challenge", verse: "Isaiah 9:6–7", detail: "How many alternating hand raises can you do in 9 seconds?", icon: "timer", scored: true },
] as const;

export type StationId = typeof stations[number]["id"];
export type Station = typeof stations[number];
export type TurnState = "waiting" | "playing" | "done" | "cancelled";
export type Turn = { id: number; station: StationId; state: TurnState; position: number; name?: string; score?: number };
export type Collection = { station: StationId; gift_seen: number; best: number | null };
export type Guest = { name: string };
export type BoardRow = { rank: number; name: string; score: number };
export type Snapshot = {
  guest: Guest | null;
  crew: boolean;
  closed: boolean;
  date: string;
  turns: Turn[];
  collection: Collection[];
  staffQueue: Turn[];
  leaders: { star: BoardRow[]; "67": BoardRow[] };
};

export function findStation(id: unknown) {
  return stations.find(station => station.id === id);
}
