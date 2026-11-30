import { textStyles, type TextAnimation, type TextStyleId } from './text-motion.js';
export type TimedText = { text: string; start: number; end: number; animation?: TextAnimation; style?: TextStyleId };

function clock(seconds: number) {
  const cs = Math.round(seconds * 100);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${Math.floor(cs / 360000)}:${pad(Math.floor(cs / 6000) % 60)}:${pad(Math.floor(cs / 100) % 60)}.${pad(cs % 100)}`;
}

export function timedTextAss(
  layers: TimedText[],
  width: number,
  height: number,
) {
  const fontSize = Math.max(8, Math.min(height * 0.052, width * 0.08));
  const events = layers.map(({ text, start, end, animation, style }) => {
    // Keep input as visible text. ASS tag braces and escape codes have syntax.
    const safe = text
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\\/g, '＼')
      .replace(/\{/g, '｛')
      .replace(/\}/g, '｝');
    const ms = Math.round(Math.min(.3, (end - start) / 2) * 1000);
    const x = Math.round(width / 2), y = Math.round(height * .88);
    const bgr = (hex: string) => hex.slice(5,7) + hex.slice(3,5) + hex.slice(1,3);
    const preset = textStyles.find(item => item.id === style);
    let tags = preset ? `\\1c&H${bgr(preset.color)}&\\3c&H${bgr(preset.outline)}&\\bord${preset.border}\\shad${preset.shadow}\\i${Number(preset.italic)}` : '';
    if (animation && animation !== 'none') tags += `\\fad(${ms},${ms})`;
    if (animation === 'pop' || animation === 'grow') { const scale = animation === 'pop' ? 65 : 20; tags += `\\fscx${scale}\\fscy${scale}\\t(0,${ms},\\fscx100\\fscy100)`; }
    if (animation === 'rise') tags += `\\move(${x},${Math.round(y + height * .04)},${x},${y},0,${ms})`;
    if (animation === 'slide') tags += `\\move(${Math.round(x - width * .12)},${y},${x},${y},0,${ms})`;
    return `Dialogue: 0,${clock(start)},${clock(end)},TALA,,0,0,0,,${tags ? '{' + tags + '}' : ''}${safe}`;
  });
  return [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: TALA,Arial,${fontSize.toFixed(1)},&H00FFFFFF,&H00FFFFFF,&H00101010,&H80101010,-1,0,0,0,100,100,0,0,1,2,1,2,${Math.round(width * 0.08)},${Math.round(width * 0.08)},${Math.round(height * 0.12)},1`,
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...events,
    '',
  ].join('\n');
}
