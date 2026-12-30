import * as React from 'react';
import { Image } from 'react-native';

export const DEFAULT_TEACHER_AVATAR_MALE = require('../../../assets/default-Teacher-profile-male.png');
export const DEFAULT_TEACHER_AVATAR_FEMALE = require('../../../assets/default-Teacher-profile-female.png');
export const DEFAULT_PARENT_AVATAR = require('../../../assets/parents-with-child.png');
export const DEFAULT_STUDENT_AVATAR = require('../../../assets/student-with-book.png');
export const VERIFY_TICK_ICON = require('../../../assets/verify-tick.png');
export const UNVERIFY_TICK_ICON = require('../../../assets/un-verify-tick.png');

export function isWebViewSafeUri(uri?: string | null): boolean {
  if (!uri)
    return false;
  return /^(?:data:|https?:|file:|content:)/i.test(uri.trim());
}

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
 * Never returns raw Android release drawable names (which break `<img src>` in WebView).
 */
export function useInlinedAssetUri(asset: number): string {
  const resolvedUri = React.useMemo(
    () => Image.resolveAssetSource(asset)?.uri || '',
    [asset],
  );
  const [inlined, setInlined] = React.useState(() => (isWebViewSafeUri(resolvedUri) ? resolvedUri : ''));

  React.useEffect(() => {
    let active = true;
    if (!resolvedUri) {
      setInlined('');
      return undefined;
    }
    if (resolvedUri.startsWith('data:')) {
      setInlined(resolvedUri);
      return undefined;
    }
    if (!isWebViewSafeUri(resolvedUri)) {
      setInlined('');
      return undefined;
    }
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
          setInlined('');
      });
    return () => {
      active = false;
    };
  }, [resolvedUri]);

  return isWebViewSafeUri(inlined) ? inlined : '';
}

export function useInlinedDefaultTeacherAvatar(gender?: string | null): string {
  return useInlinedAssetUri(getDefaultTeacherAvatar(gender));
}
