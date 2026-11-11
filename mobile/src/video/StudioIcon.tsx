import React from 'react';
import Svg, { Path } from 'react-native-svg';

const paths = {
  text: 'M4 5h16M12 5v15M8 20h8',
  stickers:
    'M14 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V5a2 2 0 0 0-2-2h-5Zm0 18v-5a2 2 0 0 1 2-2h5M7 8h.01M13 8h.01M7 11c2 2 4 2 6 0',
  draw: 'm4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4M4 16l4 4',
  effects: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',
  trim: 'M8 8 21 21M8 16 21 3M8 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm0 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  speed: 'M3 17a9 9 0 1 1 18 0M12 15l5-7M5 14l2-1M17 14l2 1',
  cover: 'M4 3h16v18H4V3Zm0 12 5-5 5 6 3-3 3 4M15 7h.01',
  framing: 'M4 1v16a3 3 0 0 0 3 3h16M1 4h16a3 3 0 0 1 3 3v16',
  timed: 'M4 6h16v13H4V6Zm3 5h4m2 0h4M7 15h10M9 3h6',
  clips: 'M3 4h7v16H3V4Zm11 0h7v16h-7V4ZM6 8h1m-1 8h1m10-8h1m-1 8h1',
};
export function StudioIcon({ name }: { name: keyof typeof paths }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
      <Path
        d={paths[name]}
        stroke="#f4eee4"
        fill="none"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
