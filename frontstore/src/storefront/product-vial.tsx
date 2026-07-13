import vialTemplate from "@/assets/vial-template.png";
import type { Product } from "@/lib/products";

// Shows a product's image. If a real photo is uploaded (product.image) it is used
// as-is. Otherwise we stamp the product's name + first dose onto the blank
// Trusted-pep vial template (the same template the named vials were made from),
// via an SVG text overlay so it scales and aligns precisely. Template is 1024x1024,
// so the overlay viewBox maps 1:1 to the template's pixels.
export function ProductVial({
  product,
  selectedDose,
  className = "",
}: {
  product: Pick<Product, "name" | "image" | "variants">;
  /** Override the dose shown on the vial (e.g. the dosage the customer selected). */
  selectedDose?: string;
  className?: string;
}) {
  if (product.image) {
    return <img src={product.image} alt={product.name} className={className} />;
  }

  const name = product.name.toUpperCase();
  const n = name.length;
  // Shrink the name to fit the label width (~345 viewBox units) so long names
  // never overflow the vial.
  const baseFs = n <= 4 ? 100 : n <= 7 ? 76 : n <= 11 ? 58 : 46;
  const fontSize = Math.min(baseFs, Math.round(345 / (n * 0.62)));

  const rawDose = selectedDose ?? product.variants?.[0]?.label ?? "";
  const doseMatch = rawDose.match(/(\d+)\s*mg/i);
  const doseNum = doseMatch ? doseMatch[1] : "";

  return (
    <div className={`relative ${className}`} role="img" aria-label={product.name}>
      <img src={vialTemplate} alt="" className="h-full w-full object-contain" />
      <svg
        viewBox="0 0 1024 1024"
        preserveAspectRatio="xMidYMid meet"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* Product name: centered on the blank green label, below the logo */}
        <text
          x="512"
          y="598"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="Inter, system-ui, sans-serif"
          fontWeight="800"
          fontSize={fontSize}
          fill="#141414"
        >
          {name}
        </text>
        {/* Dose badge: a gold disc with the number + MG, matching the hero vial */}
        {doseNum && (
          <>
            <circle cx="512" cy="734" r="86" fill="#a9842f" />
            <text
              x="512"
              y="716"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="Inter, system-ui, sans-serif"
              fontWeight="800"
              fontSize={doseNum.length >= 3 ? 60 : 80}
              fill="#fdf3df"
            >
              {doseNum}
            </text>
            <text
              x="512"
              y="766"
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="Inter, system-ui, sans-serif"
              fontWeight="700"
              fontSize="32"
              letterSpacing="3"
              fill="#fdf3df"
            >
              MG
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
