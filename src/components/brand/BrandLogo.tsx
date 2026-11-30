interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  /** For surfaces that remain dark in both themes (such as the public footer). */
  onDark?: boolean;
}

/** Locally hosted UPD identity; theme variants share a single accessible name. */
export function BrandLogo({ className = "", compact = false, onDark = false }: BrandLogoProps) {
  const light = compact ? "upd-mark-2d-green.png" : "upd-logo-3d.png";
  const dark = compact ? "upd-mark-2d-white.png" : "upd-logo-3d-light.png";
  const imageClass = compact ? "size-8 object-contain" : "h-auto w-[184px] max-w-full object-contain";

  return (
    <span role="img" aria-label="UPD AI" className={`inline-flex shrink-0 items-center ${className}`}>
      {onDark ? (
        <img src={`/assets/brand/${dark}`} alt="" className={imageClass} />
      ) : (
        <>
          <img src={`/assets/brand/${light}`} alt="" className={`${imageClass} dark:hidden`} />
          <img src={`/assets/brand/${dark}`} alt="" className={`${imageClass} hidden dark:block`} />
        </>
      )}
    </span>
  );
}
