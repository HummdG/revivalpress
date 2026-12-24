/**
 * The original Revival Press logo from the Framer site: the hexagon, in the
 * favicon's orange (#EA6B2B),
 * turning clockwise once every 3 seconds without stopping (as there), beside
 * the outlined wordmark.
 *
 * The wordmark is drawn as a mask in the current text colour, so it suits
 * the light header; wordmark-mask.png is the Framer wordmark.png with its
 * white background made transparent.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg
        viewBox="40 40 140 140"
        aria-hidden="true"
        className="rp-logo-hexagon h-10 w-10 lg:h-12 lg:w-12 shrink-0"
      >
        <path
          fill="#EA6B2B"
          d="M105 42.8867C108.094 41.1004 111.906 41.1004 115 42.8868L165.622 72.1133C168.716 73.8996 170.622 77.2008 170.622 80.7735V139.227C170.622 142.799 168.716 146.1 165.622 147.887L115 177.113C111.906 178.9 108.094 178.9 105 177.113L54.3782 147.887C51.2842 146.1 49.3782 142.799 49.3782 139.226V80.7735C49.3782 77.2008 51.2842 73.8996 54.3782 72.1132L105 42.8867Z"
        />
      </svg>
      <span
        aria-hidden="true"
        className="block h-[27px] w-[184px] max-[359px]:h-[24px] max-[359px]:w-[164px] lg:h-[36px] lg:w-[245px] bg-foreground"
        style={{
          maskImage: "url(/images/wordmark-mask.png)",
          WebkitMaskImage: "url(/images/wordmark-mask.png)",
          maskSize: "contain",
          WebkitMaskSize: "contain",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
        }}
      />
    </span>
  );
}
