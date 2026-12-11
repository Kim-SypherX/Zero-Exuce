import React from 'react';
import { MuscleGroup } from '../types';
import { MuscleStatus, RecoveryState } from '../engine/trainingEngine';

interface MuscleBodyMapProps {
  heatmap: Record<MuscleGroup, MuscleStatus>;
  side: 'front' | 'back';
  selectedMuscle: MuscleGroup;
  onSelectMuscle: (m: MuscleGroup) => void;
}

const STATE_FILL: Record<RecoveryState, string> = {
  rebuilding: '#F43F5E',
  recovering: '#F59E0B',
  optimal: '#10B981',
  neglected: '#3F3F46',
};

export const MuscleBodyMap: React.FC<MuscleBodyMapProps> = ({
  heatmap,
  side,
  selectedMuscle,
  onSelectMuscle,
}) => {
  const getStyle = (m: MuscleGroup) => {
    const st = heatmap[m]?.status ?? 'neglected';
    const isSel = selectedMuscle === m;
    return {
      fill: STATE_FILL[st],
      fillOpacity: isSel ? 0.95 : st === 'neglected' ? 0.55 : 0.78,
      stroke: isSel ? '#FAFAFA' : '#09090B',
      strokeWidth: isSel ? 2.4 : 1.2,
      cursor: 'pointer',
      transition: 'all 0.2s ease',
    };
  };

  return (
    <svg viewBox="0 0 220 420" className="w-full max-w-[230px] mx-auto select-none drop-shadow-2xl">
      {/* Head & Neck base */}
      <ellipse cx="110" cy="34" rx="18" ry="22" fill="#27272A" stroke="#3F3F46" strokeWidth="1.5" />
      <rect x="100" y="54" width="20" height="16" rx="6" fill="#27272A" />

      {side === 'front' ? (
        <g>
          {/* Upper Traps accent */}
          <path
            d="M84 70 L100 62 L120 62 L136 70 L124 80 L96 80 Z"
            style={getStyle('upper_back')}
            onClick={() => onSelectMuscle('upper_back')}
          />

          {/* Side Delts (outer caps) */}
          <path
            d="M52 84 C52 72, 68 68, 76 74 L74 102 C62 104, 52 96, 52 84 Z"
            style={getStyle('side_delts')}
            onClick={() => onSelectMuscle('side_delts')}
          />
          <path
            d="M168 84 C168 72, 152 68, 144 74 L146 102 C158 104, 168 96, 168 84 Z"
            style={getStyle('side_delts')}
            onClick={() => onSelectMuscle('side_delts')}
          />

          {/* Front Delts */}
          <ellipse
            cx="75"
            cy="90"
            rx="10"
            ry="14"
            style={getStyle('front_delts')}
            onClick={() => onSelectMuscle('front_delts')}
          />
          <ellipse
            cx="145"
            cy="90"
            rx="10"
            ry="14"
            style={getStyle('front_delts')}
            onClick={() => onSelectMuscle('front_delts')}
          />

          {/* Chest (Pecs) */}
          <path
            d="M78 82 C92 78, 106 82, 108 90 L108 122 C94 126, 78 118, 75 104 Z"
            style={getStyle('chest')}
            onClick={() => onSelectMuscle('chest')}
          />
          <path
            d="M142 82 C128 78, 114 82, 112 90 L112 122 C126 126, 142 118, 145 104 Z"
            style={getStyle('chest')}
            onClick={() => onSelectMuscle('chest')}
          />

          {/* Lats peek under chest */}
          <path
            d="M74 114 L84 124 L82 152 L72 138 Z"
            style={getStyle('lats')}
            onClick={() => onSelectMuscle('lats')}
          />
          <path
            d="M146 114 L136 124 L138 152 L148 138 Z"
            style={getStyle('lats')}
            onClick={() => onSelectMuscle('lats')}
          />

          {/* Biceps */}
          <path
            d="M52 104 C62 104, 68 112, 68 128 C68 144, 60 152, 50 148 C46 134, 46 116, 52 104 Z"
            style={getStyle('biceps')}
            onClick={() => onSelectMuscle('biceps')}
          />
          <path
            d="M168 104 C158 104, 152 112, 152 128 C152 144, 160 152, 170 148 C174 134, 174 116, 168 104 Z"
            style={getStyle('biceps')}
            onClick={() => onSelectMuscle('biceps')}
          />

          {/* Forearms */}
          <path
            d="M47 152 L64 152 L56 206 L42 204 Z"
            style={getStyle('forearms')}
            onClick={() => onSelectMuscle('forearms')}
          />
          <path
            d="M173 152 L156 152 L164 206 L178 204 Z"
            style={getStyle('forearms')}
            onClick={() => onSelectMuscle('forearms')}
          />

          {/* Abs (6-pack blocks) */}
          <g style={getStyle('abs')} onClick={() => onSelectMuscle('abs')}>
            <rect x="89" y="128" width="19" height="19" rx="5" />
            <rect x="112" y="128" width="19" height="19" rx="5" />
            <rect x="90" y="150" width="18" height="19" rx="5" />
            <rect x="112" y="150" width="18" height="19" rx="5" />
            <rect x="92" y="172" width="16" height="22" rx="5" />
            <rect x="112" y="172" width="16" height="22" rx="5" />
          </g>

          {/* Pelvis / Shorts neutral band */}
          <path d="M80 198 L140 198 L146 226 L114 232 L106 232 L74 226 Z" fill="#18181B" stroke="#27272A" strokeWidth="1.2" />

          {/* Quads */}
          <path
            d="M74 228 L106 234 L103 310 C94 316, 80 314, 72 302 C68 278, 69 250, 74 228 Z"
            style={getStyle('quads')}
            onClick={() => onSelectMuscle('quads')}
          />
          <path
            d="M146 228 L114 234 L117 310 C126 316, 140 314, 148 302 C152 278, 151 250, 146 228 Z"
            style={getStyle('quads')}
            onClick={() => onSelectMuscle('quads')}
          />

          {/* Calves front view */}
          <path
            d="M76 322 L100 322 L95 392 L78 392 C72 368, 72 344, 76 322 Z"
            style={getStyle('calves')}
            onClick={() => onSelectMuscle('calves')}
          />
          <path
            d="M144 322 L120 322 L125 392 L142 392 C148 368, 148 344, 144 322 Z"
            style={getStyle('calves')}
            onClick={() => onSelectMuscle('calves')}
          />
        </g>
      ) : (
        <g>
          {/* Upper Back & Traps */}
          <path
            d="M95 62 L125 62 L144 82 L134 126 L110 144 L86 126 L76 82 Z"
            style={getStyle('upper_back')}
            onClick={() => onSelectMuscle('upper_back')}
          />

          {/* Rear Delts */}
          <ellipse
            cx="65"
            cy="92"
            rx="14"
            ry="13"
            style={getStyle('rear_delts')}
            onClick={() => onSelectMuscle('rear_delts')}
          />
          <ellipse
            cx="155"
            cy="92"
            rx="14"
            ry="13"
            style={getStyle('rear_delts')}
            onClick={() => onSelectMuscle('rear_delts')}
          />

          {/* Lats (V-Taper) */}
          <path
            d="M72 106 L94 126 L104 166 L82 162 C72 146, 68 124, 72 106 Z"
            style={getStyle('lats')}
            onClick={() => onSelectMuscle('lats')}
          />
          <path
            d="M148 106 L126 126 L116 166 L138 162 C148 146, 152 124, 148 106 Z"
            style={getStyle('lats')}
            onClick={() => onSelectMuscle('lats')}
          />

          {/* Lower Back */}
          <path
            d="M88 164 L132 164 L130 198 L90 198 Z"
            style={getStyle('lower_back')}
            onClick={() => onSelectMuscle('lower_back')}
          />

          {/* Triceps */}
          <path
            d="M50 105 C60 104, 68 112, 68 134 C66 150, 58 156, 48 150 C44 136, 44 118, 50 105 Z"
            style={getStyle('triceps')}
            onClick={() => onSelectMuscle('triceps')}
          />
          <path
            d="M170 105 C160 104, 152 112, 152 134 C154 150, 162 156, 172 150 C176 136, 176 118, 170 105 Z"
            style={getStyle('triceps')}
            onClick={() => onSelectMuscle('triceps')}
          />

          {/* Forearms back */}
          <path
            d="M46 154 L63 154 L55 206 L41 204 Z"
            style={getStyle('forearms')}
            onClick={() => onSelectMuscle('forearms')}
          />
          <path
            d="M174 154 L157 154 L165 206 L179 204 Z"
            style={getStyle('forearms')}
            onClick={() => onSelectMuscle('forearms')}
          />

          {/* Glutes */}
          <path
            d="M78 200 L109 200 L108 244 C92 248, 76 238, 74 220 Z"
            style={getStyle('glutes')}
            onClick={() => onSelectMuscle('glutes')}
          />
          <path
            d="M142 200 L111 200 L112 244 C128 248, 144 238, 146 220 Z"
            style={getStyle('glutes')}
            onClick={() => onSelectMuscle('glutes')}
          />

          {/* Hamstrings */}
          <path
            d="M75 244 L106 248 L102 312 L75 308 C71 286, 71 264, 75 244 Z"
            style={getStyle('hamstrings')}
            onClick={() => onSelectMuscle('hamstrings')}
          />
          <path
            d="M145 244 L114 248 L118 312 L145 308 C149 286, 149 264, 145 244 Z"
            style={getStyle('hamstrings')}
            onClick={() => onSelectMuscle('hamstrings')}
          />

          {/* Calves back */}
          <path
            d="M76 322 L102 322 C104 346, 98 370, 94 394 L79 394 C71 368, 70 344, 76 322 Z"
            style={getStyle('calves')}
            onClick={() => onSelectMuscle('calves')}
          />
          <path
            d="M144 322 L118 322 C116 346, 122 370, 126 394 L141 394 C149 368, 150 344, 144 322 Z"
            style={getStyle('calves')}
            onClick={() => onSelectMuscle('calves')}
          />
        </g>
      )}
    </svg>
  );
};

