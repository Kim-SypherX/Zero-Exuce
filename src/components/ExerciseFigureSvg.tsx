import React, { useEffect, useId, useState } from 'react';
import { getMotionPhotoFrames } from '../data/motionPhotos';
import { ExerciseMotionPhoto } from './ExerciseMotionPhoto';

type Pt = [number, number];
type FootMode = 'flat' | 'tiptoe' | 'pointed';
type HandMode = 'open' | 'planted' | 'grip';

interface SideRigPose {
  view: 'side';
  head: Pt;
  neck: Pt;
  shoulder: Pt;
  hip: Pt;
  elbowFar: Pt;
  handFar: Pt;
  elbowNear: Pt;
  handNear: Pt;
  kneeFar: Pt;
  ankleFar: Pt;
  kneeNear: Pt;
  ankleNear: Pt;
  facingDir?: 1 | -1;
  headAngle?: number;
  footMode?: FootMode;
  handMode?: HandMode;
  barbell?: Pt;
  dumbbellNear?: Pt;
  dumbbellFar?: Pt;
}

interface FrontRigPose {
  view: 'front';
  head: Pt;
  neck: Pt;
  shoulderL: Pt;
  shoulderR: Pt;
  hipL: Pt;
  hipR: Pt;
  elbowL: Pt;
  handL: Pt;
  elbowR: Pt;
  handR: Pt;
  kneeL: Pt;
  ankleL: Pt;
  kneeR: Pt;
  ankleR: Pt;
  handMode?: HandMode;
  barbell?: [Pt, Pt];
  dumbbellL?: Pt;
  dumbbellR?: Pt;
}

type RigPose = SideRigPose | FrontRigPose;

type EquipmentKind =
  | 'none'
  | 'mat'
  | 'box_left'
  | 'bench_flat'
  | 'bench_incline'
  | 'bench_rear_foot'
  | 'bench_thrust'
  | 'pullup_bar'
  | 'low_bar'
  | 'dip_bars'
  | 'cable_high'
  | 'step';

