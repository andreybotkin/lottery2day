/** Places for digits, as printed on a ticket. A space is a place that is still open. */
export function Slots({ digits, next = -1 }: { digits: string; next?: number }) {
  return (
    <span aria-hidden className="flex gap-1 sm:gap-1.5">
      {[...digits].map((digit, index) => (
        <span key={index} className="slot" data-next={index === next}>
          {digit !== " " && (
            <span key={digit} className="roll">
              {digit}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
