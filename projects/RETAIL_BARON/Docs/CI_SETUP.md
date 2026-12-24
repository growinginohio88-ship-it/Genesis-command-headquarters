# Unity CI setup (one-time)
Repository: growinginohio88-ship-it/retail-baron-unity
Unity editor: 6000.3.30f1

## Free Unity Personal license
The old .alf upload method in the original handoff is no longer supported for Unity Personal. Do not run the legacy Unity activation file workflow for a Personal license.

1. Install Unity Hub on a supported desktop or laptop and sign in to the intended Unity account.
2. In Preferences > Licenses > Add, obtain a free Personal license.
3. Locate Unity_lic.ulf:
   - Windows: C:\ProgramData\Unity\Unity_lic.ulf
   - macOS: /Library/Application Support/Unity/Unity_lic.ulf
   - Linux: ~/.local/share/unity3d/Unity/Unity_lic.ulf
4. In repository Settings > Secrets and variables > Actions, create repository secrets:
   - UNITY_LICENSE: full contents of the .ulf file
   - UNITY_EMAIL: Unity account email
   - UNITY_PASSWORD: Unity account password
   Never put credentials in a commit, issue, chat, or log. Restrict access to workflow editing.
5. Sign out of Unity Hub to return the local Personal seat after copying the license.
6. See https://game.ci/docs/github/activation/ for current instructions and troubleshooting.

## Authorized testing and Android builds
- No push or pull request automatically triggers CI or an APK build.
- In Actions > Unity CI > Run workflow, leave build_android unchecked for EditMode testing only.
- Check build_android only with CEO authorization to compile an Android APK.
- Tests must pass before the APK job runs.
- A successful APK is uploaded as RetailBaron-beta-apk.
- License activation, test execution and APK packaging have not yet been verified by a successful run.
- For a future signed AAB release, configure keystore secrets and signing inputs separately.
