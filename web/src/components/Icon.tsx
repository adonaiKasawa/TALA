const paths = {
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4",
  camera: "M8 6l2-3h4l2 3h5v15H3V6ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  text: "M4 5h16M12 5v16M8 21h8",
  sticker: "M20 14V4H4v16h10ZM14 20v-6h6",
  pen: "m15 4 5 5M3 21l5-1L21 7l-5-5L3 15Z",
  scissors: "M9 9 21 3M9 15l12 6M9 9l12 12M9 15l5-5M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  image: "M3 3h18v18H3ZM3 17l6-6 5 5 3-3 4 4M16 7h.01",
  sparkles: "m12 3 2 6 6 3-6 2-2 7-2-7-7-2 7-3ZM20 3v4M18 5h4",
  speed: "M3 18a10 10 0 1 1 18 0M12 14l5-6M12 14h.01",
  close: "M6 6l12 12M18 6 6 18",
  expand: "M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5",
  chevron: "m9 5 7 7-7 7",
  panel: "M3 4h18v16H3ZM9 4v16",
  search: "M21 21l-6-6M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  messages: "M3 5h18v14H3V5Zm0 1 9 7 9-7",
  home: "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z",
  play: "m9 5 11 7-11 7Z",
  heart:
    "M20.8 5.6a5.1 5.1 0 0 0-7.2 0L12 7.2l-1.6-1.6a5.1 5.1 0 0 0-7.2 7.2L12 21l8.8-8.2a5.1 5.1 0 0 0 0-7.2Z",
  comment: "M21 11.5a8.5 8.5 0 0 1-8.5 8.5H3l2-4a8.5 8.5 0 1 1 16-4.5Z",
  bookmark: "M6 3h12v18l-6-4-6 4Z",
  share: "m14 3 7 7-7 7v-5C7 12 4 15 3 20c-1-9 3-14 11-14Z",
  user: "M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0ZM4 21v-2a8 8 0 0 1 16 0v2",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  plus: "M12 4v16M4 12h16",
  settings: "M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M9 15v6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  more: "M5 11v2M12 11v2M19 11v2",
  volume: "M4 9h4l5-5v16l-5-5H4ZM17 8a6 6 0 0 1 0 8M20 5a10 10 0 0 1 0 14",
  muted: "M4 9h4l5-5v16l-5-5H4ZM17 9l5 6M22 9l-5 6",
  pause: "M8 5v14M16 5v14",
} as const;
export type IconName = keyof typeof paths;
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
