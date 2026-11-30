// Read only the master manifest. iOS exposes a bitrate ceiling rather than
// ExoPlayer's exact resolution selection; no variant or decoder is opened here.
export function hlsQualities(manifest: string) {
  const result = new Map<number, number>();
  for (const line of manifest.split(/\r?\n/)) {
    if (!line.startsWith('#EXT-X-STREAM-INF:')) continue;
    const resolution = /RESOLUTION=(\d+)x(\d+)/.exec(line);
    const bandwidth = /(?:^|,)BANDWIDTH=(\d+)/.exec(line.slice(18));
    if (!resolution || !bandwidth) continue;
    const height = Math.min(Number(resolution[1]), Number(resolution[2]));
    const bitrate = Number(bandwidth[1]);
    if (height > 0 && bitrate > 0)
      result.set(height, Math.max(result.get(height) || 0, bitrate));
  }
  return [...result]
    .map(([height, bitrate]) => ({ height, bitrate }))
    .sort((a, b) => a.height - b.height);
}
