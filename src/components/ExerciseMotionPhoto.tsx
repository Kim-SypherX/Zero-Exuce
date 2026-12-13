import React, { useEffect, useState } from 'react';

interface ExerciseMotionPhotoProps {
  frames: [string, string];
  /** Full repetition duration (A -> B -> A) in ms. */
  cycleMs: number;
  animated: boolean;
  size: 'sm' | 'lg';
  alt: string;
  onError: () => void;
}

/**
 * Real-photo exercise demo: Coach ZE alternates between the start and end
 * position of the movement with a short crossfade, like real fitness apps.
 */
export const ExerciseMotionPhoto: React.FC<ExerciseMotionPhotoProps> = ({
  frames,
  cycleMs,
  animated,
  size,
  alt,
  onError,
}) => {
  const [showB, setShowB] = useState(false);
  const halfCycle = Math.max(650, Math.round(cycleMs / 2));
  const fadeMs = Math.min(320, Math.round(halfCycle * 0.38));

  useEffect(() => {
    if (!animated) {
      setShowB(false);
      return;
    }
    const id = window.setInterval(() => setShowB((v) => !v), halfCycle);
    return () => window.clearInterval(id);
  }, [animated, halfCycle, frames]);

  const isSmall = size === 'sm';
  const imgClass = 'absolute inset-0 w-full h-full object-cover select-none pointer-events-none';

  return (
    <div
      className={
        isSmall
          ? 'relative w-full h-full overflow-hidden'
          : 'relative w-full max-w-[460px] mx-auto aspect-[4/3] overflow-hidden rounded-2xl bg-[#111114]'
      }
    >
      <img
        src={frames[0]}
        alt={alt}
        draggable={false}
        decoding="async"
        loading={isSmall ? 'lazy' : 'eager'}
        onError={onError}
        className={imgClass}
      />
      <img
        src={frames[1]}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        loading={isSmall ? 'lazy' : 'eager'}
        onError={onError}
        className={imgClass}
        style={{
          opacity: showB ? 1 : 0,
          transition: `opacity ${fadeMs}ms ease-in-out`,
        }}
      />
      {!isSmall && (
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#09090B]/40 via-transparent to-transparent" />
      )}
    </div>
  );
};

