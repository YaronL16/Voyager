/**
 * Renders a formatted money string (e.g. "₪1,234.56") with the currency
 * symbol styled in a font that actually contains the glyph, so symbols like
 * ₪ don't fall back to a mismatched system font next to the digits.
 */
export function Money({ value, className }: { value: string; className?: string }) {
  const match = value.match(/^([^\d\s]*)\s?(.*)$/);
  const symbol = match?.[1] ?? "";
  const rest = match?.[2] ?? value;
  return (
    <span className={className}>
      {symbol ? <span className="cur-symbol">{symbol}</span> : null}
      {rest}
    </span>
  );
}
