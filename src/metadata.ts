import { Appearance, Dimensions, PixelRatio, Platform } from 'react-native';
import type { FeedbackMetadata } from './types';

/**
 * Device and app details React Native knows without extra native modules.
 * App version, build and user ID need the provider's `metadata` prop.
 */
export function collectMetadata(locale: string | undefined): FeedbackMetadata {
  const c = (Platform.constants ?? {}) as Record<string, unknown>;
  const rn = c.reactNativeVersion as
    | { major: number; minor: number; patch: number; prerelease?: string | null }
    | undefined;
  const win = Dimensions.get('window');
  const scr = Dimensions.get('screen');
  const device =
    Platform.OS === 'android'
      ? [c.Manufacturer ?? c.Brand, c.Model].filter(Boolean).join(' ') || undefined
      : (c.interfaceIdiom as string | undefined);

  return {
    platform: Platform.OS,
    osVersion: String(c.Release ?? c.osVersion ?? Platform.Version),
    device,
    reactNativeVersion: rn
      ? `${rn.major}.${rn.minor}.${rn.patch}${rn.prerelease ? `-${rn.prerelease}` : ''}`
      : undefined,
    // Android sizes are fractional dp (411.428…); whole points are enough here.
    windowSize: { width: Math.round(win.width), height: Math.round(win.height) },
    screenSize: { width: Math.round(scr.width), height: Math.round(scr.height) },
    pixelRatio: PixelRatio.get(),
    fontScale: PixelRatio.getFontScale(),
    colorScheme: Appearance.getColorScheme() ?? null,
    locale,
    timestamp: new Date().toISOString(),
  };
}