interface MotionSpec {
  id: string;
  cycleMs: number;
  equipment: EquipmentKind;
  keyframes: RigPose[];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

function easeInOut(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0';
}

function autoSideHeadAngle(head: Pt, neck: Pt, facingDir: 1 | -1): number {
  const dx = (head[0] - neck[0]) * facingDir;
  const dy = head[1] - neck[1];
  const rad = Math.atan2(dy, dx);
  return (rad * 180) / Math.PI + 90;
}

function interpolatePose(frames: RigPose[], phase01: number): RigPose {
  const n = frames.length;
  if (n <= 1) return frames[0];
  const safePhase = Number.isFinite(phase01) ? ((phase01 % 1) + 1) % 1 : 0;
  const scaled = safePhase * n;
  const idx = ((Math.floor(scaled) % n) + n) % n;
  const nextIdx = (idx + 1) % n;
  const localT = easeInOut(scaled - Math.floor(scaled));
  const a = frames[idx] ?? frames[0];
  const b = frames[nextIdx] ?? frames[0];

  if (a.view === 'side' && b.view === 'side') {
    const facingDir = a.facingDir ?? 1;
    const angleA = a.headAngle ?? autoSideHeadAngle(a.head, a.neck, facingDir);
    const angleB = b.headAngle ?? autoSideHeadAngle(b.head, b.neck, facingDir);
    return {
      view: 'side',
      facingDir,
      headAngle: lerp(angleA, angleB, localT),
      footMode: a.footMode ?? 'flat',
      handMode: a.handMode ?? 'open',
      head: lerpPt(a.head, b.head, localT),
      neck: lerpPt(a.neck, b.neck, localT),
      shoulder: lerpPt(a.shoulder, b.shoulder, localT),
      hip: lerpPt(a.hip, b.hip, localT),
      elbowFar: lerpPt(a.elbowFar, b.elbowFar, localT),
      handFar: lerpPt(a.handFar, b.handFar, localT),
      elbowNear: lerpPt(a.elbowNear, b.elbowNear, localT),
      handNear: lerpPt(a.handNear, b.handNear, localT),
      kneeFar: lerpPt(a.kneeFar, b.kneeFar, localT),
      ankleFar: lerpPt(a.ankleFar, b.ankleFar, localT),
      kneeNear: lerpPt(a.kneeNear, b.kneeNear, localT),
      ankleNear: lerpPt(a.ankleNear, b.ankleNear, localT),
      barbell: a.barbell && b.barbell ? lerpPt(a.barbell, b.barbell, localT) : undefined,
      dumbbellNear:
        a.dumbbellNear && b.dumbbellNear ? lerpPt(a.dumbbellNear, b.dumbbellNear, localT) : undefined,
      dumbbellFar:
        a.dumbbellFar && b.dumbbellFar ? lerpPt(a.dumbbellFar, b.dumbbellFar, localT) : undefined,
    };
  }

  const fa = a as FrontRigPose;
  const fb = b as FrontRigPose;
  return {
    view: 'front',
    handMode: fa.handMode ?? 'open',
    head: lerpPt(fa.head, fb.head, localT),
    neck: lerpPt(fa.neck, fb.neck, localT),
    shoulderL: lerpPt(fa.shoulderL, fb.shoulderL, localT),
    shoulderR: lerpPt(fa.shoulderR, fb.shoulderR, localT),
    hipL: lerpPt(fa.hipL, fb.hipL, localT),
    hipR: lerpPt(fa.hipR, fb.hipR, localT),
    elbowL: lerpPt(fa.elbowL, fb.elbowL, localT),
    handL: lerpPt(fa.handL, fb.handL, localT),
    elbowR: lerpPt(fa.elbowR, fb.elbowR, localT),
    handR: lerpPt(fa.handR, fb.handR, localT),
    kneeL: lerpPt(fa.kneeL, fb.kneeL, localT),
    ankleL: lerpPt(fa.ankleL, fb.ankleL, localT),
    kneeR: lerpPt(fa.kneeR, fb.kneeR, localT),
    ankleR: lerpPt(fa.ankleR, fb.ankleR, localT),
    barbell:
      fa.barbell && fb.barbell
        ? [lerpPt(fa.barbell[0], fb.barbell[0], localT), lerpPt(fa.barbell[1], fb.barbell[1], localT)]
        : undefined,
    dumbbellL: fa.dumbbellL && fb.dumbbellL ? lerpPt(fa.dumbbellL, fb.dumbbellL, localT) : undefined,
    dumbbellR: fa.dumbbellR && fb.dumbbellR ? lerpPt(fa.dumbbellR, fb.dumbbellR, localT) : undefined,
  };
}

// ============================================================================
// BIOMECHANICAL MOTION LIBRARY — TRUE 7.8-HEAD ATHLETIC COACH PROPORTIONS
// Coordinate space: viewBox 0 0 260 176 (floor y = 156)
// ============================================================================
const MOTIONS: Record<string, MotionSpec> = {
  jumping_jacks: {
    id: 'jumping_jacks',
    cycleMs: 1050,
    equipment: 'none',
    keyframes: [
      {
        view: 'front',
        handMode: 'open',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 53], shoulderR: [147, 53],
        hipL: [122, 92], hipR: [138, 92],
        elbowL: [108, 75], handL: [106, 96],
        elbowR: [152, 75], handR: [154, 96],
        kneeL: [123, 123], ankleL: [123, 152],
        kneeR: [137, 123], ankleR: [137, 152],
      },
      {
        view: 'front',
        handMode: 'open',
        head: [130, 29], neck: [130, 40],
        shoulderL: [113, 48], shoulderR: [147, 48],
        hipL: [121, 87], hipR: [139, 87],
        elbowL: [90, 45], handL: [69, 39],
        elbowR: [170, 45], handR: [191, 39],
        kneeL: [115, 117], ankleL: [110, 146],
        kneeR: [145, 117], ankleR: [150, 146],
      },
      {
        view: 'front',
        handMode: 'open',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 52], shoulderR: [147, 52],
        hipL: [121, 92], hipR: [139, 92],
        elbowL: [105, 32], handL: [115, 14],
        elbowR: [155, 32], handR: [145, 14],
        kneeL: [110, 122], ankleL: [98, 152],
        kneeR: [150, 122], ankleR: [162, 152],
      },
      {
        view: 'front',
        handMode: 'open',
        head: [130, 29], neck: [130, 40],
        shoulderL: [113, 48], shoulderR: [147, 48],
        hipL: [121, 87], hipR: [139, 87],
        elbowL: [90, 49], handL: [69, 47],
        elbowR: [170, 49], handR: [191, 47],
        kneeL: [115, 117], ankleL: [110, 146],
        kneeR: [145, 117], ankleR: [150, 146],
      },
    ],
  },

  pushup: {
    id: 'pushup',
    cycleMs: 1750,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 70,
        head: [188, 90], neck: [177, 94], shoulder: [168, 98], hip: [120, 116],
        elbowFar: [175, 124], handFar: [177, 151],
        elbowNear: [167, 126], handNear: [169, 152],
        kneeFar: [88, 130], ankleFar: [58, 147],
        kneeNear: [84, 132], ankleNear: [52, 149],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 80,
        head: [194, 124], neck: [182, 127], shoulder: [172, 130], hip: [122, 136],
        elbowFar: [156, 117], handFar: [177, 151],
        elbowNear: [148, 119], handNear: [169, 152],
        kneeFar: [88, 142], ankleFar: [58, 147],
        kneeNear: [84, 144], ankleNear: [52, 149],
      },
    ],
  },

  decline_pushup: {
    id: 'decline_pushup',
    cycleMs: 1850,
    equipment: 'box_left',
    keyframes: [
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 88,
        head: [196, 102], neck: [184, 103], shoulder: [174, 104], hip: [124, 100],
        elbowFar: [182, 128], handFar: [184, 151],
        elbowNear: [174, 130], handNear: [176, 152],
        kneeFar: [92, 100], ankleFar: [62, 102],
        kneeNear: [88, 102], ankleNear: [56, 104],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 92,
        head: [198, 132], neck: [186, 133], shoulder: [176, 133], hip: [126, 117],
        elbowFar: [160, 118], handFar: [184, 151],
        elbowNear: [152, 120], handNear: [176, 152],
        kneeFar: [92, 109], ankleFar: [62, 102],
        kneeNear: [88, 111], ankleNear: [56, 104],
      },
    ],
  },

  hindu_pushup: {
    id: 'hindu_pushup',
    cycleMs: 2800,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 108,
        head: [164, 86], neck: [155, 81], shoulder: [148, 78], hip: [108, 56],
        elbowFar: [170, 114], handFar: [182, 150],
        elbowNear: [162, 116], handNear: [174, 152],
        kneeFar: [86, 102], ankleFar: [64, 146],
        kneeNear: [80, 105], ankleNear: [54, 149],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 78,
        head: [195, 126], neck: [183, 129], shoulder: [173, 131], hip: [122, 133],
        elbowFar: [158, 116], handFar: [182, 150],
        elbowNear: [150, 118], handNear: [174, 152],
        kneeFar: [88, 141], ankleFar: [64, 146],
        kneeNear: [82, 143], ankleNear: [54, 149],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 14,
        head: [186, 78], neck: [179, 89], shoulder: [172, 96], hip: [126, 134],
        elbowFar: [178, 122], handFar: [182, 150],
        elbowNear: [172, 124], handNear: [174, 152],
        kneeFar: [92, 142], ankleFar: [64, 146],
        kneeNear: [86, 144], ankleNear: [54, 149],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 72,
        head: [184, 92], neck: [173, 95], shoulder: [164, 97], hip: [118, 104],
        elbowFar: [176, 122], handFar: [182, 150],
        elbowNear: [168, 124], handNear: [174, 152],
        kneeFar: [88, 124], ankleFar: [64, 146],
        kneeNear: [82, 126], ankleNear: [54, 149],
      },
    ],
  },

  diamond_pushup: {
    id: 'diamond_pushup',
    cycleMs: 1700,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 72,
        head: [189, 92], neck: [178, 96], shoulder: [168, 99], hip: [120, 117],
        elbowFar: [166, 125], handFar: [172, 151],
        elbowNear: [162, 126], handNear: [168, 152],
        kneeFar: [88, 130], ankleFar: [58, 147],
        kneeNear: [84, 132], ankleNear: [52, 149],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 82,
        head: [194, 126], neck: [182, 129], shoulder: [172, 132], hip: [122, 136],
        elbowFar: [146, 120], handFar: [172, 151],
        elbowNear: [142, 122], handNear: [168, 152],
        kneeFar: [88, 142], ankleFar: [58, 147],
        kneeNear: [84, 144], ankleNear: [52, 149],
      },
    ],
  },

  archer_pushup: {
    id: 'archer_pushup',
    cycleMs: 2450,
    equipment: 'mat',
    keyframes: [
      {
        view: 'front',
        handMode: 'planted',
        head: [130, 74], neck: [130, 85],
        shoulderL: [112, 92], shoulderR: [148, 92],
        hipL: [121, 118], hipR: [139, 118],
        elbowL: [86, 118], handL: [68, 149],
        elbowR: [174, 118], handR: [192, 149],
        kneeL: [122, 134], ankleL: [123, 148],
        kneeR: [138, 134], ankleR: [137, 148],
      },
      {
        view: 'front',
        handMode: 'planted',
        head: [96, 102], neck: [98, 112],
        shoulderL: [82, 118], shoulderR: [118, 116],
        hipL: [110, 128], hipR: [128, 128],
        elbowL: [64, 120], handL: [68, 149],
        elbowR: [156, 132], handR: [192, 149],
        kneeL: [118, 139], ankleL: [123, 148],
        kneeR: [134, 139], ankleR: [137, 148],
      },
      {
        view: 'front',
        handMode: 'planted',
        head: [130, 74], neck: [130, 85],
        shoulderL: [112, 92], shoulderR: [148, 92],
        hipL: [121, 118], hipR: [139, 118],
        elbowL: [86, 118], handL: [68, 149],
        elbowR: [174, 118], handR: [192, 149],
        kneeL: [122, 134], ankleL: [123, 148],
        kneeR: [138, 134], ankleR: [137, 148],
      },
      {
        view: 'front',
        handMode: 'planted',
        head: [164, 102], neck: [162, 112],
        shoulderL: [142, 116], shoulderR: [178, 118],
        hipL: [132, 128], hipR: [150, 128],
        elbowL: [104, 132], handL: [68, 149],
        elbowR: [196, 120], handR: [192, 149],
        kneeL: [126, 139], ankleL: [123, 148],
        kneeR: [142, 139], ankleR: [137, 148],
      },
    ],
  },

  pike_pushup: {
    id: 'pike_pushup',
    cycleMs: 1850,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 112,
        head: [163, 86], neck: [154, 80], shoulder: [146, 76], hip: [106, 52],
        elbowFar: [168, 112], handFar: [180, 150],
        elbowNear: [160, 114], handNear: [172, 152],
        kneeFar: [86, 100], ankleFar: [64, 146],
        kneeNear: [80, 102], ankleNear: [56, 149],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 122,
        head: [176, 124], neck: [163, 114], shoulder: [152, 108], hip: [106, 66],
        elbowFar: [148, 130], handFar: [180, 150],
        elbowNear: [142, 132], handNear: [172, 152],
        kneeFar: [86, 105], ankleFar: [64, 146],
        kneeNear: [80, 107], ankleNear: [56, 149],
      },
    ],
  },

  pullup: {
    id: 'pullup',
    cycleMs: 2150,
    equipment: 'pullup_bar',
    keyframes: [
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 58], neck: [130, 69],
        shoulderL: [113, 75], shoulderR: [147, 75],
        hipL: [121, 111], hipR: [139, 111],
        elbowL: [99, 48], handL: [93, 22],
        elbowR: [161, 48], handR: [167, 22],
        kneeL: [122, 136], ankleL: [124, 156],
        kneeR: [138, 136], ankleR: [136, 156],
      },
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 20], neck: [130, 31],
        shoulderL: [113, 37], shoulderR: [147, 37],
        hipL: [121, 75], hipR: [139, 75],
        elbowL: [88, 55], handL: [93, 22],
        elbowR: [172, 55], handR: [167, 22],
        kneeL: [121, 106], ankleL: [124, 131],
        kneeR: [139, 106], ankleR: [136, 131],
      },
    ],
  },

  dip: {
    id: 'dip',
    cycleMs: 1900,
    equipment: 'dip_bars',
    keyframes: [
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'grip',
        headAngle: 10,
        head: [134, 34], neck: [130, 44], shoulder: [127, 50], hip: [120, 90],
        elbowFar: [132, 71], handFar: [134, 92],
        elbowNear: [123, 73], handNear: [125, 92],
        kneeFar: [129, 120], ankleFar: [108, 134],
        kneeNear: [124, 122], ankleNear: [103, 136],
      },
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'grip',
        headAngle: 18,
        head: [141, 64], neck: [135, 74], shoulder: [131, 80], hip: [115, 114],
        elbowFar: [106, 76], handFar: [134, 92],
        elbowNear: [99, 78], handNear: [125, 92],
        kneeFar: [128, 134], ankleFar: [104, 144],
        kneeNear: [123, 136], ankleNear: [99, 146],
      },
    ],
  },

  australian_row: {
    id: 'australian_row',
    cycleMs: 1950,
    equipment: 'low_bar',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -72,
        head: [82, 114], neck: [94, 117], shoulder: [106, 120], hip: [148, 133],
        elbowFar: [114, 95], handFar: [120, 72],
        elbowNear: [106, 97], handNear: [112, 72],
        kneeFar: [178, 141], ankleFar: [206, 149],
        kneeNear: [174, 143], ankleNear: [202, 151],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -58,
        head: [86, 84], neck: [98, 87], shoulder: [110, 91], hip: [150, 114],
        elbowFar: [96, 108], handFar: [120, 72],
        elbowNear: [88, 110], handNear: [112, 72],
        kneeFar: [178, 131], ankleFar: [206, 149],
        kneeNear: [174, 133], ankleNear: [202, 151],
      },
    ],
  },

  bench_press: {
    id: 'bench_press',
    cycleMs: 2050,
    equipment: 'bench_flat',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -86,
        head: [72, 101], neck: [84, 103], shoulder: [96, 104], hip: [142, 104],
        elbowFar: [102, 76], handFar: [102, 48],
        elbowNear: [95, 78], handNear: [95, 50],
        kneeFar: [175, 108], ankleFar: [179, 149],
        kneeNear: [170, 110], ankleNear: [173, 151],
        barbell: [97, 49],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -86,
        head: [72, 101], neck: [84, 103], shoulder: [96, 104], hip: [142, 104],
        elbowFar: [90, 118], handFar: [102, 86],
        elbowNear: [83, 120], handNear: [95, 88],
        kneeFar: [175, 108], ankleFar: [179, 149],
        kneeNear: [170, 110], ankleNear: [173, 151],
        barbell: [97, 87],
      },
    ],
  },

  incline_press: {
    id: 'incline_press',
    cycleMs: 2050,
    equipment: 'bench_incline',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -48,
        head: [88, 66], neck: [96, 75], shoulder: [104, 82], hip: [140, 112],
        elbowFar: [114, 56], handFar: [116, 28],
        elbowNear: [107, 58], handNear: [109, 30],
        kneeFar: [174, 114], ankleFar: [178, 149],
        kneeNear: [169, 116], ankleNear: [172, 151],
        dumbbellNear: [109, 30],
        dumbbellFar: [116, 28],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -48,
        head: [88, 66], neck: [96, 75], shoulder: [104, 82], hip: [140, 112],
        elbowFar: [94, 96], handFar: [114, 72],
        elbowNear: [87, 98], handNear: [107, 74],
        kneeFar: [174, 114], ankleFar: [178, 149],
        kneeNear: [169, 116], ankleNear: [172, 151],
        dumbbellNear: [107, 74],
        dumbbellFar: [114, 72],
      },
    ],
  },

  fly: {
    id: 'fly',
    cycleMs: 2000,
    equipment: 'none',
    keyframes: [
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 53], shoulderR: [147, 53],
        hipL: [121, 92], hipR: [139, 92],
        elbowL: [86, 60], handL: [64, 56],
        elbowR: [174, 60], handR: [196, 56],
        kneeL: [121, 122], ankleL: [120, 152],
        kneeR: [139, 122], ankleR: [140, 152],
        dumbbellL: [64, 56], dumbbellR: [196, 56],
      },
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 53], shoulderR: [147, 53],
        hipL: [121, 92], hipR: [139, 92],
        elbowL: [101, 68], handL: [122, 66],
        elbowR: [159, 68], handR: [138, 66],
        kneeL: [121, 122], ankleL: [120, 152],
        kneeR: [139, 122], ankleR: [140, 152],
        dumbbellL: [122, 66], dumbbellR: [138, 66],
      },
    ],
  },

  squat: {
    id: 'squat',
    cycleMs: 2150,
    equipment: 'none',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 4,
        head: [130, 32], neck: [127, 42], shoulder: [125, 48], hip: [123, 89],
        elbowFar: [134, 68], handFar: [131, 46],
        elbowNear: [128, 70], handNear: [124, 46],
        kneeFar: [131, 121], ankleFar: [129, 150],
        kneeNear: [125, 121], ankleNear: [123, 152],
        barbell: [120, 44],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 16,
        head: [144, 66], neck: [136, 76], shoulder: [131, 82], hip: [101, 115],
        elbowFar: [141, 100], handFar: [138, 79],
        elbowNear: [135, 102], handNear: [131, 79],
        kneeFar: [149, 114], ankleFar: [129, 150],
        kneeNear: [143, 116], ankleNear: [123, 152],
        barbell: [125, 76],
      },
    ],
  },

  bulgarian_lunge: {
    id: 'bulgarian_lunge',
    cycleMs: 2050,
    equipment: 'bench_rear_foot',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 6,
        head: [136, 32], neck: [133, 42], shoulder: [131, 48], hip: [127, 89],
        elbowFar: [138, 73], handFar: [139, 96],
        elbowNear: [129, 75], handNear: [129, 98],
        kneeFar: [106, 115], ankleFar: [78, 115],
        kneeNear: [147, 119], ankleNear: [154, 152],
        dumbbellNear: [129, 98],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 10,
        head: [140, 62], neck: [137, 72], shoulder: [134, 78], hip: [125, 117],
        elbowFar: [140, 102], handFar: [141, 125],
        elbowNear: [131, 104], handNear: [131, 127],
        kneeFar: [104, 141], ankleFar: [78, 115],
        kneeNear: [160, 117], ankleNear: [154, 152],
        dumbbellNear: [131, 127],
      },
    ],
  },

  rdl: {
    id: 'rdl',
    cycleMs: 2150,
    equipment: 'none',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 4,
        head: [129, 32], neck: [127, 42], shoulder: [126, 48], hip: [124, 90],
        elbowFar: [133, 73], handFar: [136, 98],
        elbowNear: [128, 75], handNear: [131, 100],
        kneeFar: [129, 121], ankleFar: [128, 150],
        kneeNear: [124, 121], ankleNear: [122, 152],
        barbell: [133, 100],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 52,
        head: [170, 68], neck: [160, 73], shoulder: [152, 77], hip: [106, 90],
        elbowFar: [152, 104], handFar: [150, 128],
        elbowNear: [147, 106], handNear: [145, 130],
        kneeFar: [126, 121], ankleFar: [128, 150],
        kneeNear: [120, 121], ankleNear: [122, 152],
        barbell: [147, 130],
      },
    ],
  },

  hip_thrust: {
    id: 'hip_thrust',
    cycleMs: 1900,
    equipment: 'bench_thrust',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -20,
        head: [87, 84], neck: [94, 92], shoulder: [100, 99], hip: [132, 134],
        elbowFar: [116, 118], handFar: [130, 129],
        elbowNear: [111, 120], handNear: [126, 131],
        kneeFar: [166, 114], ankleFar: [174, 149],
        kneeNear: [161, 116], ankleNear: [168, 151],
        barbell: [130, 128],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: -28,
        head: [88, 86], neck: [97, 92], shoulder: [104, 95], hip: [144, 97],
        elbowFar: [122, 96], handFar: [142, 94],
        elbowNear: [117, 98], handNear: [137, 96],
        kneeFar: [174, 99], ankleFar: [174, 149],
        kneeNear: [170, 101], ankleNear: [168, 151],
        barbell: [142, 92],
      },
    ],
  },

  row: {
    id: 'row',
    cycleMs: 1800,
    equipment: 'none',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 44,
        head: [165, 61], neck: [155, 66], shoulder: [146, 70], hip: [106, 92],
        elbowFar: [150, 98], handFar: [152, 124],
        elbowNear: [144, 100], handNear: [146, 126],
        kneeFar: [124, 121], ankleFar: [124, 150],
        kneeNear: [118, 121], ankleNear: [118, 152],
        barbell: [148, 126],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 44,
        head: [165, 61], neck: [155, 66], shoulder: [146, 70], hip: [106, 92],
        elbowFar: [124, 65], handFar: [133, 94],
        elbowNear: [118, 67], handNear: [127, 96],
        kneeFar: [124, 121], ankleFar: [124, 150],
        kneeNear: [118, 121], ankleNear: [118, 152],
        barbell: [129, 96],
      },
    ],
  },

  ohp: {
    id: 'ohp',
    cycleMs: 2000,
    equipment: 'none',
    keyframes: [
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 39], neck: [130, 50],
        shoulderL: [113, 57], shoulderR: [147, 57],
        hipL: [121, 95], hipR: [139, 95],
        elbowL: [95, 74], handL: [101, 49],
        elbowR: [165, 74], handR: [159, 49],
        kneeL: [121, 124], ankleL: [119, 152],
        kneeR: [139, 124], ankleR: [141, 152],
        barbell: [[84, 49], [176, 49]],
      },
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 42], neck: [130, 53],
        shoulderL: [113, 59], shoulderR: [147, 59],
        hipL: [121, 96], hipR: [139, 96],
        elbowL: [101, 38], handL: [101, 19],
        elbowR: [159, 38], handR: [159, 19],
        kneeL: [121, 124], ankleL: [119, 152],
        kneeR: [139, 124], ankleR: [141, 152],
        barbell: [[84, 19], [176, 19]],
      },
    ],
  },

  lateral_raise: {
    id: 'lateral_raise',
    cycleMs: 1950,
    equipment: 'none',
    keyframes: [
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 53], shoulderR: [147, 53],
        hipL: [121, 92], hipR: [139, 92],
        elbowL: [106, 75], handL: [106, 97],
        elbowR: [154, 75], handR: [154, 97],
        kneeL: [121, 122], ankleL: [119, 152],
        kneeR: [139, 122], ankleR: [141, 152],
        dumbbellL: [106, 97], dumbbellR: [154, 97],
      },
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 53], shoulderR: [147, 53],
        hipL: [121, 92], hipR: [139, 92],
        elbowL: [93, 64], handL: [76, 77],
        elbowR: [167, 64], handR: [184, 77],
        kneeL: [121, 122], ankleL: [119, 152],
        kneeR: [139, 122], ankleR: [141, 152],
        dumbbellL: [76, 77], dumbbellR: [184, 77],
      },
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 53], shoulderR: [147, 53],
        hipL: [121, 92], hipR: [139, 92],
        elbowL: [88, 53], handL: [64, 51],
        elbowR: [172, 53], handR: [196, 51],
        kneeL: [121, 122], ankleL: [119, 152],
        kneeR: [139, 122], ankleR: [141, 152],
        dumbbellL: [64, 51], dumbbellR: [196, 51],
      },
      {
        view: 'front',
        handMode: 'grip',
        head: [130, 34], neck: [130, 45],
        shoulderL: [113, 53], shoulderR: [147, 53],
        hipL: [121, 92], hipR: [139, 92],
        elbowL: [93, 64], handL: [76, 77],
        elbowR: [167, 64], handR: [184, 77],
        kneeL: [121, 122], ankleL: [119, 152],
        kneeR: [139, 122], ankleR: [141, 152],
        dumbbellL: [76, 77], dumbbellR: [184, 77],
      },
    ],
  },

  curl: {
    id: 'curl',
    cycleMs: 1850,
    equipment: 'none',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 2,
        head: [126, 32], neck: [124, 42], shoulder: [122, 48], hip: [120, 90],
        elbowFar: [130, 74], handFar: [133, 98],
        elbowNear: [121, 76], handNear: [125, 100],
        kneeFar: [127, 121], ankleFar: [126, 150],
        kneeNear: [121, 121], ankleNear: [120, 152],
        dumbbellNear: [125, 100],
        dumbbellFar: [133, 98],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 4,
        head: [126, 32], neck: [124, 42], shoulder: [122, 48], hip: [120, 90],
        elbowFar: [131, 74], handFar: [154, 74],
        elbowNear: [122, 76], handNear: [146, 76],
        kneeFar: [127, 121], ankleFar: [126, 150],
        kneeNear: [121, 121], ankleNear: [120, 152],
        dumbbellNear: [146, 76],
        dumbbellFar: [154, 74],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 4,
        head: [126, 32], neck: [124, 42], shoulder: [122, 48], hip: [120, 90],
        elbowFar: [132, 74], handFar: [146, 56],
        elbowNear: [124, 76], handNear: [140, 58],
        kneeFar: [127, 121], ankleFar: [126, 150],
        kneeNear: [121, 121], ankleNear: [120, 152],
        dumbbellNear: [140, 58],
        dumbbellFar: [146, 56],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 4,
        head: [126, 32], neck: [124, 42], shoulder: [122, 48], hip: [120, 90],
        elbowFar: [131, 74], handFar: [154, 74],
        elbowNear: [122, 76], handNear: [146, 76],
        kneeFar: [127, 121], ankleFar: [126, 150],
        kneeNear: [121, 121], ankleNear: [120, 152],
        dumbbellNear: [146, 76],
        dumbbellFar: [154, 74],
      },
    ],
  },

  triceps_pushdown: {
    id: 'triceps_pushdown',
    cycleMs: 1700,
    equipment: 'cable_high',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 6,
        head: [124, 34], neck: [122, 44], shoulder: [120, 50], hip: [116, 92],
        elbowFar: [128, 76], handFar: [148, 60],
        elbowNear: [121, 78], handNear: [143, 62],
        kneeFar: [124, 122], ankleFar: [124, 150],
        kneeNear: [118, 122], ankleNear: [118, 152],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'grip',
        headAngle: 8,
        head: [124, 34], neck: [122, 44], shoulder: [120, 50], hip: [116, 92],
        elbowFar: [128, 76], handFar: [140, 102],
        elbowNear: [121, 78], handNear: [133, 104],
        kneeFar: [124, 122], ankleFar: [124, 150],
        kneeNear: [118, 122], ankleNear: [118, 152],
      },
    ],
  },

  crunch: {
    id: 'crunch',
    cycleMs: 1800,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'open',
        headAngle: -78,
        head: [70, 138], neck: [82, 141], shoulder: [92, 142], hip: [134, 142],
        elbowFar: [116, 136], handFar: [138, 136],
        elbowNear: [114, 139], handNear: [136, 139],
        kneeFar: [164, 110], ankleFar: [190, 148],
        kneeNear: [159, 112], ankleNear: [185, 150],
      },
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'open',
        headAngle: -16,
        head: [99, 100], neck: [103, 111], shoulder: [107, 118], hip: [134, 142],
        elbowFar: [130, 116], handFar: [152, 114],
        elbowNear: [128, 120], handNear: [150, 118],
        kneeFar: [164, 110], ankleFar: [190, 148],
        kneeNear: [159, 112], ankleNear: [185, 150],
      },
    ],
  },

  russian_twist: {
    id: 'russian_twist',
    cycleMs: 1450,
    equipment: 'mat',
    keyframes: [
      {
        view: 'front',
        handMode: 'grip',
        head: [127, 60], neck: [127, 71],
        shoulderL: [111, 78], shoulderR: [143, 78],
        hipL: [121, 118], hipR: [139, 118],
        elbowL: [98, 102], handL: [94, 114],
        elbowR: [144, 102], handR: [104, 114],
        kneeL: [118, 114], ankleL: [122, 144],
        kneeR: [142, 114], ankleR: [138, 144],
      },
      {
        view: 'front',
        handMode: 'grip',
        head: [133, 60], neck: [133, 71],
        shoulderL: [117, 78], shoulderR: [149, 78],
        hipL: [121, 118], hipR: [139, 118],
        elbowL: [116, 102], handL: [156, 114],
        elbowR: [162, 102], handR: [166, 114],
        kneeL: [118, 114], ankleL: [122, 144],
        kneeR: [142, 114], ankleR: [138, 144],
      },
    ],
  },

  mountain_climber: {
    id: 'mountain_climber',
    cycleMs: 950,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 70,
        head: [186, 88], neck: [175, 93], shoulder: [166, 97], hip: [118, 112],
        elbowFar: [174, 124], handFar: [176, 150],
        elbowNear: [166, 126], handNear: [168, 152],
        kneeFar: [88, 130], ankleFar: [58, 148],
        kneeNear: [146, 126], ankleNear: [124, 148],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 70,
        head: [186, 88], neck: [175, 93], shoulder: [166, 97], hip: [118, 112],
        elbowFar: [174, 124], handFar: [176, 150],
        elbowNear: [166, 126], handNear: [168, 152],
        kneeFar: [146, 126], ankleFar: [124, 148],
        kneeNear: [88, 130], ankleNear: [58, 148],
      },
    ],
  },

  leg_raise_floor: {
    id: 'leg_raise_floor',
    cycleMs: 2150,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'planted',
        headAngle: -84,
        head: [68, 140], neck: [80, 143], shoulder: [90, 144], hip: [132, 144],
        elbowFar: [104, 146], handFar: [128, 149],
        elbowNear: [102, 148], handNear: [126, 150],
        kneeFar: [164, 136], ankleFar: [196, 130],
        kneeNear: [162, 138], ankleNear: [194, 132],
      },
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'planted',
        headAngle: -84,
        head: [68, 140], neck: [80, 143], shoulder: [90, 144], hip: [132, 144],
        elbowFar: [104, 146], handFar: [128, 149],
        elbowNear: [102, 148], handNear: [126, 150],
        kneeFar: [155, 120], ankleFar: [178, 96],
        kneeNear: [152, 122], ankleNear: [175, 98],
      },
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'planted',
        headAngle: -84,
        head: [68, 140], neck: [80, 143], shoulder: [90, 144], hip: [132, 144],
        elbowFar: [104, 146], handFar: [128, 149],
        elbowNear: [102, 148], handNear: [126, 150],
        kneeFar: [136, 110], ankleFar: [138, 76],
        kneeNear: [132, 110], ankleNear: [134, 76],
      },
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'planted',
        headAngle: -84,
        head: [68, 140], neck: [80, 143], shoulder: [90, 144], hip: [132, 144],
        elbowFar: [104, 146], handFar: [128, 149],
        elbowNear: [102, 148], handNear: [126, 150],
        kneeFar: [155, 120], ankleFar: [178, 96],
        kneeNear: [152, 122], ankleNear: [175, 98],
      },
    ],
  },

  hanging_leg_raise: {
    id: 'hanging_leg_raise',
    cycleMs: 2150,
    equipment: 'pullup_bar',
    keyframes: [
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'grip',
        headAngle: 2,
        head: [112, 52], neck: [110, 62], shoulder: [108, 67], hip: [108, 103],
        elbowFar: [112, 44], handFar: [112, 22],
        elbowNear: [105, 44], handNear: [105, 22],
        kneeFar: [114, 132], ankleFar: [112, 156],
        kneeNear: [110, 132], ankleNear: [108, 156],
      },
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'grip',
        headAngle: 4,
        head: [111, 52], neck: [108, 62], shoulder: [106, 67], hip: [108, 103],
        elbowFar: [112, 44], handFar: [112, 22],
        elbowNear: [105, 44], handNear: [105, 22],
        kneeFar: [131, 121], ankleFar: [152, 137],
        kneeNear: [127, 123], ankleNear: [148, 139],
      },
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'grip',
        headAngle: 6,
        head: [111, 52], neck: [108, 62], shoulder: [106, 67], hip: [108, 103],
        elbowFar: [112, 44], handFar: [112, 22],
        elbowNear: [105, 44], handNear: [105, 22],
        kneeFar: [142, 99], ankleFar: [176, 93],
        kneeNear: [138, 101], ankleNear: [172, 95],
      },
      {
        view: 'side',
        footMode: 'pointed',
        handMode: 'grip',
        headAngle: 4,
        head: [111, 52], neck: [108, 62], shoulder: [106, 67], hip: [108, 103],
        elbowFar: [112, 44], handFar: [112, 22],
        elbowNear: [105, 44], handNear: [105, 22],
        kneeFar: [131, 121], ankleFar: [152, 137],
        kneeNear: [127, 123], ankleNear: [148, 139],
      },
    ],
  },

  plank: {
    id: 'plank',
    cycleMs: 2200,
    equipment: 'mat',
    keyframes: [
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 80,
        head: [187, 109], neck: [175, 112], shoulder: [165, 114], hip: [116, 122],
        elbowFar: [166, 147], handFar: [188, 149],
        elbowNear: [160, 149], handNear: [182, 150],
        kneeFar: [86, 134], ankleFar: [58, 148],
        kneeNear: [82, 136], ankleNear: [52, 149],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'planted',
        headAngle: 80,
        head: [187, 107], neck: [175, 110], shoulder: [165, 112], hip: [116, 120],
        elbowFar: [166, 147], handFar: [188, 149],
        elbowNear: [160, 149], handNear: [182, 150],
        kneeFar: [86, 134], ankleFar: [58, 148],
        kneeNear: [82, 136], ankleNear: [52, 149],
      },
    ],
  },

  calf_raise: {
    id: 'calf_raise',
    cycleMs: 1550,
    equipment: 'step',
    keyframes: [
      {
        view: 'side',
        footMode: 'flat',
        handMode: 'open',
        headAngle: 2,
        head: [128, 32], neck: [126, 42], shoulder: [124, 48], hip: [124, 90],
        elbowFar: [130, 74], handFar: [130, 96],
        elbowNear: [121, 74], handNear: [121, 98],
        kneeFar: [129, 119], ankleFar: [125, 146],
        kneeNear: [124, 119], ankleNear: [120, 146],
      },
      {
        view: 'side',
        footMode: 'tiptoe',
        handMode: 'open',
        headAngle: 2,
        head: [128, 23], neck: [126, 33], shoulder: [124, 39], hip: [124, 81],
        elbowFar: [130, 65], handFar: [130, 87],
        elbowNear: [121, 65], handNear: [121, 89],
        kneeFar: [129, 110], ankleFar: [126, 135],
        kneeNear: [124, 110], ankleNear: [121, 135],
      },
    ],
  },
};

