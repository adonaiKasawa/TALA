import { useEffect, useState } from 'react';
/** Interpolate the media clock locally; never rerender the whole editor per VFX frame. */
export function useVfxClock(time: number, playing: boolean) {
 const [frame, setFrame] = useState({ source: time, value: time });
 useEffect(() => {
  if (!playing) return;
  const began = Date.now();
  const timer = setInterval(() => setFrame({ source: time, value: time + (Date.now() - began) / 1000 }), 1000 / 24);
  return () => clearInterval(timer);
 }, [time, playing]);
 return playing && frame.source === time ? frame.value : time;
}
