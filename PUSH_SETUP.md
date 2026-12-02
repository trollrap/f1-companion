# Push alerts when the app is closed (free)

Android often stops an app's background checks. This setup lets a free GitHub job look for news and finished sessions and push them to your phone, so they arrive even with the app closed. It costs nothing. You do it once. If you skip it, the app works exactly as before.

## 1. Firebase file (5 minutes, free)
1. Go to https://console.firebase.google.com and press **Add project**. Name it F1 Companion. Turn Google Analytics off. Create.
2. In the project press the Android icon (**Add app**). Package name: `com.f1companion.app`. Press Register app. Download **google-services.json**.
3. Put `google-services.json` in the project folder (next to `package.json`). Do not rename it.
4. Tell Expo how to send pushes through Firebase (once): in a terminal in the project run `eas credentials`, choose Android, the `preview` build profile, **Google Service Account**, **Manage your Google Service Account Key for Push Notifications (FCM V1)**, then **Set up a Google Service Account Key for FCM V1**. When it asks for the key: in Firebase press the gear > Project settings > **Service accounts** > **Generate new private key**, and give EAS that downloaded .json file.

## 2. Build the APK again
Pushing needs the new APK (it contains the Firebase file). `git add -A`, commit, push, then `git tag v1.79.0 && git push --tags` (builds the APK in the cloud and attaches it to a GitHub release), or run `eas build -p android --profile preview`.

## 3. Get this phone's token
Open the new app > Settings > **Push alerts (app closed)** > **Get this phone's push token** > **Share or copy the token**. It looks like `ExponentPushToken[xxxxxxxx]`.

## 4. Save the token on GitHub
GitHub repository > Settings > Secrets and variables > Actions > **New repository secret**. Name `EXPO_PUSH_TOKENS`, value the token (several phones: separate with a comma).

## 5. Test
GitHub > Actions > **Push alerts** > **Run workflow**, tick **Send a test push**. A notification arrives in a few seconds.

## Choosing what you get
Edit `push-config.json` (works from the GitHub phone app). `news.sources` lists the news sites (autosport, motorsport, racefans, therace, f1, bbc, crash, mweek). `news.motoSources` adds MotoGP sites (mg-motorsport, mg-autosport, mg-crash, mg-gp, mg-bbc, mg-mweek, mg-speedweek). `news.onlyContaining` keeps only stories whose title has one of your words (for example `["Verstappen", "Hamilton"]`). `results` turns race, sprint and qualifying result alerts on or off.

## Notes
- It checks every 15 minutes Friday to Sunday and every 2 hours Monday to Thursday. GitHub can delay scheduled runs by a few minutes, so a result can arrive 5 to 20 minutes after the session. Public repositories have no limit; a private one stays inside the free 2000 minutes a month with this schedule.
- If you reinstall the app the token can change; get it again and update the secret.
- GitHub stops scheduled jobs in a repository with no activity for 60 days. Open Actions and press Enable if that ever happens.
