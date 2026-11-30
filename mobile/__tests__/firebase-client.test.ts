import { TurboModuleRegistry } from 'react-native';
import { loadFirebase } from '../src/notifications/firebase-client';
test('une ancienne build sans Firebase reste utilisable sans importer le SDK natif', async () => {
  const native = jest.spyOn(TurboModuleRegistry, 'get').mockReturnValue(null);
  await expect(loadFirebase()).resolves.toBeNull();
  expect(native).toHaveBeenCalledWith('NativeRNFBTurboApp');
  native.mockRestore();
});
