/**
 * Signs the Android *release* build with the upload keystore described in keystore/keystore.properties
 * (git-ignored). Without that file nothing changes and release builds stay debug-signed, which Google Play rejects.
 *
 * keystore/keystore.properties:
 *   storeFile=keystore/wellfind-upload.jks      (relative to the project root)
 *   storePassword=...
 *   keyAlias=...
 *   keyPassword=...
 */
const fs = require('node:fs');
const path = require('node:path');
const { withAppBuildGradle } = require('@expo/config-plugins');

function readProperties(file) {
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=\s][^=]*?)\s*=\s*(.*)\s*$/);
    if (m)
      out[m[1]] = m[2];
  }
  return out;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    const root = cfg.modRequest.projectRoot;
    const propsFile = path.join(root, 'keystore', 'keystore.properties');
    if (!fs.existsSync(propsFile)) {
      console.warn('[signing] keystore/keystore.properties not found: release builds will NOT be Play Store signed.');
      return cfg;
    }
    const p = readProperties(propsFile);
    for (const key of ['storeFile', 'storePassword', 'keyAlias', 'keyPassword']) {
      if (!p[key])
        throw new Error(`[signing] ${key} is missing in keystore/keystore.properties`);
    }
    const storeFile = path.resolve(root, p.storeFile).replace(/\\/g, '/');
    if (!fs.existsSync(storeFile))
      throw new Error(`[signing] keystore file not found: ${storeFile}`);

    let gradle = cfg.modResults.contents;
    if (gradle.includes('signingConfigs.release'))
      return cfg;

    const releaseBlock = `
        release {
            storeFile file('${storeFile}')
            storePassword '${p.storePassword.replace(/'/g, '\\\'')}'
            keyAlias '${p.keyAlias.replace(/'/g, '\\\'')}'
            keyPassword '${p.keyPassword.replace(/'/g, '\\\'')}'
        }`;
    // add the release signing config after the debug one
    gradle = gradle.replace(/(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/, `$1${releaseBlock}`);
    // use it for the release build type (the generated template points it at the debug key)
    gradle = gradle.replace(/(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/, '$1signingConfig signingConfigs.release');
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
