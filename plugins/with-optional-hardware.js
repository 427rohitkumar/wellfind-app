/**
 * Android derives "required" hardware features from the app (portrait-only screen, CAMERA permission).
 * Google Play then hides the app from devices without them. Declare them optional so every phone and tablet can install it.
 */
const { withAndroidManifest } = require('@expo/config-plugins');

const OPTIONAL_FEATURES = ['android.hardware.screen.portrait', 'android.hardware.camera'];

module.exports = function withOptionalHardware(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const features = manifest['uses-feature'] ?? [];
    for (const name of OPTIONAL_FEATURES) {
      const existing = features.find(f => f.$['android:name'] === name);
      if (existing)
        existing.$['android:required'] = 'false';
      else
        features.push({ $: { 'android:name': name, 'android:required': 'false' } });
    }
    manifest['uses-feature'] = features;
    return cfg;
  });
};
