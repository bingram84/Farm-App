<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# QK Farm Management

Production web app: https://gen-lang-client-0588394786.web.app/

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Error Monitoring

The app sends sanitized production error diagnostics to Sentry only when `VITE_SENTRY_DSN` is configured. Create a Sentry project, then add its client DSN to the production environment used for web and Android builds. Optionally set `VITE_APP_VERSION` to label events by release. Do not put server secrets in Vite environment variables.

To receive email notifications, configure a Sentry Issue Alert for the project and enable email notifications in your Sentry account. Without a DSN, production error reporting is disabled.

## Google Account Sync

Sign in with the same Google account on each device. Firestore records are scoped to that account's Firebase user ID, and the rules in `firestore.rules` prevent other accounts from reading or changing them. After selecting the correct Firebase project, publish the rules with `firebase deploy --only firestore:rules`.

For the Android Capacitor app, Firebase Authentication must also allow the local WebView origin: in Firebase Console open **Authentication > Settings > Authorized domains** and ensure `localhost` is listed. The app uses `https://localhost` internally. Firestore rules deployment does not change this Authentication setting.

For safety, legacy unscoped local data and Firestore records without the matching `ownerId` are not automatically assigned to the first account that signs in. Export local data before upgrading, then import it while signed in to the intended account. Existing Firestore records already tagged with that account's Firebase user ID continue to sync.

The installed Android app uses web assets bundled into its APK; deploying the website does not update an installed APK. After web or sync changes, run `npm run cap:build`, then build and distribute a new Android APK.

Android release signing credentials are kept locally in `android/keystore.properties`, and the upload keystore belongs at `android/app/upload-keystore.jks`. Neither file is tracked by Git. To make a signed release, restore the upload keystore and create `android/keystore.properties` with `storeFile=app/upload-keystore.jks`, `storePassword`, `keyAlias`, and `keyPassword` values. Without these local files, release signing is not configured.

Farm activity attribution is optional and device-specific. A signed-in user can set a farm profile name from the Google account menu; that name is attached to new activity entries so team members sharing the account can see who added or changed a record. Publish the activity-log index with `npx firebase-tools deploy --only firestore:indexes` before using the activity list.

## Google Assistant App Actions

The Android `OPEN_APP_FEATURE` briefing and `CREATE_NOTE` field-note capabilities are declared in `android/app/src/main/res/xml/shortcuts.xml`. Each capability has a parameterized route and a fallback route so Assistant can still open the feature when it cannot extract a phrase or note. Android forwards the resulting action into the WebView after the React handler is ready; note text is read from the mapped intent extra or URI query.

Assistant recognizes App Actions only after the app capabilities are registered through Google Play. Build and upload a new Android App Bundle to a Play testing track, then test with an enrolled Google account using phrases such as "Hey Google, show me Farm Briefing on QK Farm Management" and "Hey Google, make a note in QK Farm: dam 402 delivered heifer calf." A locally sideloaded APK or a website/PWA update does not register App Actions with Assistant. If Assistant searches the web instead of opening the app, check that the latest bundle is available to the enrolled account and that Assistant is invoking the app action rather than performing a web search.
