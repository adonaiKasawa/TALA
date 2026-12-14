import BlobUtil from 'react-native-blob-util';
const pathFor = (accountId?: string) =>
  accountId && /^[a-zA-Z0-9_-]{1,100}$/.test(accountId)
    ? `${BlobUtil.fs.dirs.DocumentDir}/tala-search-${accountId}.json`
    : null;
export async function readSearchHistory(accountId?: string): Promise<string[]> {
  const path = pathFor(accountId);
  if (!path) return [];
  try {
    const value: unknown = JSON.parse(await BlobUtil.fs.readFile(path, 'utf8'));
    return Array.isArray(value)
      ? value
          .filter(
            (v): v is string =>
              typeof v === 'string' && v.length >= 2 && v.length <= 100,
          )
          .slice(0, 20)
      : [];
  } catch {
    return [];
  }
}
export async function saveSearchHistory(
  accountId: string | undefined,
  rows: string[],
) {
  const path = pathFor(accountId);
  if (path)
    await BlobUtil.fs.writeFile(
      path,
      JSON.stringify(rows.slice(0, 20)),
      'utf8',
    );
}
