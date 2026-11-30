export function mentionedUsernames(text: string) {
  return [
    ...new Set(
      Array.from(
        text.matchAll(
          /(?:^|[^\p{L}\p{N}_@.])@([A-Za-z0-9_][A-Za-z0-9_.]{1,29})(?![A-Za-z0-9_])/gu,
        ),
        (match) => match[1].replace(/\.+$/, '').toLowerCase(),
      ).filter((value) => /^[a-z0-9_][a-z0-9_.]{1,28}[a-z0-9_]$/.test(value)),
    ),
  ].slice(0, 20);
}
