import * as React from 'react';
import { Image } from 'react-native';

export const DEFAULT_TEACHER_AVATAR_MALE = require('../../../assets/default-Teacher-profile-male.png');
export const DEFAULT_TEACHER_AVATAR_FEMALE = require('../../../assets/default-Teacher-profile-female.png');
export const VERIFY_TICK_ICON = require('../../../assets/verify-tick.png');
export const UNVERIFY_TICK_ICON = require('../../../assets/un-verify-tick.png');

/**
 * Returns default teacher profile avatar based on gender.
 * Female gets female avatar; male, other, or unset get male avatar.
 */
export function getDefaultTeacherAvatar(gender?: string | null): number {
  return String(gender ?? '').trim().toLowerCase() === 'female'
    ? DEFAULT_TEACHER_AVATAR_FEMALE
    : DEFAULT_TEACHER_AVATAR_MALE;
}

/**
 * Resolves a bundled PNG asset into a base64 data URI
 * so it displays reliably inside Leaflet WebView markers.
 */
export function useInlinedAssetUri(asset: number): string {
  const resolvedUri = React.useMemo(
    () => Image.resolveAssetSource(asset)?.uri || '',
    [asset],
  );
  const [inlined, setInlined] = React.useState(resolvedUri);

  React.useEffect(() => {
    let active = true;
    if (!resolvedUri || resolvedUri.startsWith('data:'))
      return undefined;
    fetch(resolvedUri)
      .then(res => res.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (active && typeof reader.result === 'string')
            setInlined(reader.result);
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        if (active)
          setInlined(resolvedUri);
      });
    return () => {
      active = false;
    };
  }, [resolvedUri]);

  return inlined || resolvedUri;
}

export function useInlinedDefaultTeacherAvatar(gender?: string | null): string {
  return useInlinedAssetUri(getDefaultTeacherAvatar(gender));
}