function getMotionForExercise(exerciseId: string): MotionSpec {
  if (exerciseId === 'hindu_pushups') return MOTIONS.hindu_pushup;
  if (exerciseId === 'decline_pushups') return MOTIONS.decline_pushup;
  if (exerciseId === 'diamond_pushups') return MOTIONS.diamond_pushup;
  if (exerciseId === 'archer_pushups') return MOTIONS.archer_pushup;
  if (exerciseId === 'pike_pushups') return MOTIONS.pike_pushup;
  if (exerciseId.includes('pushup')) return MOTIONS.pushup;
  if (exerciseId === 'jumping_jacks') return MOTIONS.jumping_jacks;
  if (exerciseId === 'mountain_climbers') return MOTIONS.mountain_climber;
  if (exerciseId === 'russian_twist') return MOTIONS.russian_twist;
  if (exerciseId === 'leg_raises_floor') return MOTIONS.leg_raise_floor;
  if (exerciseId === 'hanging_leg_raises') return MOTIONS.hanging_leg_raise;
  if (exerciseId === 'plank_hold' || exerciseId === 'hollow_body_hold') return MOTIONS.plank;
  if (exerciseId === 'heel_touch' || exerciseId === 'cable_crunch') return MOTIONS.crunch;
  if (exerciseId === 'pullups' || exerciseId === 'chinups' || exerciseId === 'lat_pulldown') return MOTIONS.pullup;
  if (exerciseId === 'dips_chest') return MOTIONS.dip;
  if (exerciseId === 'australian_rows') return MOTIONS.australian_row;
  if (exerciseId === 'db_incline_press') return MOTIONS.incline_press;
  if (exerciseId === 'bench_press' || exerciseId === 'db_bench_press') return MOTIONS.bench_press;
  if (exerciseId.includes('fly')) return MOTIONS.fly;
  if (exerciseId.includes('bulgarian')) return MOTIONS.bulgarian_lunge;
  if (exerciseId.includes('squat') || exerciseId === 'leg_press') return MOTIONS.squat;
  if (exerciseId.includes('rdl')) return MOTIONS.rdl;
  if (exerciseId.includes('hip_thrust') || exerciseId.includes('glute_bridge')) return MOTIONS.hip_thrust;
  if (exerciseId.includes('row') || exerciseId.includes('face_pull') || exerciseId.includes('rear_delt')) return MOTIONS.row;
  if (exerciseId === 'ohp_barbell' || exerciseId === 'db_shoulder_press') return MOTIONS.ohp;
  if (exerciseId === 'lateral_raises') return MOTIONS.lateral_raise;
  if (exerciseId.includes('curl')) return MOTIONS.curl;
  if (exerciseId.includes('triceps')) return MOTIONS.triceps_pushdown;
  if (exerciseId.includes('calf')) return MOTIONS.calf_raise;
  return MOTIONS.pushup;
}

// ============================================================================
// STUDIO-ILLUSTRATED ANATOMICAL COACH ENGINE
// Directly modeled on coach-hero.jpg, coach-tee.jpg, coach-polo.jpg & coach-outdoor.jpg
// ============================================================================
const SKIN_RIM = '#BC7A52';
const SKIN_HIGHLIGHT = '#A66643';
const SKIN_LIGHT = '#8F5435';
const SKIN_BASE = '#774227';
const SKIN_SHADOW = '#542B16';
const SKIN_DEEP = '#3D1D0E';
const SKIN_FAR = '#4F2916';

const HAIR_BASE = '#151211';
const HAIR_TEXTURE = '#241E1C';
const HAIR_RIM = '#433834';

const SHORTS_NEAR = '#1E1E27';
const SHORTS_SEAM = '#323240';
const SHORTS_FAR = '#13131A';

const SHOE_UPPER = '#24242D';
const SHOE_TOP = '#3D3D4A';
const SHOE_SOLE = '#F5F5F7';

const GOLD = '#F59E0B';
const EQUIP = '#52525B';
const EQUIP_DARK = '#202027';

