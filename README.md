<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# QK Farm Management

Production web app: https://gen-lang-client-0588394786.web.app/

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy [.env.example](.env.example) to `.env` and set `GEMINI_API_KEY` for local server development
3. Run the app:
   `npm run dev`

## Server-Side Access Controls

The app's pages are a static client-side interface; private farm records are protected by Firebase services, not by hiding page URLs. Firestore rules require authentication and a matching Firebase `ownerId`, allow only the app's known collections, and deny client access to subscription and purchase-token records. Google Drive access uses Google OAuth tokens that Google verifies for each operation.

The `/api/**` endpoints are routed through Firebase Cloud Functions. Each API request must include a valid Firebase ID token; the Gemini key is read from a Functions secret, not shipped in the web bundle. For local development, the Express server mounts the same authenticated API. `npm run dev` explicitly enables development mode; `npm start` serves only a production build.

Firebase Storage rules permit access only under `users/{your-firebase-uid}/...` and deny all other paths. The current app does not directly upload files to Firebase Storage. No default account passwords are shipped; the Firebase web API key in `firebase-applet-config.json` is public client configuration, not an authentication credential.

Install the Functions dependencies with `npm install --prefix functions`. To configure Gemini for production, set the secret with `npx firebase-tools functions:secrets:set GEMINI_API_KEY`. The API, Hosting rewrite, and database/storage rules can be deployed with `npx firebase-tools deploy --only functions,hosting,firestore:rules,storage`; follow the coordinated free-tier rollout below instead of deploying them all at once. Cloud Functions deployment requires a Firebase project configured for billing. For local Functions secret testing, use the ignored `functions/.secret.local` file.

Google Play Billing is integrated but remains disabled by default until the Play Console catalog and Developer API access are configured. The app expects these four subscription products and active auto-renewing base plans:

| Product ID | Base plan ID | App plan | Price |
| --- | --- | --- | --- |
| `qk_basic_monthly` | `monthly` | Basic | $9.99/month |
| `qk_basic_qr_monthly` | `monthly` | Basic + QR | $14.99/month |
| `qk_pro_unlimited_monthly` | `monthly` | Pro Unlimited | $19.99/month |
| `qk_pro_unlimited_yearly` | `pro-unlimited-yearly` | Pro Unlimited | $199.99/year |

Use the USD prices as the US base prices and let Google Play convert them for other countries. Do not add a separate Play free-trial offer; the free tier replaces the account-based trial when enabled. In Play Console, grant the Cloud Functions runtime service account access to the app and the Play Developer API. Enable `GOOGLE_PLAY_BILLING_ENABLED` only after the matching app release and catalog are available; purchase verification uses the runtime service account and Google Play Developer API. Test purchases through a Play internal testing track before production.

`FREE_TIER_ENABLED` defaults to `false` in Functions and is enabled in production. When enabled, new accounts and existing trials become free; verified subscriptions and lifetime access are preserved. Free accounts can add up to 20 animals and have no QR access. Existing records are not deleted, including accounts already over the limit. Ordinary animal additions require sign-in and an online server check for free users; Basic and Basic + QR have a server limit of 100.

Coordinate rollout before enabling the free tier: deploy the compatible API with `FREE_TIER_ENABLED=false`, release the updated web and Android clients, and have users update and sync their offline queues. Then deploy the new Firestore rules, which require new animal documents to be created through the API. Older clients will be unable to sync new animal records after the rules change until updated; their queued records are retried by the updated app under the same account. Export a backup before updating or reinstalling, and verify offline recovery on real devices before rollout. Finally, set the Functions parameter `FREE_TIER_ENABLED=true` and redeploy Functions. Do not deploy or enable these changes without the rollout decision.

Backup restores and legacy offline-queue recovery may add records above the limit, after which ordinary additions are blocked until the count is below the plan limit. Since backup contents cannot be authenticated as previously owned records, this exception means the limit is not tamper-proof against someone deliberately importing new animals as a backup.

Android subscribers can change plans using the Google Play account that purchased their current subscription. Upgrades take effect immediately with remaining value prorated as time; downgrades and Pro monthly/yearly changes take effect at the end of the current billing period. The server verifies the replacement and refreshes the current entitlement when subscription status is loaded on any device. Test both immediate and deferred changes with Play license testers before release.

For complimentary permanent access, create a non-consumable one-time in-app product with ID `qk_farm_lifetime_access`, then generate one-time promo codes for that product in Play Console. Do not create a subscription promo code for lifetime access; subscription codes only grant a trial. Recipients should sign in to the app account they want to receive access on, redeem the code through Google Play, and reopen the Android app. The server verifies the purchase and binds its token to the first Firebase account that claims it; lifetime access then follows that account across devices. This product is not offered as a regular purchase in the app.

## Android AdMob

