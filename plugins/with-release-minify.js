/**
 * Enables R8 code shrinking/obfuscation and resource shrinking for Android release builds
 * so `./gradlew bundleRelease` generates `mapping.txt` and bundles deobfuscation symbols.
 */
const { withGradleProperties } = require('@expo/config-plugins');

function upsertProperty(list, key, value) {
  const existing = list.find(item => item.type === 'property' && item.key === key);
  if (existing) {
    existing.value = value;
  }
  else {
    list.push({ type: 'property', key, value });
  }
}

module.exports = function withReleaseMinify(config) {
  return withGradleProperties(config, (cfg) => {
    upsertProperty(cfg.modResults, 'android.enableMinifyInReleaseBuilds', 'true');
    upsertProperty(cfg.modResults, 'android.enableShrinkResourcesInReleaseBuilds', 'true');
    return cfg;
  });
};