function buildLimbPath(
  a: Pt,
  b: Pt,
  leftW: [number, number, number, number],
  rightW: [number, number, number, number],
  capStart = 0.55,
  capEnd = 0.55,
): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.max(0.5, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const pt = (t: number, offset: number): Pt => [
    a[0] + dx * t + nx * offset,
    a[1] + dy * t + ny * offset,
  ];

  const l0 = pt(0, leftW[0]);
  const l1 = pt(0.3, leftW[1]);
  const l2 = pt(0.68, leftW[2]);
  const l3 = pt(1, leftW[3]);

  const r3 = pt(1, -rightW[3]);
  const r2 = pt(0.68, -rightW[2]);
  const r1 = pt(0.3, -rightW[1]);
  const r0 = pt(0, -rightW[0]);

  const endRadius = ((leftW[3] + rightW[3]) * 0.5) * capEnd;
  const startRadius = ((leftW[0] + rightW[0]) * 0.5) * capStart;

  const endCtrlL: Pt = [l3[0] + ux * endRadius, l3[1] + uy * endRadius];
  const endCtrlR: Pt = [r3[0] + ux * endRadius, r3[1] + uy * endRadius];
  const startCtrlR: Pt = [r0[0] - ux * startRadius, r0[1] - uy * startRadius];
  const startCtrlL: Pt = [l0[0] - ux * startRadius, l0[1] - uy * startRadius];

  return [
    `M ${fmt(l0[0])} ${fmt(l0[1])}`,
    `C ${fmt(l1[0])} ${fmt(l1[1])}, ${fmt(l2[0])} ${fmt(l2[1])}, ${fmt(l3[0])} ${fmt(l3[1])}`,
    `C ${fmt(endCtrlL[0])} ${fmt(endCtrlL[1])}, ${fmt(endCtrlR[0])} ${fmt(endCtrlR[1])}, ${fmt(r3[0])} ${fmt(r3[1])}`,
    `C ${fmt(r2[0])} ${fmt(r2[1])}, ${fmt(r1[0])} ${fmt(r1[1])}, ${fmt(r0[0])} ${fmt(r0[1])}`,
    `C ${fmt(startCtrlR[0])} ${fmt(startCtrlR[1])}, ${fmt(startCtrlL[0])} ${fmt(startCtrlL[1])}, ${fmt(l0[0])} ${fmt(l0[1])}`,
    'Z',
  ].join(' ');
}

function buildLimbCurve(
  a: Pt,
  b: Pt,
  sideSign: 1 | -1,
  tRange: [number, number, number],
  offsets: [number, number, number],
): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.max(0.5, Math.hypot(dx, dy));
  const nx = (-dy / len) * sideSign;
  const ny = (dx / len) * sideSign;
  const p0: Pt = [a[0] + dx * tRange[0] + nx * offsets[0], a[1] + dy * tRange[0] + ny * offsets[0]];
  const p1: Pt = [a[0] + dx * tRange[1] + nx * offsets[1], a[1] + dy * tRange[1] + ny * offsets[1]];
  const p2: Pt = [a[0] + dx * tRange[2] + nx * offsets[2], a[1] + dy * tRange[2] + ny * offsets[2]];
  return `M ${fmt(p0[0])} ${fmt(p0[1])} Q ${fmt(p1[0])} ${fmt(p1[1])}, ${fmt(p2[0])} ${fmt(p2[1])}`;
}

function buildShortSleeve(hip: Pt, knee: Pt, fraction = 0.45, hipW = 7.4, hemW = 6.5): string {
  const hem = lerpPt(hip, knee, fraction);
  return buildLimbPath(
    hip,
    hem,
    [hipW, hipW * 0.98, hemW * 1.02, hemW],
    [hipW, hipW * 0.98, hemW * 1.02, hemW],
    0.55,
    0.05,
  );
}

/**
 * Coach's signature brushed silver sports watch + dark onyx beaded bracelet.
 */
function renderCoachWatch(elbow: Pt, wrist: Pt) {
  const dx = wrist[0] - elbow[0];
  const dy = wrist[1] - elbow[1];
  const len = Math.max(0.5, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  const cx = lerp(elbow[0], wrist[0], 0.86);
  const cy = lerp(elbow[1], wrist[1], 0.86);
  const bx = lerp(elbow[0], wrist[0], 0.77);
  const by = lerp(elbow[1], wrist[1], 0.77);
  const w = 1.95;

  return (
    <g>
      <line
        x1={bx - nx * w}
        y1={by - ny * w}
        x2={bx + nx * w}
        y2={by + ny * w}
        stroke="#15151A"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeDasharray="0.85 0.9"
      />
      <line
        x1={cx - nx * (w + 0.12)}
        y1={cy - ny * (w + 0.12)}
        x2={cx + nx * (w + 0.12)}
        y2={cy + ny * (w + 0.12)}
        stroke="#C8C8D2"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <circle cx={cx + nx * 0.35} cy={cy + ny * 0.35} r="1.25" fill="#23232A" stroke="#DCDCE4" strokeWidth="0.55" />
    </g>
  );
}

/**
 * Sculpted anatomical hand with distinct thumb, palm & finger contour (zero mitten blobs!).
 */
function renderHand(
  elbow: Pt,
  wrist: Pt,
  mode: HandMode,
  fill: string,
  facingDir: 1 | -1 = 1,
  isSmall = false,
) {
  if (mode === 'planted') {
    const [x, y] = wrist;
    const d = facingDir;
    return (
      <g>
        <path
          d={`M ${fmt(x - d * 2.6)} ${fmt(y - 1.5)} C ${fmt(x + d * 1.8)} ${fmt(y - 2.2)}, ${fmt(x + d * 6.5)} ${fmt(y - 0.8)}, ${fmt(x + d * 11.4)} ${fmt(y + 1.1)} C ${fmt(x + d * 12.1)} ${fmt(y + 1.8)}, ${fmt(x + d * 11.6)} ${fmt(y + 2.9)}, ${fmt(x + d * 9.8)} ${fmt(y + 3.0)} L ${fmt(x + d * 3.0)} ${fmt(y + 3.0)} C ${fmt(x + d * 0.5)} ${fmt(y + 3.0)}, ${fmt(x - d * 2.0)} ${fmt(y + 2.6)}, ${fmt(x - d * 2.6)} ${fmt(y + 1.8)} Z`}
          fill={fill}
        />
        {!isSmall && (
          <path
            d={`M ${fmt(x + d * 6.8)} ${fmt(y + 1.5)} L ${fmt(x + d * 10.6)} ${fmt(y + 2.1)}`}
            stroke={SKIN_SHADOW}
            strokeWidth="0.55"
            strokeLinecap="round"
            opacity="0.55"
          />
        )}
      </g>
    );
  }

  const dx = wrist[0] - elbow[0];
  const dy = wrist[1] - elbow[1];
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const thumbSign = facingDir;

  if (mode === 'grip') {
    return (
      <g transform={`translate(${fmt(wrist[0])}, ${fmt(wrist[1])}) rotate(${fmt(angle)}) scale(1, ${thumbSign})`}>
        {/* Closed gripping athletic fist + wrapped thumb */}
        <path
          d="M -1.4 -2.2 C 0.8 -3.2, 4.4 -2.9, 5.5 -1.1 C 6.1 0.2, 5.8 2.2, 4.0 2.9 C 2.0 3.5, 0.2 3.1, -1.2 2.2 Z"
          fill={fill}
        />
        {!isSmall && (
          <>
            <path d="M 1.2 -1.9 C 2.8 -1.5, 3.6 -0.2, 3.2 1.2" fill="none" stroke={SKIN_SHADOW} strokeWidth="0.55" opacity="0.55" />
            <path d="M 4.4 -1.0 L 4.4 1.3" stroke={SKIN_SHADOW} strokeWidth="0.5" opacity="0.4" />
          </>
        )}
      </g>
    );
  }

  // Open relaxed athletic hand with clear thumb & tapered finger curve
  return (
    <g transform={`translate(${fmt(wrist[0])}, ${fmt(wrist[1])}) rotate(${fmt(angle)}) scale(1, ${thumbSign})`}>
      <path
        d="M -1.2 -2.1 C 0.8 -2.6, 2.2 -3.3, 3.9 -3.0 C 4.5 -2.8, 4.4 -1.8, 3.4 -1.4 C 5.1 -1.5, 7.4 -0.9, 8.2 0.1 C 8.6 0.8, 8.1 1.6, 6.8 1.9 C 5.0 2.4, 2.5 2.7, 0.5 2.5 C -0.8 2.3, -1.5 1.0, -1.2 -2.1 Z"
        fill={fill}
      />
      {!isSmall && (
        <path d="M 4.4 0.3 L 7.2 0.6 M 4.2 1.2 L 6.6 1.4" stroke={SKIN_SHADOW} strokeWidth="0.45" strokeLinecap="round" opacity="0.45" />
      )}
    </g>
  );
}

/**
 * Detailed athletic running/training sneakers matching coach-outdoor.jpg.
 */
function renderSideShoe(ankle: Pt, knee: Pt, mode: FootMode, facingDir: 1 | -1, isFar: boolean) {
  const [x, y] = ankle;
  const upper = isFar ? '#181820' : SHOE_UPPER;
  const sole = isFar ? '#CACAD4' : SHOE_SOLE;

  if (mode === 'tiptoe') {
    return (
      <g transform={`translate(${fmt(x)}, ${fmt(y)}) scale(${facingDir}, 1)`}>
        {!isFar && <ellipse cx="4" cy="6.2" rx="10.2" ry="2.1" fill="rgba(0,0,0,0.45)" />}
        <path
          d="M -4.2 -3.6 C -6.8 -2.2, -7.8 0.8, -5.8 3.2 L 4.5 6.0 C 8.4 6.6, 11.4 5.8, 11.6 4.2 C 11.8 2.5, 9.2 1.4, 5.2 0.2 L 1.2 -3.2 C -0.4 -4.2, -2.5 -4.4, -4.2 -3.6 Z"
          fill={upper}
          stroke={isFar ? 'none' : SHOE_TOP}
          strokeWidth="0.55"
        />
        {!isFar && (
          <path d="M 1.4 -1.4 L 5.6 1.4" stroke="#5A5A6B" strokeWidth="0.85" strokeLinecap="round" strokeDasharray="1.1 1.1" />
        )}
        <path
          d="M -5.8 2.8 L 4.4 5.6 C 8.4 6.2, 11.4 5.5, 11.6 4.4"
          fill="none"
          stroke={sole}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {!isFar && (
          <path d="M 5.4 6.4 L 10.6 5.9" stroke={GOLD} strokeWidth="1.2" strokeLinecap="round" opacity="0.88" />
        )}
      </g>
    );
  }

  if (mode === 'pointed') {
    const shinAngle = (Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]) * 180) / Math.PI;
    // Natural plantarflexion aligned with shin (points cleanly upward/forward on leg raises & hanging L-sit!)
    const angle = ankle[1] < knee[1] ? shinAngle + 34 * facingDir : shinAngle - 16 * facingDir;
    return (
      <g transform={`translate(${fmt(x)}, ${fmt(y)}) rotate(${fmt(angle)}) scale(${facingDir}, 1)`}>
        <path
          d="M -4.2 -2.6 C -5.8 -1.2, -6.2 2.4, -4.4 3.8 L 9.2 4.2 C 12.2 4.0, 13.4 2.4, 12.6 0.9 C 11.8 -0.6, 7.6 -1.0, 3.6 -2.4 C 1.2 -3.2, -2.2 -3.4, -4.2 -2.6 Z"
          fill={upper}
        />
        <path d="M -4.4 3.6 L 11.8 3.6" stroke={sole} strokeWidth="1.9" strokeLinecap="round" />
      </g>
    );
  }

  return (
    <g transform={`translate(${fmt(x)}, ${fmt(y)}) scale(${facingDir}, 1)`}>
      {!isFar && <ellipse cx="4.5" cy="5.4" rx="11.5" ry="2.2" fill="rgba(0,0,0,0.45)" />}
      {/* Heel tab + contoured trainer body */}
      <path
        d="M -4.8 -2.8 C -6.4 -1.4, -6.8 2.4, -5.2 4.2 L 10.8 4.4 C 13.6 4.2, 14.8 2.8, 14.0 1.2 C 13.2 -0.4, 8.6 -0.8, 4.4 -2.4 C 1.6 -3.4, -2.4 -3.8, -4.8 -2.8 Z"
        fill={upper}
        stroke={isFar ? 'none' : SHOE_TOP}
        strokeWidth="0.55"
      />
      {!isFar && (
        <>
          <path d="M 3.2 -1.4 L 7.6 0.2" stroke="#686878" strokeWidth="0.9" strokeLinecap="round" strokeDasharray="1.1 1.1" />
          <path d="M -3.2 1.8 Q 2.0 0.8, 7.4 2.0" fill="none" stroke="#3E3E4E" strokeWidth="0.9" strokeLinecap="round" />
        </>
      )}
      <path d="M -5.2 4.0 L 13.6 3.8" stroke={sole} strokeWidth="2.1" strokeLinecap="round" />
      {!isFar && (
        <path d="M 7.2 4.9 L 13.2 4.6" stroke={GOLD} strokeWidth="1.2" strokeLinecap="round" opacity="0.88" />
      )}
    </g>
  );
}

function renderFrontShoe(ankle: Pt, side: -1 | 1) {
  const [x, y] = ankle;
  return (
    <g transform={`translate(${fmt(x)}, ${fmt(y)}) scale(${side}, 1)`}>
      <ellipse cx="2.5" cy="5.2" rx="9" ry="2.2" fill="rgba(0,0,0,0.45)" />
      <path
        d="M -3.6 -2.4 C -4.6 -0.6, -4.8 2.6, -3.8 4.0 L 7.6 4.3 C 10.2 4.2, 11.0 2.6, 10.2 1.1 C 9.2 -0.5, 5.4 -1.0, 2.8 -2.4 C 0.8 -3.2, -2.2 -3.2, -3.6 -2.4 Z"
        fill={SHOE_UPPER}
        stroke={SHOE_TOP}
        strokeWidth="0.55"
      />
      <path d="M 0.4 -1.0 L 4.8 0.4" stroke="#717182" strokeWidth="0.95" strokeLinecap="round" strokeDasharray="1.0 1.0" />
      <path d="M -3.8 3.9 L 10.2 3.8" stroke={SHOE_SOLE} strokeWidth="2.1" strokeLinecap="round" />
      <path d="M 4.5 4.8 L 9.8 4.6" stroke={GOLD} strokeWidth="1.2" strokeLinecap="round" opacity="0.88" />
    </g>
  );
}

