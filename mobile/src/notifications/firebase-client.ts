// Keep native modules lazy: the app must also open before Firebase is configured
// or when Metro serves the new JS to a previous native build.
import { TurboModuleRegistry } from 'react-native';
export async function loadFirebase() {
  if (!TurboModuleRegistry.get('NativeRNFBTurboApp')) return null;
  try {
    const app = await import('@react-native-firebase/app');
    if (!app.getApps().length) return null;
    const sdk = await import('@react-native-firebase/messaging');
    return { sdk, messaging: sdk.getMessaging() };
  } catch {
    return null;
  }
}
