import { errorCodes, isErrorWithCode, keepLocalCopy, pick, types } from '@react-native-documents/picker';
import BlobUtil from 'react-native-blob-util';

export async function pickCover() {
  let input: string | undefined;
  let output: string | undefined;
  try {
    const [selected] = await pick({ type: [types.images] });
    if (!selected?.size || selected.size > 10485760) throw new Error('Choisissez une image de 10 Mo maximum.');
    const prefix = `${BlobUtil.fs.dirs.CacheDir}/tala-upload-cover-${Date.now()}`;
    const [copy] = await keepLocalCopy({ files: [{ uri: selected.uri, fileName: prefix.split('/').at(-1) + '.image' }], destination: 'cachesDirectory' });
    if (copy.status !== 'success') throw new Error('Impossible d’ouvrir cette image.');
    input = decodeURIComponent(copy.localUri.replace(/^file:\/\//, ''));
    const { loadImage } = await import('react-native-nitro-image');
    const image = await loadImage({ filePath: input });
    const scale = Math.min(1, 960 / Math.max(image.width, image.height));
    const resized = await image.resizeAsync(Math.max(16, Math.round(image.width * scale)), Math.max(16, Math.round(image.height * scale)));
    output = prefix + '.png';
    await resized.saveToFileAsync(output, 'png');
    if (Number((await BlobUtil.fs.stat(output)).size) > 4194304) throw new Error('Choisissez une image plus légère.');
    return output;
  } catch (error) {
    if (output) await BlobUtil.fs.unlink(output).catch(() => {});
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) return;
    throw error;
  } finally {
    if (input) await BlobUtil.fs.unlink(input).catch(() => {});
  }
}
