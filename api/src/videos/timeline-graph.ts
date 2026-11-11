type Timeline = {
  width: number;
  height: number;
  overlap: number;
  transition: 'cut' | 'fade' | 'dissolve';
  overlay: boolean;
  timedTexts: unknown[];
  clips: {
    videoFilters: string;
    audioFilters: string;
    audio: unknown[];
    muted: boolean;
    duration: number;
  }[];
};

export function timelineGraph(
  { width, height, overlap, transition, clips, overlay, timedTexts }: Timeline,
  withAudio: boolean,
) {
  const graph: string[] = [];
  for (const [index, clip] of clips.entries()) {
    const fade = Math.min(0.2, clip.duration / 3);
    const transitionFilters =
      transition === 'fade'
        ? [
            ...(index > 0 ? [`fade=t=in:st=0:d=${fade}`] : []),
            ...(index < clips.length - 1
              ? [`fade=t=out:st=${clip.duration - fade}:d=${fade}`]
              : []),
          ]
        : [];
    graph.push(
      `[${index}:v:0]${clip.videoFilters},scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p${transitionFilters.map((filter) => ',' + filter).join('')}[v${index}]`,
    );
    if (withAudio) {
      const input =
        clip.muted || !clip.audio.length
          ? 'anullsrc=r=48000:cl=stereo'
          : `[${index}:a:0]${clip.audioFilters},aformat=sample_rates=48000:channel_layouts=stereo,apad`;
      graph.push(`${input},atrim=duration=${clip.duration}[a${index}]`);
    }
  }
  if (overlap) {
    let duration = clips[0].duration;
    for (let index = 1; index < clips.length; index++) {
      const previous = index === 1 ? 'v0' : `blend${index - 1}`;
      const last = index === clips.length - 1;
      graph.push(
        `[${previous}][v${index}]xfade=transition=fade:duration=${overlap}:offset=${(duration - overlap).toFixed(6)}[${last ? 'base' : `blend${index}`}]`,
      );
      if (withAudio)
        graph.push(
          `[${index === 1 ? 'a0' : `mix${index - 1}`}][a${index}]acrossfade=d=${overlap}[${last ? 'audio' : `mix${index}`}]`,
        );
      duration += clips[index].duration - overlap;
    }
  } else {
    const labels = clips
      .map((_, index) => `[v${index}]${withAudio ? `[a${index}]` : ''}`)
      .join('');
    graph.push(
      `${labels}concat=n=${clips.length}:v=1:a=${Number(withAudio)}[base]${withAudio ? '[audio]' : ''}`,
    );
  }
  if (overlay) {
    graph.push(
      `[${clips.length}:v:0]scale=${width}:${height},format=rgba[art]`,
    );
    graph.push(
      `[base][art]overlay=eof_action=repeat:format=auto,format=yuv420p${timedTexts.length ? ',ass=timed.ass' : ''}[edited]`,
    );
  } else
    graph.push(
      `[base]format=yuv420p${timedTexts.length ? ',ass=timed.ass' : ''}[edited]`,
    );
  return graph.join(';');
}