// ============================================================================
// HIGH-LIKENESS ILLUSTRATED COACH HEAD (Modeled on coach-hero & coach-tee.jpg!)
// ============================================================================
function renderCoachHeadFront(head: Pt, uid: string, isSmall: boolean) {
  const [x, y] = head;
  return (
    <g transform={`translate(${fmt(x)}, ${fmt(y)})`}>
      {/* Cast shadow right under jaw onto neck for instant 3D portrait depth */}
      <ellipse cx="0" cy="9.4" rx="4.0" ry="2.0" fill={SKIN_DEEP} opacity="0.46" />

      {/* Natural ears */}
      <ellipse cx="-6.15" cy="0.5" rx="1.4" ry="2.35" fill={SKIN_BASE} />
      <ellipse cx="6.15" cy="0.5" rx="1.4" ry="2.35" fill={SKIN_SHADOW} />
      <path d="M -6.3 -0.4 C -6.6 0.3, -6.5 1.2, -6.0 1.5" fill="none" stroke={SKIN_DEEP} strokeWidth="0.55" opacity="0.65" />
      <path d="M 6.3 -0.4 C 6.6 0.3, 6.5 1.2, 6.0 1.5" fill="none" stroke={SKIN_DEEP} strokeWidth="0.55" opacity="0.65" />

      {/* Sculpted angular athletic face silhouette (high cheekbones, strong defined jaw, tapered chin) */}
      <path
        d="M -6.0 -3.8 C -6.2 -0.2, -5.8 2.9, -4.7 5.4 C -3.6 7.5, -1.7 8.9, 0 9.0 C 1.7 8.9, 3.6 7.5, 4.7 5.4 C 5.8 2.9, 6.2 -0.2, 6.0 -3.8 C 5.8 -7.9, 3.6 -9.6, 0 -9.6 C -3.6 -9.6, -5.8 -7.9, -6.0 -3.8 Z"
        fill={`url(#${uid}-face)`}
      />

      {/* Studio photography rim-light along left temple/cheekbone & right jaw shadow (like coach-hero.jpg!) */}
      <path
        d="M -5.4 -2.2 C -5.5 0.8, -4.9 3.6, -3.5 6.0"
        fill="none"
        stroke={SKIN_RIM}
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity="0.42"
      />
      <path
        d="M 5.4 -2.0 C 5.4 1.2, 4.6 4.4, 2.4 7.4"
        fill="none"
        stroke={SKIN_DEEP}
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.32"
      />
      {/* Warm cheekbone & nose-bridge highlights */}
      <ellipse cx="-2.6" cy="1.7" rx="1.7" ry="1.15" fill={SKIN_HIGHLIGHT} opacity="0.3" />
      <ellipse cx="2.5" cy="1.8" rx="1.5" ry="1.05" fill={SKIN_HIGHLIGHT} opacity="0.18" />
      <path d="M -0.25 -2.2 L -0.1 2.2" stroke={SKIN_RIM} strokeWidth="1.05" strokeLinecap="round" opacity="0.42" />

      {/* Graduated temple skin-fade blending cleanly from ears into textured afro top */}
      <path
        d="M -6.0 -4.8 L -6.0 -0.2 C -5.2 -1.2, -4.9 -2.8, -5.1 -4.6 Z"
        fill={`url(#${uid}-fade)`}
      />
      <path
        d="M 6.0 -4.8 L 6.0 -0.2 C 5.2 -1.2, 4.9 -2.8, 5.1 -4.6 Z"
        fill={`url(#${uid}-fade)`}
      />

      {/* Signature Coach Short Natural Domed Afro-Fade (matching coach-hero.jpg & coach-tee.jpg!) */}
      <path
        d="M -6.1 -3.7 C -6.5 -6.2, -6.4 -9.3, -4.7 -10.8 C -3.0 -12.1, 3.0 -12.1, 4.7 -10.8 C 6.4 -9.3, 6.5 -6.2, 6.1 -3.7 L 5.1 -4.8 C 4.8 -5.7, 4.4 -6.1, 3.4 -6.1 L -3.4 -6.1 C -4.4 -6.1, -4.8 -5.7, -5.1 -4.8 Z"
        fill={HAIR_BASE}
      />
      {/* Organic natural short curly texture highlights across crown */}
      <path
        d="M -4.5 -10.3 C -2.1 -11.6, 2.1 -11.6, 4.5 -10.3"
        fill="none"
        stroke={HAIR_RIM}
        strokeWidth="1.0"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M -3.8 -8.6 Q -1.8 -9.4, 0 -8.7 Q 1.8 -9.4, 3.8 -8.6"
        fill="none"
        stroke={HAIR_TEXTURE}
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeDasharray="1.3 1.4"
        opacity="0.85"
      />

      {/* High-Likeness Editorial Portrait Features (calm focused Coach expression from coach-tee.jpg) */}
      {!isSmall && (
        <g>
          {/* Strong focused athletic brows slightly dipped toward nose bridge */}
          <path d="M -4.4 -2.0 Q -2.7 -2.6, -1.0 -1.65" fill="none" stroke="#180E09" strokeWidth="0.82" strokeLinecap="round" />
          <path d="M 1.0 -1.65 Q 2.7 -2.6, 4.4 -2.0" fill="none" stroke="#180E09" strokeWidth="0.82" strokeLinecap="round" />

          {/* Lifelike proportional eyes: muted warm sclera + crisp espresso iris + upper lash + catchlight */}
          <ellipse cx="-2.7" cy="-0.15" rx="1.2" ry="0.58" fill="#D5C8BF" opacity="0.72" />
          <ellipse cx="2.7" cy="-0.15" rx="1.2" ry="0.58" fill="#D5C8BF" opacity="0.72" />
          <circle cx="-2.65" cy="-0.15" r="0.58" fill="#170C07" />
          <circle cx="2.65" cy="-0.15" r="0.58" fill="#170C07" />
          <circle cx="-2.85" cy="-0.3" r="0.2" fill="#FFF7F0" opacity="0.88" />
          <circle cx="2.45" cy="-0.3" r="0.2" fill="#FFF7F0" opacity="0.88" />
          <path d="M -4.0 -0.35 Q -2.7 -1.0, -1.4 -0.25" fill="none" stroke="#1A0E09" strokeWidth="0.72" strokeLinecap="round" />
          <path d="M 1.4 -0.25 Q 2.7 -1.0, 4.0 -0.35" fill="none" stroke="#1A0E09" strokeWidth="0.72" strokeLinecap="round" />

          {/* Sculpted 3D nose wings & septum shadow */}
          <path d="M -1.55 2.45 Q -0.9 3.05, 0 3.05 Q 0.9 3.05, 1.55 2.45" fill="none" stroke={SKIN_DEEP} strokeWidth="0.78" strokeLinecap="round" opacity="0.75" />
          <circle cx="-0.85" cy="2.65" r="0.32" fill={SKIN_DEEP} opacity="0.65" />
          <circle cx="0.85" cy="2.65" r="0.32" fill={SKIN_DEEP} opacity="0.65" />

          {/* Defined two-tone sculpted lips (exact coach-polo/coach-tee structure!) */}
          <path d="M -2.25 4.95 Q -1.0 4.35, 0 4.65 Q 1.0 4.35, 2.25 4.95 Q 0 5.35, -2.25 4.95 Z" fill="#3C1C10" opacity="0.86" />
          <path d="M -1.85 5.25 Q 0 6.3, 1.85 5.25 Q 0 5.55, -1.85 5.25 Z" fill="#8A4F34" opacity="0.75" />
          <path d="M -0.6 5.55 L 0.6 5.55" stroke={SKIN_RIM} strokeWidth="0.4" strokeLinecap="round" opacity="0.55" />
          <path d="M -1.4 6.65 Q 0 7.1, 1.4 6.65" fill="none" stroke={SKIN_DEEP} strokeWidth="0.58" opacity="0.55" />
        </g>
      )}
    </g>
  );
}

function renderCoachHeadSide(
  head: Pt,
  angleDeg: number,
  facingDir: 1 | -1,
  uid: string,
  isSmall: boolean,
) {
  const [x, y] = head;
  return (
    <g transform={`translate(${fmt(x)}, ${fmt(y)}) scale(${facingDir}, 1) rotate(${fmt(angleDeg)})`}>
      {/* Sculpted true human side profile */}
      <path
        d="M -5.8 -4.2 C -6.8 -1.0, -6.2 3.2, -4.4 6.2 L -1.8 7.5 C 0.8 8.2, 3.8 8.4, 5.2 7.5 C 6.0 7.0, 6.2 5.9, 5.7 5.2 C 6.2 4.7, 6.3 4.1, 5.7 3.6 C 6.3 3.1, 6.3 2.4, 5.6 2.0 L 7.4 1.0 C 7.7 0.6, 7.5 -0.1, 6.8 -0.7 L 5.8 -2.3 C 6.1 -3.0, 5.9 -3.9, 5.5 -4.8 C 4.5 -7.8, 1.8 -9.6, -1.6 -9.4 C -4.2 -9.2, -5.4 -6.8, -5.8 -4.2 Z"
        fill={`url(#${uid}-face)`}
      />

      {/* Studio rim highlight along forehead, nose bridge & chin */}
      <path
        d="M 4.4 -3.2 C 5.0 -1.8, 5.2 0.2, 4.3 2.3"
        fill="none"
        stroke={SKIN_RIM}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.38"
      />
      {/* Under-jawline shadow separating chin from neck */}
      <path
        d="M -2.2 7.0 C 0.8 7.8, 3.6 7.6, 5.1 6.7"
        fill="none"
        stroke={SKIN_DEEP}
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity="0.52"
      />

      {/* Graduated temple & nape fade */}
      <path
        d="M -5.8 -2.8 C -6.2 0.5, -5.5 3.6, -4.1 6.0 L -2.6 5.2 C -3.4 2.8, -3.5 0.0, -2.6 -2.4 Z"
        fill={HAIR_BASE}
        opacity="0.34"
      />

      {/* Signature Coach Short Domed Afro-Fade (Side Profile) */}
      <path
        d="M -6.3 -3.4 C -7.4 -7.0, -5.6 -11.2, -1.2 -11.7 C 2.9 -12.1, 5.8 -9.5, 6.0 -5.4 L 4.1 -5.2 C 3.4 -4.5, 2.2 -4.2, 1.2 -3.2 C 0.5 -2.2, 0.2 -0.6, -0.4 0.5 L -1.8 0.4 C -2.2 -1.2, -3.0 -1.8, -4.4 -1.2 C -5.4 -0.8, -5.8 0.8, -5.8 2.4 C -6.5 0.5, -6.6 -1.5, -6.3 -3.4 Z"
        fill={HAIR_BASE}
      />
      <path
        d="M -5.0 -9.4 C -2.2 -11.4, 2.1 -11.4, 4.7 -8.6"
        fill="none"
        stroke={HAIR_RIM}
        strokeWidth="1.0"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M -3.6 -8.0 Q -0.5 -9.4, 3.2 -7.6"
        fill="none"
        stroke={HAIR_TEXTURE}
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeDasharray="1.3 1.4"
        opacity="0.85"
      />

      {/* Detailed ear */}
      <path
        d="M -1.6 -0.9 C -2.7 -0.9, -3.0 0.8, -2.3 2.1 C -1.8 2.8, -0.9 2.6, -0.7 1.8"
        fill={SKIN_BASE}
        stroke={SKIN_SHADOW}
        strokeWidth="0.65"
      />

      {!isSmall && (
        <g>
          <path d="M 3.2 -2.2 L 5.4 -1.9" stroke="#180E09" strokeWidth="0.82" strokeLinecap="round" />
          <ellipse cx="4.4" cy="-0.55" rx="0.75" ry="0.4" fill="#D5C8BF" opacity="0.6" />
          <circle cx="4.65" cy="-0.55" r="0.4" fill="#170C07" />
          <path d="M 3.6 -0.85 L 5.2 -0.7" stroke="#1A0E09" strokeWidth="0.68" strokeLinecap="round" />
          {/* Profile sculpted lip shading */}
          <path d="M 4.4 3.6 L 5.8 3.6" stroke="#3C1C10" strokeWidth="0.65" strokeLinecap="round" opacity="0.75" />
        </g>
      )}
    </g>
  );
}

// ============================================================================
// AUTHENTIC ZERO EXCUSE CHEST GRAPHIC (Exact overhead-lifter + ZERO EXCUSE!)
// ============================================================================
function renderZeroExcuseEmblem(cx: number, cy: number, scale = 1, rotDeg = 0, showText = true) {
  return (
    <g transform={`translate(${fmt(cx)}, ${fmt(cy)}) rotate(${fmt(rotDeg)}) scale(${fmt(scale)})`}>
      {/* Heavy overhead block/weight from coach-outdoor.jpg & coach-tee.jpg */}
      <rect x="-5.4" y="-8.4" width="10.8" height="2.7" rx="1.2" fill="#131318" />
      {/* Bent muscular arms pressing weight overhead */}
      <path
        d="M -4.2 -6.0 L -5.0 -3.2 L -2.6 -1.9 M 4.2 -6.0 L 5.0 -3.2 L 2.6 -1.9"
        fill="none"
        stroke="#131318"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Head + muscular V-taper torso */}
      <circle cx="0" cy="-4.3" r="1.2" fill="#131318" />
      <path d="M -2.7 -2.1 L 2.7 -2.1 L 1.6 1.9 L -1.6 1.9 Z" fill="#131318" />
      {/* Subtle framing side arcs */}
      <path d="M -5.8 -1.2 Q -6.8 1.2, -4.8 2.6" fill="none" stroke="#18181B" strokeWidth="0.65" opacity="0.55" />
      <path d="M 5.8 -1.2 Q 6.8 1.2, 4.8 2.6" fill="none" stroke="#18181B" strokeWidth="0.65" opacity="0.55" />
      {showText ? (
        <>
          <text
            x="0"
            y="6.4"
            textAnchor="middle"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontSize="4.9"
            fontWeight="900"
            letterSpacing="0.3"
            fill="#111116"
          >
            ZERO
          </text>
          <text
            x="0"
            y="9.7"
            textAnchor="middle"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontSize="3.1"
            fontWeight="900"
            letterSpacing="0.45"
            fill="#D97706"
          >
            EXCUSE
          </text>
        </>
      ) : (
        <>
          <rect x="-6.2" y="3.4" width="12.4" height="2.0" rx="0.7" fill="#141418" />
          <rect x="-4.6" y="6.1" width="9.2" height="1.35" rx="0.6" fill={GOLD} />
        </>
      )}
    </g>
  );
}

