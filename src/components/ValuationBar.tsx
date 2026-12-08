import { sectorAverages } from "../data/sector-averages";
import "./ValuationBar.css";

export default function ValuationBar({
  industry,
  measure,
  value,
  flip,
}: {
  industry: string;
  measure: string;
  value: number;
  flip: boolean;
}) {
  // 1. Define min/max for the measure
  let min = 0;
  let max = 0;
  if (measure === "PE") {
    min = 0;
    max = 80;
    if (value > max) max = value * 1.5;
  } else if (measure === "Growth" || measure == "Profit Margin") {
    min = 0   // most companies don't hit -100%
    max = 50
    if (value > max) max = value * 1.5
    if (value < min) min = 0
  } else {
    return <div className="track">Unknown measure</div>;
  }

  // 2. Get sector zones
  const zones = sectorAverages(measure, industry) ?? { low: 0, high: 100 };
  let { low, high } = zones;
  // Clamp to min/max
  low = Math.max(min, Math.min(max, low));
  high = Math.max(min, Math.min(max, high));

  const range = max - min;
  if (range === 0) return <div className="track">Range is zero</div>;

  // 3. Percentages
  const undervaluePct = ((low - min) / range) * 100;
  const fairPct = ((high - low) / range) * 100;
  const overvaluePct = 100 - undervaluePct - fairPct;
  const markerPct = Math.min(100, Math.max(0, ((value - min) / range) * 100))
  const zoneLabels = flip
  ? { left: "Weak", mid: "Solid", right: "Excellent" }
  : { left: "Undervalued", mid: "Fair", right: "Overvalued" }

  // 4. Flip logic
  // UNUSED: const displayMarkerPct = flip ? 100 - markerPct : markerPct;
  const sectionOrder = flip
    ? [
        { cls: "ovSection",   width: undervaluePct },  // red LEFT, narrow (6.67%)
        { cls: "fairSection", width: fairPct },
        { cls: "uvSection",   width: overvaluePct },   // green RIGHT, wide (80%)
      ]
    : [
        { cls: "uvSection",   width: undervaluePct },
        { cls: "fairSection", width: fairPct },
        { cls: "ovSection",   width: overvaluePct },
      ]

  // 5. Helper for formatting value (for PE we add 'x', for Growth we add '%')
  const formatValue = (val: number) => {
    if (measure === "PE") return `${val.toFixed(1)}x`;
    return `${val.toFixed(1)}%`;
  };

  // 6. Determine if the current value is in the undervalued/fair/overvalued zone for label colour
  const currentZone = value < low ? zoneLabels.left : value > high ? zoneLabels.right : zoneLabels.mid

  return (
    <div className="valuation-bar-container">
      {/* Current value label above the arrow */}
      <div className="value-label" style={{ left: `${markerPct}%` }}>
        {formatValue(value)}
        <span className="zone-label">{currentZone}</span>
      </div>

      {/* The bar with sections and arrow */}
      <div className="track">
        {sectionOrder.map(({ cls, width }) => (
          <div
            key={cls}
            className={`section ${cls}`}
            style={{ width: `${Math.max(width, 0)}%` }}
          />
        ))}
        <div className="arrow-marker" style={{ left: `${markerPct}%` }} />
      </div>

      {/* Zone labels below the bar */}
      <div className="zone-labels">
        <span className="zone-label-text">&lt;{formatValue(low)} {zoneLabels.left}</span>
        <span className="zone-label-text">{zoneLabels.mid}</span>
        <span className="zone-label-text">&gt;{formatValue(high)} {zoneLabels.right}</span>
      </div>
    </div>
  );
}