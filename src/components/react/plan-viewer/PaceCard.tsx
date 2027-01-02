export interface PaceCardProps {
  label: string;
  pace: string;
  unit: string;
  secondary?: string;
  color: string;
  note?: string;
}

export default function PaceCard({
  label,
  pace,
  unit,
  secondary,
  color,
  note,
}: PaceCardProps) {
  return (
    <div className="pv-pace-card">
      <div className="pv-pace-info">
        <span className="pv-pace-name">{label}</span>
        {note && <span className="pv-pace-note">{note}</span>}
      </div>
      <div className="pv-pace-right">
        <div className="pv-pace-val" style={{ color }}>
          {pace}
        </div>
        <div className="pv-pace-unit-label">{unit}</div>
        {secondary && <div className="pv-pace-secondary">{secondary}</div>}
      </div>
    </div>
  );
}
