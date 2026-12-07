const { AndroidConfig, withGradleProperties } = require('expo/config-plugins');

/**
 * Restricts Android native C++/RN builds to arm64-v8a so direct sideload APKs
 * omit x86, x86_64, and legacy 32-bit armeabi-v7a shared libraries.
 */
module.exports = function withArm64Only(config) {
  return withGradleProperties(config, (gradleConfig) => {
    gradleConfig.modResults = AndroidConfig.BuildProperties.updateAndroidBuildProperty(
      gradleConfig.modResults,
      'reactNativeArchitectures',
      'arm64-v8a',
    );
    return gradleConfig;
  });
};
