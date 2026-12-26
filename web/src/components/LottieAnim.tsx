import React, { useEffect, useRef, useState } from 'react';
import lottie, { type AnimationItem } from 'lottie-web/build/player/lottie_light';

interface LottieAnimProps {
  path?: string;
  className?: string;
  loop?: boolean;
  speed?: number;
  fallbackSrc?: string;
  fallbackAlt?: string;
}

// Simple in-memory cache so the loading & update modal share one parsed JSON object
const jsonCache = new Map<string, Promise<unknown>>();

function fetchLottieJson(path: string): Promise<unknown> {
  const existing = jsonCache.get(path);
  if (existing) return existing;
  const req = fetch(path)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .catch((err) => {
      jsonCache.delete(path);
      throw err;
    });
  jsonCache.set(path, req);
  return req;
}

export const LottieAnim: React.FC<LottieAnimProps> = ({
  path = './apex27_loading.json',
  className = 'w-24 h-24',
  loop = true,
  speed = 1,
  fallbackSrc = './apex-icon.jpg',
  fallbackAlt = 'APEX 27',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    fetchLottieJson(path)
      .then((animationData) => {
        if (!active || !containerRef.current) return;
        animRef.current?.destroy();
        animRef.current = lottie.loadAnimation({
          container: containerRef.current,
          renderer: 'svg',
          loop,
          autoplay: true,
          animationData: structuredCloneSafe(animationData),
          rendererSettings: {
            preserveAspectRatio: 'xMidYMid meet',
            progressiveLoad: false,
          },
        });
        animRef.current.setSpeed(speed);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      animRef.current?.destroy();
      animRef.current = null;
    };
  }, [path, loop]);

  useEffect(() => {
    if (animRef.current) {
      animRef.current.setSpeed(speed);
    }
  }, [speed]);

  if (failed) {
    return (
      <div className={`${className} flex items-center justify-center`}>
        <img
          src={fallbackSrc}
          alt={fallbackAlt}
          className="w-2/3 h-2/3 rounded-full object-cover shadow-md animate-pulse"
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label={fallbackAlt}
    />
  );
};

// lottie-web mutates animationData internally, so clone before each mount
function structuredCloneSafe(value: unknown): unknown {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}
