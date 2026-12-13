# Releasing DarkConverter

Releases are built by GitHub Actions (`.github/workflows/release.yml`) from a version tag.

## Steps

1. Update the version in `package.json` and `src-tauri/Cargo.toml` (they must match), then run `cargo update -p darkconverter` in `src-tauri` to refresh `Cargo.lock`.
2. Move the `Unreleased` entries in `CHANGELOG.md` under a new `## [X.Y.Z] - YYYY-MM-DD` heading.
3. Commit, then tag and push:

   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

4. The workflow builds Windows x64/ARM64 and Linux x64/ARM64, collects the installers under clear names, writes `SHA256SUMS.txt`, and creates a **draft** GitHub Release with the matching changelog section. Review the draft and publish it.

## Artifacts

| Platform | Files |
| --- | --- |
| Windows | `DarkConverter_<v>_windows_<arch>-setup.exe` (NSIS), `.msi`, `_portable.zip` |
| Linux | `DarkConverter_<v>_linux_<arch>.AppImage`, `.deb`, `.rpm`, `_portable.tar.gz` |

## Signed application updates

DarkConverter's updater only activates in builds that carry an updater public key. Set it up once:

1. Generate a key pair on a trusted machine. Choose a strong password and back up both the key file and password safely: **if the key is lost, installed copies can never be updated again**.

   ```bash
   pnpm tauri signer generate -w "$HOME/.tauri/darkconverter.key"
   ```

2. Store the keys in your GitHub repository:

   ```bash
   gh secret set TAURI_SIGNING_PRIVATE_KEY < "$HOME/.tauri/darkconverter.key"
   gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
   gh variable set TAURI_UPDATER_PUBKEY --body "$(cat "$HOME/.tauri/darkconverter.key.pub")"
   ```

3. Tag a release and **publish** the draft. The workflow signs every installer, writes `.sig` files and a `latest.json` manifest, and the app reads `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`.

How the app behaves:

- Checks 20 seconds after startup and every 6 hours, unless **Settings → Updates** is set to "Off".
- With "Download and install" (default), downloads and verifies the update in the background, installs it on close, and offers "Restart now".
- With "Only notify me", announces the new version without downloading automatically.
- Portable and development builds announce new versions with a direct link to the release page.

Without these secrets/variables, releases still build cleanly without update artifacts. **Never commit private keys.**