// ============================================================================
// EQUIPMENT RENDERER
// ============================================================================
function renderEquipment(kind: EquipmentKind) {
  switch (kind) {
    case 'mat':
      return (
        <g>
          <rect x="34" y="152" width="192" height="5.5" rx="2.75" fill="#1D1D24" stroke="#3B3B46" strokeWidth="1" />
          <line x1="42" y1="153.2" x2="218" y2="153.2" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
        </g>
      );
    case 'box_left':
      return (
        <g>
          <rect x="28" y="104" width="48" height="53" rx="6" fill={EQUIP_DARK} stroke={EQUIP} strokeWidth="1.8" />
          <line x1="36" y1="116" x2="68" y2="116" stroke={GOLD} strokeWidth="2.2" strokeOpacity="0.65" strokeLinecap="round" />
        </g>
      );
    case 'bench_flat':
      return (
        <g>
          <rect x="52" y="110" width="110" height="10.5" rx="4.5" fill={EQUIP_DARK} stroke={EQUIP} strokeWidth="1.6" />
          <line x1="68" y1="120" x2="68" y2="154" stroke={EQUIP} strokeWidth="5.5" strokeLinecap="round" />
          <line x1="146" y1="120" x2="146" y2="154" stroke={EQUIP} strokeWidth="5.5" strokeLinecap="round" />
          <line x1="58" y1="154" x2="78" y2="154" stroke="#3F3F46" strokeWidth="4" strokeLinecap="round" />
          <line x1="136" y1="154" x2="156" y2="154" stroke="#3F3F46" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 'bench_incline':
      return (
        <g>
          <line x1="80" y1="78" x2="140" y2="118" stroke={EQUIP} strokeWidth="10.5" strokeLinecap="round" />
          <line x1="138" y1="118" x2="160" y2="118" stroke={EQUIP} strokeWidth="10" strokeLinecap="round" />
          <line x1="94" y1="94" x2="94" y2="154" stroke="#3F3F46" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="148" y1="120" x2="148" y2="154" stroke="#3F3F46" strokeWidth="5.5" strokeLinecap="round" />
        </g>
      );
    case 'bench_rear_foot':
      return (
        <g>
          <rect x="44" y="114" width="52" height="10.5" rx="4.5" fill={EQUIP_DARK} stroke={EQUIP} strokeWidth="1.6" />
          <line x1="55" y1="124" x2="55" y2="154" stroke={EQUIP} strokeWidth="5" strokeLinecap="round" />
          <line x1="85" y1="124" x2="85" y2="154" stroke={EQUIP} strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case 'bench_thrust':
      return (
        <rect x="44" y="98" width="52" height="56" rx="6" fill={EQUIP_DARK} stroke={EQUIP} strokeWidth="1.8" />
      );
    case 'pullup_bar':
      return (
        <g>
          <line x1="48" y1="22" x2="212" y2="22" stroke="#B4B4BD" strokeWidth="5.2" strokeLinecap="round" />
          <line x1="56" y1="22" x2="56" y2="160" stroke="#27272E" strokeWidth="4.5" />
          <line x1="204" y1="22" x2="204" y2="160" stroke="#27272E" strokeWidth="4.5" />
        </g>
      );
    case 'low_bar':
      return (
        <g>
          <line x1="96" y1="72" x2="136" y2="72" stroke="#B4B4BD" strokeWidth="5.2" strokeLinecap="round" />
          <line x1="101" y1="72" x2="101" y2="154" stroke="#3F3F46" strokeWidth="4.5" />
          <line x1="131" y1="72" x2="131" y2="154" stroke="#3F3F46" strokeWidth="4.5" />
        </g>
      );
    case 'dip_bars':
      return (
        <g>
          <line x1="84" y1="92" x2="174" y2="92" stroke="#B4B4BD" strokeWidth="5.2" strokeLinecap="round" />
          <line x1="92" y1="92" x2="92" y2="154" stroke="#3F3F46" strokeWidth="5" />
          <line x1="166" y1="92" x2="166" y2="154" stroke="#3F3F46" strokeWidth="5" />
        </g>
      );
    case 'cable_high':
      return (
        <g>
          <line x1="186" y1="16" x2="186" y2="154" stroke="#3F3F46" strokeWidth="6.5" strokeLinecap="round" />
          <line x1="148" y1="20" x2="186" y2="20" stroke="#52525B" strokeWidth="5.5" strokeLinecap="round" />
        </g>
      );
    case 'step':
      return (
        <rect x="96" y="144" width="64" height="12" rx="3.5" fill={EQUIP_DARK} stroke={EQUIP} strokeWidth="1.6" />
      );
    default:
      return null;
  }
}

// ============================================================================
// SIDE VIEW SCULPTED ANATOMICAL RIG
// ============================================================================
function renderSideRig(p: SideRigPose, equipment: EquipmentKind, uid: string, isSmall: boolean) {
  const facingDir = p.facingDir ?? 1;
  const footMode = p.footMode ?? 'flat';
  const handMode = p.handMode ?? 'open';
  const headAngle = p.headAngle ?? autoSideHeadAngle(p.head, p.neck, facingDir);
  const skinFill = `url(#${uid}-skin)`;

  const tdx = p.shoulder[0] - p.hip[0];
  const tdy = p.shoulder[1] - p.hip[1];
  const tlen = Math.max(1, Math.hypot(tdx, tdy));
  const tux = tdx / tlen;
  const tuy = tdy / tlen;
  const backNx = tuy * facingDir;
  const backNy = -tux * facingDir;

  const torsoPt = (t: number, backOffset: number): Pt => [
    p.hip[0] + tdx * t + backNx * backOffset,
    p.hip[1] + tdy * t + backNy * backOffset,
  ];

  const waistBack = torsoPt(0.02, 5.4);
  const midBack = torsoPt(0.56, 8.6);
  const topBack = torsoPt(0.95, 6.2);
  const topCollar = torsoPt(1.05, -2.0);
  const upperChest = torsoPt(0.76, -11.0);
  const midCore = torsoPt(0.38, -7.8);
  const waistFront = torsoPt(0.02, -6.0);

  const tankPath = [
    `M ${fmt(waistBack[0])} ${fmt(waistBack[1])}`,
    `C ${fmt(torsoPt(0.28, 5.6)[0])} ${fmt(torsoPt(0.28, 5.6)[1])}, ${fmt(midBack[0])} ${fmt(midBack[1])}, ${fmt(topBack[0])} ${fmt(topBack[1])}`,
    `Q ${fmt(torsoPt(1.08, 2.4)[0])} ${fmt(torsoPt(1.08, 2.4)[1])}, ${fmt(topCollar[0])} ${fmt(topCollar[1])}`,
    `C ${fmt(torsoPt(0.95, -8.8)[0])} ${fmt(torsoPt(0.95, -8.8)[1])}, ${fmt(upperChest[0])} ${fmt(upperChest[1])}, ${fmt(midCore[0])} ${fmt(midCore[1])}`,
    `Q ${fmt(torsoPt(0.18, -6.5)[0])} ${fmt(torsoPt(0.18, -6.5)[1])}, ${fmt(waistFront[0])} ${fmt(waistFront[1])}`,
    `Q ${fmt(torsoPt(-0.04, 0)[0])} ${fmt(torsoPt(-0.04, 0)[1])}, ${fmt(waistBack[0])} ${fmt(waistBack[1])}`,
    'Z',
  ].join(' ');

  const armholePath = [
    `M ${fmt(torsoPt(1.06, 3.0)[0])} ${fmt(torsoPt(1.06, 3.0)[1])}`,
    `C ${fmt(torsoPt(0.8, 4.9)[0])} ${fmt(torsoPt(0.8, 4.9)[1])}, ${fmt(torsoPt(0.55, 1.4)[0])} ${fmt(torsoPt(0.55, 1.4)[1])}, ${fmt(torsoPt(0.58, -3.5)[0])} ${fmt(torsoPt(0.58, -3.5)[1])}`,
    `C ${fmt(torsoPt(0.75, -5.8)[0])} ${fmt(torsoPt(0.75, -5.8)[1])}, ${fmt(torsoPt(0.96, -4.4)[0])} ${fmt(torsoPt(0.96, -4.4)[1])}, ${fmt(torsoPt(1.06, -0.8)[0])} ${fmt(torsoPt(1.06, -0.8)[1])}`,
    'Z',
  ].join(' ');

  const gluteCenter = torsoPt(-0.04, 2.2);
  const torsoAngleDeg = (Math.atan2(tdy, tdx) * 180) / Math.PI + 90;
  const chestBadgePt = torsoPt(0.65, -6.1);

  const farThigh = buildLimbPath(p.hip, p.kneeFar, [6.2, 7.0, 5.2, 4.0], [6.2, 6.6, 4.9, 3.9], 0.55, 0.72);
  const farShort = buildShortSleeve(p.hip, p.kneeFar, 0.47, 7.4, 6.6);
  const farCalf = buildLimbPath(
    p.kneeFar,
    p.ankleFar,
    facingDir === 1 ? [4.1, 6.0, 3.9, 2.1] : [3.7, 3.3, 2.6, 1.9],
    facingDir === 1 ? [3.7, 3.3, 2.6, 1.9] : [4.1, 6.0, 3.9, 2.1],
    0.72,
    0.45,
  );
  const farUpperArm = buildLimbPath(p.shoulder, p.elbowFar, [4.8, 5.2, 4.2, 3.4], [4.8, 5.0, 4.0, 3.3], 0.85, 0.75);
  const farForearm = buildLimbPath(p.elbowFar, p.handFar, [3.5, 3.9, 3.0, 2.0], [3.4, 3.6, 2.7, 2.0], 0.75, 0.5);

  const nearThigh = buildLimbPath(p.hip, p.kneeNear, [7.0, 7.7, 5.8, 4.4], [7.0, 8.2, 6.1, 4.5], 0.55, 0.85);
  const nearShort = buildShortSleeve(p.hip, p.kneeNear, 0.47, 8.2, 7.1);
  const nearCalf = buildLimbPath(
    p.kneeNear,
    p.ankleNear,
    facingDir === 1 ? [4.4, 6.9, 4.2, 2.2] : [3.9, 3.5, 2.7, 2.0],
    facingDir === 1 ? [3.9, 3.5, 2.7, 2.0] : [4.4, 6.9, 4.2, 2.2],
    0.85,
    0.45,
  );
  const nearUpperArm = buildLimbPath(p.shoulder, p.elbowNear, [5.8, 6.1, 4.8, 3.8], [5.8, 5.8, 4.6, 3.7], 1.05, 0.9);
  const nearForearm = buildLimbPath(p.elbowNear, p.handNear, [3.9, 4.5, 3.3, 2.2], [3.8, 4.1, 3.0, 2.1], 0.9, 0.55);

  const neckPath = buildLimbPath(p.shoulder, p.head, [4.4, 3.9, 3.6, 3.3], [4.3, 3.8, 3.5, 3.2], 0.45, 0.38);

  return (
    <g>
      {/* 1. FAR LEG */}
      <path d={farThigh} fill={SKIN_FAR} />
      <path d={farCalf} fill={SKIN_FAR} />
      <path d={farShort} fill={SHORTS_FAR} />
      {renderSideShoe(p.ankleFar, p.kneeFar, footMode, facingDir, true)}

      {/* 2. FAR ARM */}
      <path d={farUpperArm} fill={SKIN_FAR} />
      <path d={farForearm} fill={SKIN_FAR} />
      {renderHand(p.elbowFar, p.handFar, handMode, SKIN_FAR, facingDir, isSmall)}
      {p.dumbbellFar && (
        <g>
          <rect
            x={p.dumbbellFar[0] - 5.6}
            y={p.dumbbellFar[1] - 3.0}
            width="11.2"
            height="6.0"
            rx="1.8"
            fill="#14141A"
            stroke="#3F3F48"
            strokeWidth="0.9"
          />
          <rect x={p.dumbbellFar[0] - 5.6} y={p.dumbbellFar[1] - 3.0} width="2.8" height="6.0" rx="1.2" fill="#1F1F27" stroke="#A16A10" strokeWidth="1.0" />
          <rect x={p.dumbbellFar[0] + 2.8} y={p.dumbbellFar[1] - 3.0} width="2.8" height="6.0" rx="1.2" fill="#1F1F27" stroke="#A16A10" strokeWidth="1.0" />
        </g>
      )}

      {equipment === 'cable_high' && (
        <g>
          <line
            x1="150"
            y1="20"
            x2={p.handNear[0]}
            y2={p.handNear[1]}
            stroke="#A1A1AA"
            strokeWidth="2"
            strokeDasharray="3 2"
          />
          <line
            x1={p.handNear[0] - 4.5}
            y1={p.handNear[1] - 1}
            x2={p.handNear[0] + 5.5}
            y2={p.handNear[1] + 1.5}
            stroke={GOLD}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* 3. NECK & HEAD */}
      <path d={neckPath} fill={skinFill} />
      {renderCoachHeadSide(p.head, headAngle, facingDir, uid, isSmall)}

      {/* 4. WHITE ZERO EXCUSE ATHLETIC TANK */}
      <path d={tankPath} fill={`url(#${uid}-tank)`} stroke="#D4D4DE" strokeWidth="0.85" strokeLinejoin="round" />
      <path
        d={`M ${fmt(torsoPt(0.14, -4.8)[0])} ${fmt(torsoPt(0.14, -4.8)[1])} Q ${fmt(torsoPt(0.45, -5.8)[0])} ${fmt(torsoPt(0.45, -5.8)[1])}, ${fmt(torsoPt(0.75, -8.2)[0])} ${fmt(torsoPt(0.75, -8.2)[1])}`}
        fill="none"
        stroke="#C2C2CE"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.55"
      />
      {!isSmall && renderZeroExcuseEmblem(chestBadgePt[0], chestBadgePt[1], 0.5, torsoAngleDeg, false)}
      <path d={armholePath} fill={skinFill} />

      {/* 5. NEAR LEG WITH SUBTLE MUSCLE SCULPTING */}
      <path d={nearThigh} fill={skinFill} />
      <path d={nearCalf} fill={skinFill} />
      {/* Smooth patella / knee joint blend */}
      <circle cx={p.kneeNear[0]} cy={p.kneeNear[1]} r="4.3" fill={skinFill} />
      {/* Quad & calf warm studio highlights + subtle gastrocnemius shadow */}
      <path
        d={buildLimbCurve(p.hip, p.kneeNear, facingDir === 1 ? -1 : 1, [0.42, 0.68, 0.88], [4.6, 5.2, 3.4])}
        fill="none"
        stroke={SKIN_RIM}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.38"
      />
      <path
        d={buildLimbCurve(p.kneeNear, p.ankleNear, facingDir === 1 ? 1 : -1, [0.15, 0.38, 0.72], [2.8, 4.8, 2.0])}
        fill="none"
        stroke={SKIN_HIGHLIGHT}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.32"
      />
      {!isSmall && (
        <path
          d={buildLimbCurve(p.kneeNear, p.ankleNear, facingDir === 1 ? 1 : -1, [0.22, 0.44, 0.65], [1.4, 2.6, 0.8])}
          fill="none"
          stroke={SKIN_SHADOW}
          strokeWidth="0.95"
          strokeLinecap="round"
          opacity="0.34"
        />
      )}

      {/* 6. TAILORED MATTE BLACK ATHLETIC SHORTS WITH SUBTLE SEAM & HEM DETAIL */}
      <g fill={SHORTS_NEAR}>
        <circle cx={gluteCenter[0]} cy={gluteCenter[1]} r="9.0" />
        <path d={nearShort} />
      </g>
      <path
        d={buildLimbCurve(p.hip, lerpPt(p.hip, p.kneeNear, 0.45), facingDir === 1 ? 1 : -1, [0.1, 0.5, 0.92], [6.8, 6.9, 5.9])}
        fill="none"
        stroke={SHORTS_SEAM}
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.72"
      />
      {!isSmall && (
        <path
          d={buildLimbCurve(p.hip, lerpPt(p.hip, p.kneeNear, 0.45), facingDir === 1 ? -1 : 1, [0.2, 0.55, 0.94], [0.5, 0.6, 0.5])}
          fill="none"
          stroke={SHORTS_SEAM}
          strokeWidth="0.85"
          strokeLinecap="round"
          opacity="0.55"
        />
      )}

      {renderSideShoe(p.ankleNear, p.kneeNear, footMode, facingDir, false)}

      {/* 7. SEAMLESS NEAR ARM WITH DELTOID/BICEP DEFINITION & COACH WATCH */}
      <path d={nearUpperArm} fill={skinFill} />
      <path d={nearForearm} fill={skinFill} />
      <circle cx={p.elbowNear[0]} cy={p.elbowNear[1]} r="3.8" fill={skinFill} />
      {/* Warm rim light along deltoid/bicep & forearm */}
      <path
        d={buildLimbCurve(p.shoulder, p.elbowNear, facingDir === 1 ? -1 : 1, [0.06, 0.4, 0.78], [3.6, 3.8, 2.2])}
        fill="none"
        stroke={SKIN_RIM}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.4"
      />
      {/* Subtle anatomical deltoid-bicep & tricep definition line */}
      {!isSmall && (
        <path
          d={buildLimbCurve(p.shoulder, p.elbowNear, facingDir === 1 ? 1 : -1, [0.22, 0.46, 0.7], [1.6, 1.0, 1.4])}
          fill="none"
          stroke={SKIN_SHADOW}
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.34"
        />
      )}
      <path
        d={buildLimbCurve(p.elbowNear, p.handNear, facingDir === 1 ? -1 : 1, [0.14, 0.45, 0.8], [2.2, 2.3, 1.2])}
        fill="none"
        stroke={SKIN_HIGHLIGHT}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.34"
      />
      {!isSmall && renderCoachWatch(p.elbowNear, p.handNear)}
      {renderHand(p.elbowNear, p.handNear, handMode, skinFill, facingDir, isSmall)}

      {/* 8. WEIGHTS */}
      {p.barbell && (
        <g>
          <circle cx={p.barbell[0]} cy={p.barbell[1]} r="13" fill="#14141A" stroke={GOLD} strokeWidth="2.6" />
          <circle cx={p.barbell[0]} cy={p.barbell[1]} r="8" fill="none" stroke="#2A2A34" strokeWidth="1.2" />
          <circle cx={p.barbell[0]} cy={p.barbell[1]} r="3.2" fill="#A1A1AA" />
        </g>
      )}
      {p.dumbbellNear && (
        <g>
          <rect
            x={p.dumbbellNear[0] - 6.8}
            y={p.dumbbellNear[1] - 3.6}
            width="13.6"
            height="7.2"
            rx="2.2"
            fill="#1A1A22"
            stroke="#52525E"
            strokeWidth="1.1"
          />
          <rect x={p.dumbbellNear[0] - 6.8} y={p.dumbbellNear[1] - 3.6} width="3.4" height="7.2" rx="1.4" fill="#272730" stroke={GOLD} strokeWidth="1.2" />
          <rect x={p.dumbbellNear[0] + 3.4} y={p.dumbbellNear[1] - 3.6} width="3.4" height="7.2" rx="1.4" fill="#272730" stroke={GOLD} strokeWidth="1.2" />
        </g>
      )}
    </g>
  );
}

// ============================================================================
// FRONT VIEW SCULPTED ANATOMICAL RIG (Modeled on coach-outdoor.jpg & coach-hero.jpg!)
// ============================================================================
function renderFrontRig(p: FrontRigPose, equipment: EquipmentKind, uid: string, isSmall: boolean) {
  const handMode = p.handMode ?? 'open';
  const skinFill = `url(#${uid}-skin)`;
  const chestX = (p.shoulderL[0] + p.shoulderR[0]) * 0.5;
  const shoulderY = (p.shoulderL[1] + p.shoulderR[1]) * 0.5;
  const hipX = (p.hipL[0] + p.hipR[0]) * 0.5;
  const hipY = (p.hipL[1] + p.hipR[1]) * 0.5;

  const waistHalf = Math.max(8, (p.hipR[0] - p.hipL[0]) * 0.5 + 2.4);

  // Naturally sloped muscular trapezius flowing cleanly into rounded deltoids (matching coach-hero.jpg!)
  const trapsPath = [
    `M ${fmt(p.neck[0] - 4.1)} ${fmt(p.neck[1] - 3.2)}`,
    `C ${fmt(p.neck[0] - 6.8)} ${fmt(p.neck[1] + 0.6)}, ${fmt(p.shoulderL[0] + 5.8)} ${fmt(p.shoulderL[1] - 5.2)}, ${fmt(p.shoulderL[0] + 0.4)} ${fmt(p.shoulderL[1] - 3.2)}`,
    `C ${fmt(p.shoulderL[0] - 2.4)} ${fmt(p.shoulderL[1] - 1.4)}, ${fmt(p.shoulderL[0] - 3.0)} ${fmt(p.shoulderL[1] + 2.5)}, ${fmt(p.shoulderL[0] + 2.5)} ${fmt(p.shoulderL[1] + 6.5)}`,
    `L ${fmt(p.shoulderL[0] + 5.0)} ${fmt(p.shoulderL[1] + 13)}`,
    `L ${fmt(p.shoulderR[0] - 5.0)} ${fmt(p.shoulderR[1] + 13)}`,
    `L ${fmt(p.shoulderR[0] - 2.5)} ${fmt(p.shoulderR[1] + 6.5)}`,
    `C ${fmt(p.shoulderR[0] + 3.0)} ${fmt(p.shoulderR[1] + 2.5)}, ${fmt(p.shoulderR[0] + 2.4)} ${fmt(p.shoulderR[1] - 1.4)}, ${fmt(p.shoulderR[0] - 0.4)} ${fmt(p.shoulderR[1] - 3.2)}`,
    `C ${fmt(p.shoulderR[0] - 5.8)} ${fmt(p.shoulderR[1] - 5.2)}, ${fmt(p.neck[0] + 6.8)} ${fmt(p.neck[1] + 0.6)}, ${fmt(p.neck[0] + 4.1)} ${fmt(p.neck[1] - 3.2)}`,
    'Z',
  ].join(' ');

  // Fitted White ZERO EXCUSE Tank Top (straps follow sloped traps naturally!)
  const strapOuterL: Pt = [p.shoulderL[0] + 3.8, p.shoulderL[1] - 4.2];
  const strapInnerL: Pt = [chestX - 6.4, shoulderY - 5.4];
  const strapInnerR: Pt = [chestX + 6.4, shoulderY - 5.4];
  const strapOuterR: Pt = [p.shoulderR[0] - 3.8, p.shoulderR[1] - 4.2];

  const latL: Pt = [p.shoulderL[0] + 3.8, lerp(shoulderY, hipY, 0.34)];
  const latR: Pt = [p.shoulderR[0] - 3.8, lerp(shoulderY, hipY, 0.34)];
  const hemL: Pt = [hipX - waistHalf, hipY + 1.5];
  const hemR: Pt = [hipX + waistHalf, hipY + 1.5];

  const tankFrontPath = [
    `M ${fmt(strapOuterL[0])} ${fmt(strapOuterL[1])}`,
    `L ${fmt(strapInnerL[0])} ${fmt(strapInnerL[1])}`,
    `C ${fmt(chestX - 5.6)} ${fmt(shoulderY + 8.4)}, ${fmt(chestX + 5.6)} ${fmt(shoulderY + 8.4)}, ${fmt(strapInnerR[0])} ${fmt(strapInnerR[1])}`,
    `L ${fmt(strapOuterR[0])} ${fmt(strapOuterR[1])}`,
    `C ${fmt(p.shoulderR[0] - 6.2)} ${fmt(lerp(shoulderY, hipY, 0.16))}, ${fmt(p.shoulderR[0] - 5.4)} ${fmt(lerp(shoulderY, hipY, 0.28))}, ${fmt(latR[0])} ${fmt(latR[1])}`,
    `C ${fmt(lerp(latR[0], hemR[0], 0.5) - 0.5)} ${fmt(lerp(latR[1], hemR[1], 0.5))}, ${fmt(hemR[0] - 0.4)} ${fmt(hemR[1] - 4)}, ${fmt(hemR[0])} ${fmt(hemR[1])}`,
    `Q ${fmt(hipX)} ${fmt(hipY + 3.5)}, ${fmt(hemL[0])} ${fmt(hemL[1])}`,
    `C ${fmt(hemL[0] + 0.4)} ${fmt(hemL[1] - 4)}, ${fmt(lerp(latL[0], hemL[0], 0.5) + 0.5)} ${fmt(lerp(latL[1], hemL[1], 0.5))}, ${fmt(latL[0])} ${fmt(latL[1])}`,
    `C ${fmt(p.shoulderL[0] + 5.4)} ${fmt(lerp(shoulderY, hipY, 0.28))}, ${fmt(p.shoulderL[0] + 6.2)} ${fmt(lerp(shoulderY, hipY, 0.16))}, ${fmt(strapOuterL[0])} ${fmt(strapOuterL[1])}`,
    'Z',
  ].join(' ');

  // Tailored Matte Black Athletic Shorts
  const shortL = buildShortSleeve(p.hipL, p.kneeL, 0.4, 6.7, 6.0);
  const shortR = buildShortSleeve(p.hipR, p.kneeR, 0.4, 6.7, 6.0);
  const pelvisPath = [
    `M ${fmt(p.hipL[0] - 6.0)} ${fmt(p.hipL[1] - 1.5)}`,
    `L ${fmt(p.hipR[0] + 6.0)} ${fmt(p.hipR[1] - 1.5)}`,
    `L ${fmt(p.hipR[0] + 5.6)} ${fmt(p.hipR[1] + 9.0)}`,
    `Q ${fmt(hipX)} ${fmt(hipY + 10.6)}, ${fmt(p.hipL[0] - 5.6)} ${fmt(p.hipL[1] + 9.0)}`,
    'Z',
  ].join(' ');

  // Sculpted seamless limbs with anatomical muscle taper & smooth joint caps
  const thighL = buildLimbPath(p.hipL, p.kneeL, [6.0, 7.0, 5.1, 3.9], [5.6, 6.1, 4.6, 3.8], 0.55, 0.8);
  const thighR = buildLimbPath(p.hipR, p.kneeR, [5.6, 6.1, 4.6, 3.8], [6.0, 7.0, 5.1, 3.9], 0.55, 0.8);
  const calfL = buildLimbPath(p.kneeL, p.ankleL, [3.8, 5.2, 3.5, 2.1], [3.7, 4.6, 3.0, 2.0], 0.8, 0.45);
  const calfR = buildLimbPath(p.kneeR, p.ankleR, [3.7, 4.6, 3.0, 2.0], [3.8, 5.2, 3.5, 2.1], 0.8, 0.45);

  const upperArmL = buildLimbPath(p.shoulderL, p.elbowL, [5.0, 5.3, 4.3, 3.4], [4.9, 5.0, 4.1, 3.3], 1.15, 0.9);
  const upperArmR = buildLimbPath(p.shoulderR, p.elbowR, [4.9, 5.0, 4.1, 3.3], [5.0, 5.3, 4.3, 3.4], 1.15, 0.9);
  const forearmL = buildLimbPath(p.elbowL, p.handL, [3.5, 4.1, 3.0, 2.1], [3.4, 3.8, 2.8, 2.0], 0.9, 0.55);
  const forearmR = buildLimbPath(p.elbowR, p.handR, [3.4, 3.8, 2.8, 2.0], [3.5, 4.1, 3.0, 2.1], 0.9, 0.55);

  const neckPath = buildLimbPath([chestX, shoulderY], p.head, [3.8, 3.6, 3.5, 3.3], [3.8, 3.6, 3.5, 3.3], 0.35, 0.35);

  const emblemY = lerp(shoulderY, hipY, 0.54);

  return (
    <g>
      {/* 1. BARBELL behind/in hands */}
      {p.barbell && (
        <g>
          <line
            x1={p.barbell[0][0] - 20}
            y1={p.barbell[0][1]}
            x2={p.barbell[1][0] + 20}
            y2={p.barbell[1][1]}
            stroke="#A1A1AA"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <rect x={p.barbell[0][0] - 26} y={p.barbell[0][1] - 11} width="8" height="22" rx="2.4" fill="#18181F" stroke={GOLD} strokeWidth="1.9" />
          <rect x={p.barbell[1][0] + 18} y={p.barbell[1][1] - 11} width="8" height="22" rx="2.4" fill="#18181F" stroke={GOLD} strokeWidth="1.9" />
        </g>
      )}

      {/* 2. SCULPTED SEAMLESS LEGS + QUAD/KNEE/CALF DEFINITION */}
      <path d={thighL} fill={skinFill} />
      <path d={thighR} fill={skinFill} />
      <path d={calfL} fill={skinFill} />
      <path d={calfR} fill={skinFill} />
      {/* Studio quad highlights & subtle kneecap shading */}
      <path
        d={buildLimbCurve(p.hipL, p.kneeL, 1, [0.42, 0.65, 0.88], [3.4, 4.1, 2.4])}
        fill="none"
        stroke={SKIN_RIM}
        strokeWidth="1.45"
        strokeLinecap="round"
        opacity="0.38"
      />
      <path
        d={buildLimbCurve(p.hipR, p.kneeR, -1, [0.42, 0.65, 0.88], [3.4, 4.1, 2.4])}
        fill="none"
        stroke={SKIN_HIGHLIGHT}
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.28"
      />
      {!isSmall && (
        <>
          <path
            d={`M ${fmt(p.kneeL[0] - 2.0)} ${fmt(p.kneeL[1] + 1.2)} Q ${fmt(p.kneeL[0])} ${fmt(p.kneeL[1] + 2.4)}, ${fmt(p.kneeL[0] + 2.0)} ${fmt(p.kneeL[1] + 1.2)}`}
            fill="none"
            stroke={SKIN_SHADOW}
            strokeWidth="0.75"
            strokeLinecap="round"
            opacity="0.4"
          />
          <path
            d={`M ${fmt(p.kneeR[0] - 2.0)} ${fmt(p.kneeR[1] + 1.2)} Q ${fmt(p.kneeR[0])} ${fmt(p.kneeR[1] + 2.4)}, ${fmt(p.kneeR[0] + 2.0)} ${fmt(p.kneeR[1] + 1.2)}`}
            fill="none"
            stroke={SKIN_SHADOW}
            strokeWidth="0.75"
            strokeLinecap="round"
            opacity="0.4"
          />
        </>
      )}
      {renderFrontShoe(p.ankleL, -1)}
      {renderFrontShoe(p.ankleR, 1)}

      {/* 3. TAILORED MATTE BLACK SHORTS WITH ATHLETIC SEAM & DRAWSTRING DETAIL */}
      <g fill={SHORTS_NEAR}>
        <path d={shortL} />
        <path d={shortR} />
        <path d={pelvisPath} />
      </g>
      <path
        d={buildLimbCurve(p.hipL, lerpPt(p.hipL, p.kneeL, 0.4), 1, [0.1, 0.5, 0.92], [6.2, 6.0, 5.4])}
        fill="none"
        stroke={SHORTS_SEAM}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d={buildLimbCurve(p.hipR, lerpPt(p.hipR, p.kneeR, 0.4), -1, [0.1, 0.5, 0.92], [6.2, 6.0, 5.4])}
        fill="none"
        stroke={SHORTS_SEAM}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity="0.72"
      />
      {!isSmall && (
        <path
          d={`M ${fmt(hipX - 1.2)} ${fmt(hipY + 2.6)} L ${fmt(hipX - 2.2)} ${fmt(hipY + 6.4)} M ${fmt(hipX + 1.2)} ${fmt(hipY + 2.6)} L ${fmt(hipX + 2.2)} ${fmt(hipY + 6.4)}`}
          stroke="#52525E"
          strokeWidth="0.7"
          strokeLinecap="round"
          opacity="0.7"
        />
      )}

      {/* 4. SEAMLESS UPPER BODY SKIN (Sloped Traps, Neck, Deltoids, Upper Arms) */}
      <path d={trapsPath} fill={skinFill} />
      <path d={neckPath} fill={skinFill} />
      <path d={upperArmL} fill={skinFill} />
      <path d={upperArmR} fill={skinFill} />

      {/* Anatomical sternocleidomastoid, clavicle & upper pec shading inside tank scoop! */}
      {!isSmall && (
        <g fill="none" stroke={SKIN_SHADOW} strokeLinecap="round">
          <path d={`M ${fmt(chestX - 2.2)} ${fmt(p.neck[1] - 1.5)} L ${fmt(chestX - 0.8)} ${fmt(shoulderY - 0.4)}`} strokeWidth="0.75" opacity="0.45" />
          <path d={`M ${fmt(chestX + 2.2)} ${fmt(p.neck[1] - 1.5)} L ${fmt(chestX + 0.8)} ${fmt(shoulderY - 0.4)}`} strokeWidth="0.75" opacity="0.45" />
          <path d={`M ${fmt(chestX - 5.8)} ${fmt(shoulderY - 0.8)} Q ${fmt(chestX)} ${fmt(shoulderY + 1.4)}, ${fmt(chestX + 5.8)} ${fmt(shoulderY - 0.8)}`} strokeWidth="0.85" opacity="0.52" />
          <path d={`M ${fmt(chestX)} ${fmt(shoulderY + 2.8)} L ${fmt(chestX)} ${fmt(shoulderY + 6.4)}`} strokeWidth="0.75" opacity="0.42" />
        </g>
      )}

      {/* Warm studio rim light along left/right deltoids & biceps + subtle deltoid separation */}
      <path
        d={buildLimbCurve(p.shoulderL, p.elbowL, 1, [0.05, 0.38, 0.78], [3.2, 3.4, 1.8])}
        fill="none"
        stroke={SKIN_RIM}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.42"
      />
      <path
        d={buildLimbCurve(p.shoulderR, p.elbowR, -1, [0.05, 0.38, 0.78], [3.2, 3.4, 1.8])}
        fill="none"
        stroke={SKIN_HIGHLIGHT}
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.32"
      />
      {!isSmall && (
        <>
          <path
            d={buildLimbCurve(p.shoulderL, p.elbowL, -1, [0.22, 0.45, 0.68], [1.0, 0.6, 1.2])}
            fill="none"
            stroke={SKIN_SHADOW}
            strokeWidth="0.85"
            strokeLinecap="round"
            opacity="0.32"
          />
          <path
            d={buildLimbCurve(p.shoulderR, p.elbowR, 1, [0.22, 0.45, 0.68], [1.0, 0.6, 1.2])}
            fill="none"
            stroke={SKIN_SHADOW}
            strokeWidth="0.85"
            strokeLinecap="round"
            opacity="0.32"
          />
        </>
      )}

      {/* 5. FITTED WHITE ZERO EXCUSE ATHLETIC TANK TOP WITH SUBTLE CHEST DRAPE */}
      <path d={tankFrontPath} fill={`url(#${uid}-tank)`} stroke="#D4D4DF" strokeWidth="0.85" strokeLinejoin="round" />
      <path
        d={`M ${fmt(strapInnerL[0] + 0.6)} ${fmt(strapInnerL[1] + 0.4)} C ${fmt(chestX - 5.2)} ${fmt(shoulderY + 7.6)}, ${fmt(chestX + 5.2)} ${fmt(shoulderY + 7.6)}, ${fmt(strapInnerR[0] - 0.6)} ${fmt(strapInnerR[1] + 0.4)}`}
        fill="none"
        stroke="#CACAD6"
        strokeWidth="0.8"
      />
      <path
        d={`M ${fmt(latL[0] + 2.2)} ${fmt(latL[1] + 2)} Q ${fmt(hemL[0] + 3.0)} ${fmt(lerp(latL[1], hemL[1], 0.55))}, ${fmt(hemL[0] + 2.3)} ${fmt(hemL[1] - 3)}`}
        fill="none"
        stroke="#C4C4D2"
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.54"
      />
      <path
        d={`M ${fmt(latR[0] - 2.2)} ${fmt(latR[1] + 2)} Q ${fmt(hemR[0] - 3.0)} ${fmt(lerp(latR[1], hemR[1], 0.55))}, ${fmt(hemR[0] - 2.3)} ${fmt(hemR[1] - 3)}`}
        fill="none"
        stroke="#C4C4D2"
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.54"
      />
      {renderZeroExcuseEmblem(chestX, emblemY, isSmall ? 0.7 : 0.94, 0, !isSmall)}

      {/* 6. HIGH-LIKENESS COACH FRONT HEAD */}
      {renderCoachHeadFront(p.head, uid, isSmall)}

      {/* 7. FOREARMS IN FRONT OF TORSO (Clean crossovers on Russian Twist & Fly!), WATCH & ANATOMICAL HANDS */}
      <circle cx={p.elbowL[0]} cy={p.elbowL[1]} r="3.4" fill={skinFill} />
      <circle cx={p.elbowR[0]} cy={p.elbowR[1]} r="3.4" fill={skinFill} />
      <path d={forearmL} fill={skinFill} />
      <path d={forearmR} fill={skinFill} />
      {!isSmall && renderCoachWatch(p.elbowR, p.handR)}
      {/* Anatomically inward-facing thumbs on both hands! */}
      {renderHand(p.elbowL, p.handL, handMode, skinFill, 1, isSmall)}
      {renderHand(p.elbowR, p.handR, handMode, skinFill, -1, isSmall)}

      {(equipment === 'pullup_bar' || Boolean(p.barbell)) && (
        <g fill={SKIN_LIGHT}>
          <rect x={p.handL[0] - 3.4} y={p.handL[1] - 2.6} width="6.8" height="5.0" rx="2.1" />
          <rect x={p.handR[0] - 3.4} y={p.handR[1] - 2.6} width="6.8" height="5.0" rx="2.1" />
        </g>
      )}

      {/* 8. COMPACT HEX DUMBBELLS */}
      {p.dumbbellL && (
        <g>
          <rect x={p.dumbbellL[0] - 6.8} y={p.dumbbellL[1] - 3.5} width="13.6" height="7" rx="2.2" fill="#1A1A22" stroke="#52525E" strokeWidth="1.1" />
          <rect x={p.dumbbellL[0] - 6.8} y={p.dumbbellL[1] - 3.5} width="3.3" height="7" rx="1.4" fill="#272730" stroke={GOLD} strokeWidth="1.2" />
          <rect x={p.dumbbellL[0] + 3.5} y={p.dumbbellL[1] - 3.5} width="3.3" height="7" rx="1.4" fill="#272730" stroke={GOLD} strokeWidth="1.2" />
        </g>
      )}
      {p.dumbbellR && (
        <g>
          <rect x={p.dumbbellR[0] - 6.8} y={p.dumbbellR[1] - 3.5} width="13.6" height="7" rx="2.2" fill="#1A1A22" stroke="#52525E" strokeWidth="1.1" />
          <rect x={p.dumbbellR[0] - 6.8} y={p.dumbbellR[1] - 3.5} width="3.3" height="7" rx="1.4" fill="#272730" stroke={GOLD} strokeWidth="1.2" />
          <rect x={p.dumbbellR[0] + 3.5} y={p.dumbbellR[1] - 3.5} width="3.3" height="7" rx="1.4" fill="#272730" stroke={GOLD} strokeWidth="1.2" />
        </g>
      )}
    </g>
  );
}

interface ExerciseFigureSvgProps {
  exerciseId: string;
  animated?: boolean;
  size?: 'sm' | 'lg';
}

export const ExerciseFigureSvg: React.FC<ExerciseFigureSvgProps> = ({
  exerciseId,
  animated = true,
  size = 'lg',
}) => {
  const frames = getMotionPhotoFrames(exerciseId);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [exerciseId]);

  if (frames && !photoFailed) {
    return (
      <ExerciseMotionPhoto
        frames={frames}
        cycleMs={Math.max(1600, getMotionForExercise(exerciseId).cycleMs * 1.4)}
        animated={animated}
        size={size}
        alt="Démonstration par Coach ZE"
        onError={() => setPhotoFailed(true)}
      />
    );
  }

  return <ExerciseFigureVector exerciseId={exerciseId} animated={animated} size={size} />;
};

const ExerciseFigureVector: React.FC<ExerciseFigureSvgProps> = ({
  exerciseId,
  animated = true,
  size = 'lg',
}) => {
  const uid = useId().replace(/:/g, '');
  const motion = getMotionForExercise(exerciseId);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!animated) return;
    let rafId = 0;
    let start: number | null = null;
    let lastDraw = -Infinity;
    const minInterval = size === 'sm' ? 33 : 16;
    const tick = (now: number) => {
      if (start === null) start = now;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        const elapsed = Math.max(0, now - start);
        setPhase((elapsed % motion.cycleMs) / motion.cycleMs);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animated, motion.cycleMs, exerciseId, size]);

  const pose = interpolatePose(motion.keyframes, animated ? phase : 0.12);
  const isSmall = size === 'sm';

  return (
    <svg
      viewBox="0 0 260 176"
      className={isSmall ? 'w-full h-full' : 'w-full max-w-[380px] h-auto mx-auto'}
      aria-hidden="true"
    >
      <defs>
        {/* Warm studio rim-spotlight behind the Coach */}
        <radialGradient id={`${uid}-glow`} cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isSmall ? '0.095' : '0.085'} />
          <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.036" />
          <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
        </radialGradient>

        {/* UNIFIED userSpaceOnUse studio body skin lighting — 100% seamless joints */}
        <linearGradient id={`${uid}-skin`} gradientUnits="userSpaceOnUse" x1="55" y1="12" x2="215" y2="166">
          <stop offset="0%" stopColor={SKIN_LIGHT} />
          <stop offset="55%" stopColor={SKIN_BASE} />
          <stop offset="100%" stopColor={SKIN_SHADOW} />
        </linearGradient>

        {/* Studio portrait key-light gradient (brighter left cheekbone, sculpted right jaw) */}
        <linearGradient id={`${uid}-face`} x1="15%" y1="8%" x2="88%" y2="95%">
          <stop offset="0%" stopColor={SKIN_HIGHLIGHT} />
          <stop offset="45%" stopColor={SKIN_BASE} />
          <stop offset="100%" stopColor={SKIN_SHADOW} />
        </linearGradient>

        {/* Smooth graduated skin-fade for Coach's temples */}
        <linearGradient id={`${uid}-fade`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={HAIR_BASE} stopOpacity="0.72" />
          <stop offset="100%" stopColor={HAIR_BASE} stopOpacity="0.04" />
        </linearGradient>

        {/* Crisp white ZERO EXCUSE athletic tank fabric shading */}
        <linearGradient id={`${uid}-tank`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FAFAFD" />
          <stop offset="60%" stopColor="#ECECF3" />
          <stop offset="100%" stopColor="#D5D5E0" />
        </linearGradient>
      </defs>

      <ellipse cx="130" cy="88" rx="108" ry="74" fill={`url(#${uid}-glow)`} />
      <ellipse cx="130" cy="156" rx="88" ry="6.5" fill="rgba(255,255,255,0.055)" />

      {renderEquipment(motion.equipment)}
      {pose.view === 'side'
        ? renderSideRig(pose, motion.equipment, uid, isSmall)
        : renderFrontRig(pose, motion.equipment, uid, isSmall)}
    </svg>
  );
};
