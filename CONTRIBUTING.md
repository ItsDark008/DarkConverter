# Contributing to DarkConverter

Thank you for helping improve DarkConverter. This guide explains how to propose changes.

## Ground rules

- Keep DarkConverter focused: a fast, private, local-first desktop file converter.
- Do not add telemetry, analytics, tracking, advertising, cloud uploads or mandatory accounts.
- Write code, comments, documentation and interface text in clear English.
- Wrap user-facing interface text in `t("…")` and add the Italian translation to `src/i18n/it.ts`.
- Keep settings and conversion options clear, with practical explanations and comparisons.

## Getting started

1. Read [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and install the prerequisites.
2. Fork the repository and create a branch from `main`, for example `fix/video-trim-validation`.
3. Run the app with `pnpm tauri dev`.

## Before opening a pull request

Run every check that CI runs:

```bash
pnpm typecheck
pnpm lint
pnpm test
cd src-tauri
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test
```

- Add or update tests for behavior you change.
- Keep pull requests focused on one change and describe the user-visible effect.
- Update `CHANGELOG.md` under **Unreleased** for user-facing changes.
- Include screenshots for interface changes.

## Security issues

Please do not open public issues for vulnerabilities. Follow [SECURITY.md](SECURITY.md).

## License

By contributing you agree that your contributions are licensed under the MIT License.
