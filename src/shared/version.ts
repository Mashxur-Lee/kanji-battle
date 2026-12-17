/** Shown bottom-right in the game and logged by the server on start. Bump with package.json. */
export const VERSION = '0.9.9.9.9.9';
/**
 * 0.9.9.9.6.1: the oldest Android app that has everything the game needs. The game itself (all of it, every patch)
 * comes from the server each time the app opens — only a change to the app's own code (notifications, the voice…)
 * needs a new APK. Raise this only with such a change: older apps then show "Update the app".
 */
// (0.9.9.9.9.9: the kanji on the lock screen is the app's own code — its wallpaper and the bridge that sets it)
export const APP_NEEDS = '0.9.9.9.9.9';
/**
 * 0.9.9.9.9.9 (round 5, the owner: "lock screen changes need apk update, how am i supposed to test it if you dont release
 * apk?"): the app is built again on each merge with the same version number, so the number can't tell an old build of it
 * from a new one. The app says which build it is (KWAndroid.appBuild, none before this): under this one, at APP_NEEDS, it
 * shows "Update the app" too. Raise with the app's own appBuild when its code changes within a version.
 * (round 6: 3 - the lock screen's painting moves, and a deck's words are shown whole; round 8: 4 - a deck's words, a new
 * ten each day, the days ahead kept on the phone; round 10: 5 - the kanji written with a brush pen; round 11: 6 - the sky
 * lanterns rise into the sky; round 12: 7 - the one logo, and no marks where the lanterns hung; round 13: 8 - the game at kanjiwizards.me)
 */
export const APP_BUILD_NEEDS = 8;
