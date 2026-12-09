// GitHub repository that holds your APK releases, as "owner/repo". Each release needs a tag like v1.3.0 and the .apk file attached. See BUILD_APK.md.
export const UPDATE_REPO = 'trollrap/f1-companion';

// Results and news alerts come from the GitHub push job (PUSH_SETUP.md), which works with the app closed. Checking again inside the app told the same story twice,
// so the in-app checks stay off. Set to false to bring them back.
export const SERVER_PUSH = true;