The Android app displays an adaptive AdMob banner for free and lifetime accounts, but not active paid subscribers. Google UMP consent is checked before ads are requested; publish the applicable consent and privacy messages in AdMob **Privacy & messaging**. A **Privacy choices** entry point appears when UMP requires one. The Android web view is sized below the native banner so navigation and dialogs remain accessible; the web/PWA keeps its existing banner placement and does not request AdMob ads.

Run `npm run cap:build` for Google test ads. Build the production Android assets with `npm run cap:build:release` to use the production banner unit. Before publishing, complete the Google Play Data safety disclosures for the Google Mobile Ads SDK and verify the app-ads.txt setup in AdMob. Test the production unit only with real releases and never click your own live ads.

Interstitials are enabled in the Android release build and disabled in other builds by default. To test on Android, set `VITE_ADMOB_INTERSTITIALS=true` and build with `VITE_ADMOB_USE_TEST_ADS=true`. The release build can request live ads from the `Farm Free Interstitial` unit. Free signed-in accounts with consent may see a preloaded ad on eligible navigation after at least three tab changes and, within an app session, three minutes between ads; there is no startup ad. A server transaction limits reservations to ten per account per UTC day, and reserves none during the final minute of the day. Failed, timed-out, or unused reservations can still count. Offline users, lifetime users, and paid subscribers do not receive interstitials.

Before any live interstitial release, review the actual navigation placement against Google's policies, and test consent changes, upgrades, account switching, offline behavior, daily limits, and ad dismissal on real Android devices. Deploy the updated reservation API before releasing the Android build.

