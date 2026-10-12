// The only Android permissions the release build may ask for: notifications, bookings kept across
// a reboot, haptics, and AndroidX's own signature permission for the app's receivers. The rest
// (network, launcher badges) are removed by app.json's blockedPermissions and
// plugins/withReleaseNoInternet. Shared by the Jest guard and check-google-free.js.

const ALLOWED_PERMISSIONS = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
  'app.orage.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
];

// Permissions a merged manifest asks for (removed and commented-out ones left out).
function listPermissions(manifest) {
  const withoutComments = manifest.replace(/<!--[\s\S]*?-->/g, '');
  const names = [];
  for (const match of withoutComments.matchAll(/<uses-permission(?:-sdk-23)?\b[^>]*>/g)) {
    if (/tools:node="remove"/.test(match[0])) continue;
    const name = match[0].match(/android:name="([^"]+)"/);
    if (name) names.push(name[1]);
  }
  return names;
}

// Permissions in the manifest that aren't allowed.
function findUnexpectedPermissions(manifest) {
  return listPermissions(manifest).filter((name) => !ALLOWED_PERMISSIONS.includes(name));
}

module.exports = { ALLOWED_PERMISSIONS, listPermissions, findUnexpectedPermissions };
