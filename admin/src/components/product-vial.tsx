import vialTemplate from "../assets/vial-template.png";

export function ProductVial({ name, dose, className = "" }: { name: string; dose?: string; className?: string }) {
  const upper = name.toUpperCase();
  const n = upper.length;
  const baseFs = n <= 4 ? 100 : n <= 7 ? 76 : n <= 11 ? 58 : 46;
  const fontSize = Math.min(baseFs, Math.round(345 / (n * 0.62)));
  const doseMatch = (dose ?? "").match(/(\d+)\s*mg/i);
  const doseNum = doseMatch ? doseMatch[1] : "";
  return (
    <div className={`relative ${className}`} role="img" aria-label={name}>
      <img src={vialTemplate} alt="" className="h-full w-full object-contain" />
      <svg viewBox="0 0 1024 1024" preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 h-full w-full">
        <text x="512" y="598" textAnchor="middle" dominantBaseline="central" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize={fontSize} fill="#141414">{upper}</text>
        {doseNum && (
          <>
            <circle cx="512" cy="734" r="86" fill="#a9842f" />
            <text x="512" y="716" textAnchor="middle" dominantBaseline="central" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize={doseNum.length >= 3 ? 60 : 80} fill="#fdf3df">{doseNum}</text>
            <text x="512" y="766" textAnchor="middle" dominantBaseline="central" fontFamily="Inter, system-ui, sans-serif" fontWeight="700" fontSize="32" letterSpacing="3" fill="#fdf3df">MG</text>
          </>
        )}
      </svg>
    </div>
  );
}