The Android build includes the Meta Audience Network mediation adapter for banner bidding. Before enabling Meta as an AdMob bidding source, complete Meta app verification and the AdMob partnership and placement mapping, add Meta to the applicable European and US state privacy partner lists, and verify consent and privacy signals for Meta. Keep the existing Google seller entry alongside Meta's entry in the developer website's `app-ads.txt`. Test with registered test devices, Meta test mode, and Ad Inspector single-ad-source testing; a successful build alone does not verify ad serving. See [Google's Meta mediation guide](https://developers.google.com/admob/android/mediation/meta).

## Web AdSense banner

The PWA has a responsive AdSense banner for all account tiers, disabled by default. It runs only on `gen-lang-client-0588394786.web.app`; Android continues to use AdMob. Set `VITE_ADSENSE_MODE=privacy-test` at build time to load Google's tag and privacy messages without requesting the banner. Keep Auto ads off: Google's tag can otherwise place ads independently. The web sponsor settings no longer display example campaigns; any existing locally configured custom banner remains available. Google Privacy & messaging must be published and the US Do Not Sell or Share link is provided by Google's AdSense message, not a custom override.

Before enabling, wait for AdSense site approval, resolve the US message's experiment settings and European partner preview, and verify consent, revocation, and US opt-out signals in `privacy-test` mode on the approved site using Google's privacy-message test parameters. Do not click live ads. Confirm Google can review the signed-in app without exposing private farm data. Building with `VITE_ADSENSE_MODE=live` and deploying it can start live banner requests.

## Dependency Security

The root `overrides` keep Firebase Firestore and Workbox on patched `@grpc/grpc-js` and `glob` versions while their current dependency ranges still select vulnerable versions. Retain these overrides until upstream ranges are updated, and rerun `npm audit` after dependency changes. Spreadsheet imports use the SheetJS-compatible `@e965/xlsx` fork because the existing `xlsx@0.18.5` package has no published fix; `.xls` and `.xlsx` parsing should be checked when changing that dependency.

## Error Monitoring

The app sends sanitized production error diagnostics to Sentry only when `VITE_SENTRY_DSN` is configured. Create a Sentry project, then add its client DSN to the production environment used for web and Android builds. Optionally set `VITE_APP_VERSION` to label events by release. Do not put server secrets in Vite environment variables.

To receive email notifications, configure a Sentry Issue Alert for the project and enable email notifications in your Sentry account. Without a DSN, production error reporting is disabled.

## Google Account Sync

Sign in with the same Google account on each device. Firestore records are scoped to that account's Firebase user ID, and the rules in `firestore.rules` prevent other accounts from reading or changing them. Publish the rules with `npx firebase-tools deploy --only firestore:rules` only after the updated API and clients are ready, as described in the free-tier rollout above.

For the Android Capacitor app, Firebase Authentication must also allow the local WebView origin: in Firebase Console open **Authentication > Settings > Authorized domains** and ensure `localhost` is listed. The app uses `https://localhost` internally. Firestore rules deployment does not change this Authentication setting.

Branded sign-in through `qklabs.us` is enabled in the Android release build and otherwise opt-in with `VITE_BRANDED_AUTH=true` at build time. It applies to the website on `qklabs.us` and to Android; other platforms and hostnames keep the original Firebase auth domain. The website Worker must proxy the Firebase auth helper and initialization paths, and the Google OAuth client must authorize the `qklabs.us` origin and `https://qklabs.us/__/auth/handler` redirect URI. Verify popup and redirect sign-in, Google integrations, existing accounts, and Android WebView behavior on real devices before rollout. A deployed website does not update installed Android apps.

For safety, legacy unscoped local data and Firestore records without the matching `ownerId` are not automatically assigned to the first account that signs in. Export local data before upgrading, then import it while signed in to the intended account. Existing Firestore records already tagged with that account's Firebase user ID continue to sync.

## Farm Branding and Installed Icons

The farm name and icon are account settings and sync to signed-in devices. Uploaded logos are resized and compressed before syncing. The app header, browser tab icon, and web app manifest update when the settings change. Existing desktop shortcuts and browser-installed apps may need to be reinstalled to use the new name or icon. A native Android launcher icon is packaged into the app and cannot be changed per account from inside the app; changing that icon requires a new signed Android build.

The Android launcher name is **The Farm**. Its fence icon source is
`public/the-farm-icon.svg`, and the 512 × 512 Play Store icon is
`public/play-store-icon-512.png`. Update the Play Console store listing separately
when changing the app name or store icon. The submitted listing text is kept in
[PLAY_STORE_LISTING.md](PLAY_STORE_LISTING.md).

The installed Android app uses web assets bundled into its APK; deploying the website does not update an installed APK. After web or sync changes, run `npm run cap:build`, then build and distribute a new Android APK.

Firebase Hosting deploys build both the original root app and the `/farm/`-scoped app used by `https://qklabs.us/farm/`. The QK Labs Cloudflare Worker proxies that path and `/api/*` to Firebase. A new domain has separate browser storage, so pending offline changes must be synced on the old address before switching.

The public getting-started guide is served at `getting-started.html` under each app base path. Update it when the documented workflows or data handling change.

Android release signing credentials are kept locally in `android/keystore.properties`, and the upload keystore belongs at `android/app/upload-keystore.jks`. Neither file is tracked by Git. To make a signed release, restore the upload keystore and create `android/keystore.properties` with `storeFile=app/upload-keystore.jks`, `storePassword`, `keyAlias`, and `keyPassword` values. Without these local files, release signing is not configured.

Android release builds use R8 code shrinking and obfuscation; debug builds do not. Test the optimized release before publishing, and retain its matching `android/app/build/outputs/mapping/release/mapping.txt` for decoding crash reports. Google Play receives the mapping with the Android App Bundle.

Farm activity attribution is optional and device-specific. A signed-in user can set a farm profile name from the Google account menu; that name is attached to new activity entries so team members sharing the account can see who added or changed a record. Publish the activity-log index with `npx firebase-tools deploy --only firestore:indexes` before using the activity list.

## Shared farms

Shared farms are enabled in production, but invitation and sync workflows have not yet been tested end-to-end on real Android devices. Owners with verified lifetime access or an active Pro Unlimited subscription can invite up to 10 helpers or pending invitations. Invitations expire after seven days, are bound to a verified Google email, and must be shared manually. Helpers can view, add and edit farm records, but only the owner can delete records, replace a backup, manage membership or billing.

There are two independent gates: Functions parameter `FARM_SHARING_ENABLED` defaults to `false`, and Firestore document `features/farmSharing` must have `enabled: true` for shared data access. Both are currently enabled in production. To suspend sharing, disable the Firestore document as well as the Functions parameter and redeploy the API; disabling only the API does not revoke direct Firestore access.

Helpers may retain downloaded shared data and queued edits offline. Membership removal and subscription expiry take effect online; queued edits cannot sync after access is revoked. New links open the branded web app, not an Android deep link; older clients may still produce the previous Firebase Hosting links. Test invitation acceptance, account and farm switching, offline recovery, renewal, revocation, and ad behavior on real devices. Farm name and icon updates use owner-prefixed settings documents; older clients that write the previous shared `general` or `icon` documents will not see newer settings reliably and should be updated.

## Google Assistant App Actions

The Android `OPEN_APP_FEATURE` briefing and `CREATE_NOTE` field-note capabilities are declared in `android/app/src/main/res/xml/shortcuts.xml`. Each capability has a parameterized route and a fallback route so Assistant can still open the feature when it cannot extract a phrase or note. Android forwards the resulting action into the WebView after the React handler is ready; note text is read from the mapped intent extra or URI query.

Assistant recognizes App Actions only after the app capabilities are registered through Google Play. Build and upload a new Android App Bundle to a Play testing track, then test with an enrolled Google account using phrases such as "Hey Google, show me Farm Briefing on QK Farm Management" and "Hey Google, make a note in QK Farm: dam 402 delivered heifer calf." A locally sideloaded APK or a website/PWA update does not register App Actions with Assistant. If Assistant searches the web instead of opening the app, check that the latest bundle is available to the enrolled account and that Assistant is invoking the app action rather than performing a web search.
