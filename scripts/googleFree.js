// Orage ships no Google libraries (F-Droid, no tracking): no Firebase, Play Services, Play
// Install Referrer or ML Kit. expo-notifications and expo-application bring them in by default;
// patches/ removes them and package.json builds every Expo module from source (the prebuilt
// ones still carry them). Shared by the Jest guard and check-google-free.js.

const FORBIDDEN = [
  /com\.google\.firebase/,
  /com\.google\.android\.gms/,
  /com\.google\.android\.play/,
  /com\.google\.android\.c2dm/,
  /com\.google\.android\.finsky/,
  /com\.google\.android\.datatransport/,
  /com\.google\.mlkit/,
  /com\.android\.installreferrer/,
];

// Lines of `text` naming a forbidden library.
function findForbidden(text) {
  return text.split('\n').filter((line) => FORBIDDEN.some((pattern) => pattern.test(line)));
}

module.exports = { FORBIDDEN, findForbidden };
