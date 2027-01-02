import { useState, useRef, useEffect, useCallback, CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { getImageUrl, getSrcSet, type ImageSize } from '@/lib/cloudinary';

// ─── Props ────────────────────────────────────────────────────────────────────

interface OptimizedImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> {
  /**
   * Either a Cloudinary public_id ("properties/villa-001")
   * OR a legacy full URL ("https://xxx.supabase.co/..." or any https URL).
   */
  src: string;
  alt: string;
  /** Preset size — controls Cloudinary transformation applied */
  size?: ImageSize;
  /** Load at once instead of waiting for the image to come near the screen (e.g. the full-screen viewer). */
  eager?: boolean;
  /**
   * The main image of the page (LCP): loaded at once with a high priority and never faded in.
   * One per page: first photo of the property gallery, first catalogue card.
   */
  priority?: boolean;
  /** Wrapper element class name */
  wrapperClassName?: string;
  /** Wrapper inline style */
  wrapperStyle?: CSSProperties;
  /** Aspect ratio wrapper — e.g. "4/3", "16/9". Wraps in a fixed-ratio div. */
  aspectRatio?: string;
}

/** Intrinsic size of each Cloudinary preset (see SIZE_PRESETS in lib/cloudinary.ts), for width/height attributes. */
const PRESET_DIMENSIONS: Record<ImageSize, [number, number]> = {
  thumb: [200, 200],
  card: [600, 450],
  hero: [1200, 800],
  full: [1920, 1280],
};

// ─── Shimmer Skeleton ─────────────────────────────────────────────────────────

function Shimmer({ className }: { className?: string }) {
  return (
    <div
      className={cn('absolute inset-0 overflow-hidden bg-muted', className)}
      aria-hidden
    >
      <div
        className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite]"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.07) 50%, transparent 100%)',
        }}
      />
    </div>
  );
}

// ─── OptimizedImage ───────────────────────────────────────────────────────────
/**
 * Drop-in replacement for <img> with:
 * - Cloudinary URL generation (public_id → optimised CDN URL)
 * - Backward-compatible with legacy Supabase full URLs
 * - Responsive srcSet (300w / 600w / 900w / 1200w) for Cloudinary assets
 * - Native lazy loading (the image address stays in the pre-rendered HTML)
 * - Visible without JavaScript: the pre-rendered image shows as soon as the browser has it,
 *   over a shimmer placeholder (the image is positioned after it, so it covers it once painted)
 * - Fade-in only for images still loading once the page is interactive (never for `priority`)
 */
export function OptimizedImage({
  src,
  alt,
  size = 'card',
  eager = false,
  priority = false,
  className,
  wrapperClassName,
  wrapperStyle,
  aspectRatio,
  ...props
}: OptimizedImageProps) {
  // Kept per address, so a new `src` starts again from "not loaded".
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  // Off in the pre-rendered HTML and at hydration (same markup on both sides): nothing waits for JavaScript.
  const [fade, setFade] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const loaded = loadedSrc === src;
  const errored = erroredSrc === src;

  // An image may have loaded (or failed) before React took over the pre-rendered HTML.
  // One still loading at that point fades in when it arrives, unless it is the page's main image.
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete) {
      if (img.naturalWidth > 0) setLoadedSrc(src);
      else setErroredSrc(src);
    } else if (!priority) {
      setFade(true);
    }
  }, [src, priority]);

  // ── Error handler — fallback to placeholder ─────────────────────────────────
  const handleError = useCallback(() => {
    if (erroredSrc === src) return;
    setErroredSrc(src);
    if (import.meta.env.DEV) {
      console.warn(`[OptimizedImage] Failed to load: "${src}" → resolved to "${getImageUrl(src, size)}"`);
    }
  }, [erroredSrc, src, size]);

  // ── Derived URLs ────────────────────────────────────────────────────────────
  // The address is always in the HTML (pre-rendered pages, image search, AI crawlers);
  // loading="lazy" lets the browser defer off-screen images by itself.
  const resolvedSrc = errored ? '/placeholder.svg' : getImageUrl(src, size);
  const srcSet = errored ? undefined : (getSrcSet(src, { crop: 'fill', gravity: 'auto' }) ?? undefined);
  const [presetWidth, presetHeight] = PRESET_DIMENSIONS[size];

  // Default sizes attribute for responsive images
  const defaultSizes =
    size === 'thumb' ? '200px' :
    size === 'card'  ? '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw' :
    size === 'hero'  ? '100vw' :
                       '100vw';

  // ── Render ──────────────────────────────────────────────────────────────────
  const inner = (
    <div
      className={cn('relative overflow-hidden bg-muted', wrapperClassName)}
      style={wrapperStyle}
    >
      {/* Shimmer skeleton, behind the image */}
      {!loaded && !errored && <Shimmer />}

      {/* Error placeholder overlay */}
      {errored && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground/40">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </div>
      )}

      <img
        ref={imgRef}
        src={resolvedSrc}
        srcSet={srcSet}
        sizes={props.sizes ?? defaultSizes}
        width={props.width ?? presetWidth}
        height={props.height ?? presetHeight}
        alt={alt}
        loading={priority || eager ? 'eager' : 'lazy'}
        decoding="async"
        // React 18 only knows the lowercase HTML attribute.
        {...(priority ? { fetchpriority: 'high' } : {})}
        onLoad={() => setLoadedSrc(src)}
        onError={handleError}
        className={cn(
          'relative transition-opacity duration-500 ease-in-out',
          fade && !loaded && 'opacity-0',
          errored && 'hidden',
          className
        )}
        {...props}
      />
    </div>
  );

  if (aspectRatio) {
    return (
      <div style={{ aspectRatio }} className="relative w-full overflow-hidden">
        <div className="absolute inset-0">{inner}</div>
      </div>
    );
  }

  return inner;
}

export default OptimizedImage;
