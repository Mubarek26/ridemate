const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Sets Gradle archivesBaseName so generated APKs/AABs are named
 * RideMate-v<versionName>-release.apk instead of app-release.apk.
 */
module.exports = function withApkFilename(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    const line = '        setProperty("archivesBaseName", "RideMate-v" + versionName)';
    if (
      gradleConfig.modResults.language === 'groovy' &&
      !gradleConfig.modResults.contents.includes('archivesBaseName')
    ) {
      gradleConfig.modResults.contents = gradleConfig.modResults.contents.replace(
        /(versionName\s+["'][^"']+["'])/,
        `$1\n${line}`,
      );
    }
    return gradleConfig;
  });
};
