import { EXERCISE_MAP, MUSCLE_LABELS } from '../data/exercises';
import { formatTonnageFun, getRankFromXp, getStreakRank } from '../engine/trainingEngine';
import { CompletedWorkout, MuscleGroup, UserProfile } from '../types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawHexBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const px = cx + r * Math.cos(angle);
    const py = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();
}

export async function generateShareCardDataUrl(
  workout: CompletedWorkout,
  profile: UserProfile,
  format: 'story' | 'square' = 'story',
  consecutiveDays?: number
): Promise<string> {
  const W = 1080;
  const H = format === 'story' ? 1920 : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean architectural obsidian background
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(W * 0.85, H * 0.1, 20, W * 0.85, H * 0.1, 520);
  glow1.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
  glow1.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W * 0.12, H * 0.9, 20, W * 0.12, H * 0.9, 480);
  glow2.addColorStop(0, 'rgba(225, 29, 72, 0.18)');
  glow2.addColorStop(1, 'rgba(225, 29, 72, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  roundRect(ctx, 40, 40, W - 80, H - 80, 36);
  ctx.stroke();

  const padX = 92;
  let y = format === 'story' ? 132 : 104;

  // Brand tag
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(padX, y - 34, 8, 36);
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '800 32px Impact, system-ui, sans-serif';
  ctx.fillText('ZERO EXCUSE', padX + 24, y - 4);

  const dateStr = new Date(workout.finishedAt).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.fillStyle = '#71717A';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(dateStr.toUpperCase(), W - padX, y - 4);
  ctx.textAlign = 'left';

  y += format === 'story' ? 130 : 88;

  // Headline
  ctx.fillStyle = '#FAFAFA';
  ctx.font = `900 ${format === 'story' ? 84 : 62}px Impact, 'Arial Narrow', system-ui, sans-serif`;
  const title = workout.name.toUpperCase();
  const titleLines = title.length > 24 ? [title.slice(0, 24), title.slice(24)] : [title];
  for (const line of titleLines) {
    ctx.fillText(line.trim(), padX, y);
    y += format === 'story' ? 92 : 68;
  }

  if (workout.excuseMode) {
    ctx.fillStyle = 'rgba(225, 29, 72, 0.2)';
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.65)';
    ctx.lineWidth = 2;
    roundRect(ctx, padX, y - 16, 360, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDA4AF';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('MODE ANTI-EXCUSE VALIDÉ', padX + 28, y + 16);
    y += 72;
  } else {
    y += 24;
  }

  // 3 Minimal Metric Blocks
  const gap = 24;
  const colW = (W - padX * 2 - gap * 2) / 3;
  const cardH = format === 'story' ? 210 : 168;
  const metrics = [
    { label: 'TONNAGE', value: `${workout.totalVolumeKg.toLocaleString('fr-FR')} kg`, color: '#FBBF24' },
    { label: 'SÉRIES', value: `${workout.totalSets}`, color: '#FAFAFA' },
    { label: 'RECORDS', value: `${workout.prsCount} PR`, color: '#FB7185' },
  ];

  metrics.forEach((m, i) => {
    const cx = padX + i * (colW + gap);
    ctx.fillStyle = 'rgba(24, 24, 29, 0.9)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    roundRect(ctx, cx, y, colW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#71717A';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(m.label, cx + 28, y + 52);

    ctx.fillStyle = m.color;
    ctx.font = `900 ${format === 'story' ? 46 : 38}px system-ui, sans-serif`;
    ctx.fillText(m.value, cx + 28, y + (format === 'story' ? 138 : 118));
  });

  y += cardH + (format === 'story' ? 48 : 34);

  // Equivalence Vector Spotlight
  const fun = formatTonnageFun(workout.totalVolumeKg);
  const boxH = format === 'story' ? 190 : 140;
  ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
  ctx.lineWidth = 2;
  roundRect(ctx, padX, y, W - padX * 2, boxH, 28);
  ctx.fill();
  ctx.stroke();

  drawHexBadge(ctx, padX + 82, y + boxH / 2, 44, '#F59E0B');
  ctx.fillStyle = '#FBBF24';
  ctx.font = '800 28px Impact, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KG', padX + 82, y + boxH / 2 + 10);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#FCD34D';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('ÉQUIVALENT SOULEVÉ', padX + 158, y + (format === 'story' ? 76 : 56));

  ctx.fillStyle = '#FAFAFA';
  ctx.font = `800 ${format === 'story' ? 46 : 36}px system-ui, sans-serif`;
  ctx.fillText(fun.label.toUpperCase(), padX + 158, y + (format === 'story' ? 136 : 104));

  y += boxH + (format === 'story' ? 56 : 34);

  // Muscles Worked
  const muscleSet = new Set<MuscleGroup>();
  workout.exercises.forEach((aex) => {
    const ex = EXERCISE_MAP[aex.exerciseId];
    if (ex) muscleSet.add(ex.primaryMuscle);
  });
  const muscles = Array.from(muscleSet).slice(0, 5);

  ctx.fillStyle = '#71717A';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('MUSCLES', padX, y);
  y += 26;

  let chipX = padX;
  for (const m of muscles) {
    const label = MUSCLE_LABELS[m].toUpperCase();
    ctx.font = '700 22px system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 44;
    if (chipX + tw > W - padX) {
      chipX = padX;
      y += 62;
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    roundRect(ctx, chipX, y, tw, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E4E4E7';
    ctx.fillText(label, chipX + 22, y + 32);
    chipX += tw + 14;
  }

  // Footer
  const streakRank =
    typeof consecutiveDays === 'number'
      ? getStreakRank(consecutiveDays).current
      : null;
  const fallbackRank = getRankFromXp(profile.xp).current;
  const rankLabel = streakRank
    ? `RANG ${streakRank.code} ${streakRank.title.toUpperCase()}  •  ${consecutiveDays}J D'AFFILÉE`
    : `RANG ${fallbackRank.name.toUpperCase()}`;
  const footY = H - 108;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footY - 46);
  ctx.lineTo(W - padX, footY - 46);
  ctx.stroke();

  ctx.fillStyle = '#FAFAFA';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText(`${profile.name} ${profile.handle}`, padX, footY);

  ctx.fillStyle = streakRank?.color ?? '#FBBF24';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(`${rankLabel}  •  +${workout.xpEarned} XP`, padX, footY + 36);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '900 38px Impact, system-ui, sans-serif';
  ctx.fillText('ZERO EXCUSE', W - padX, footY + 12);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}
