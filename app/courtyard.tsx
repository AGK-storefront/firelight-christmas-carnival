import Artwork from "./artwork";
import { stations } from "../lib/carnival";

export const stationArt = {
  bethlehem: { sprite: "baby", label: <>The Bethlehem<br/>Mystery</> },
  star: { sprite: "star", label: <>The Three<br/>Gifts</> },
  "67": { sprite: "67", label: <>The 67<br/>Challenge</> },
} as const;

export default function Courtyard() {
  return <section className="courtyard" aria-label="Mega Subang CMC courtyard">
    <Artwork kind="church" className="church"/>
    <i className="walker" aria-hidden="true"/>
    {stations.map(station => {
      const art = stationArt[station.id];
      return <a className={`booth booth-${art.sprite}`} key={station.id} href={`#station-${station.id}`}>
        {station.id === "67" ?
          <div className="hands" aria-hidden="true"><img src="/pixel/hand.png" alt=""/><b>67</b><img src="/pixel/hand.png" alt=""/></div> :
          <img className="booth-sprite" src={`/pixel/${art.sprite}.png`} alt=""/>}
        {station.id === "star" && <i className="glint" aria-hidden="true"/>}
        <img className="stall" src={`/pixel/booth-${art.sprite}.png`} alt=""/>
        <span>{art.label}</span>
      </a>;
    })}
  </section>;
}
