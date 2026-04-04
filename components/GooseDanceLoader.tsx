"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

const DANCE_FRAMES = ["/dance2.png", "/dance3.png", "/dance4.png"] as const;

/** Pause (ms) after one duck finishes before the next lap starts. `0` = immediately after the lap ends. */
const NEXT_LAP_GAP_MS = 1;

interface GooseDanceLoaderProps {
  className?: string;
  imgClassName?: string;
}

function restartMarqueeAnimation(el: HTMLElement) {
  el.style.animation = "none";
  void el.offsetHeight;
  el.style.removeProperty("animation");
}

/**
 * Full-width loader: each image runs one full pass right → left, then the next image starts from the right.
 * One DOM node + animation restart avoids the 1-frame gap caused by remounting with `key`.
 */
export default function GooseDanceLoader({
  className = "",
  imgClassName = "h-36 sm:h-44 w-auto max-w-none shrink-0 block",
}: GooseDanceLoaderProps) {
  const [lap, setLap] = useState(0);
  const frame = lap % DANCE_FRAMES.length;
  const marqueeRef = useRef<HTMLDivElement>(null);
  const gapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (gapTimeoutRef.current) clearTimeout(gapTimeoutRef.current);
    };
  }, []);

  /** After `lap` updates (new image), restart the CSS animation on the same node — no unmount/remount gap. */
  useLayoutEffect(() => {
    if (lap === 0) return;
    const el = marqueeRef.current;
    if (el) restartMarqueeAnimation(el);
  }, [lap]);

  const onMarqueeEnd = useCallback((e: React.AnimationEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (gapTimeoutRef.current) clearTimeout(gapTimeoutRef.current);

    const bumpLap = () => {
      gapTimeoutRef.current = null;
      setLap((n) => n + 1);
    };

    if (NEXT_LAP_GAP_MS <= 0) {
      bumpLap();
    } else {
      gapTimeoutRef.current = setTimeout(bumpLap, NEXT_LAP_GAP_MS);
    }
  }, []);

  return (
    <div
      className={`relative w-full overflow-hidden select-none min-h-[10rem] ${className}`}
      aria-hidden
    >
      <div
        ref={marqueeRef}
        className="goose-loader-marquee"
        onAnimationEnd={onMarqueeEnd}
      >
        <div className="goose-loader-waddle relative inline-flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={DANCE_FRAMES[frame]}
            alt=""
            className={imgClassName}
            draggable={false}
            decoding="async"
          />
        </div>
      </div>
    </div>
  );
}
