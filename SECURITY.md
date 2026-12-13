# Security policy

## Supported versions

Security fixes are released for the latest minor version of DarkConverter.

| Version | Supported |
| --- | --- |
| 1.x (latest) | Yes |
| Older | No |

## Reporting a vulnerability

Please report vulnerabilities privately through **GitHub Security Advisories** ("Report a vulnerability" on the repository's Security tab). Do not open public issues for security problems.

Include:

- the affected version and operating system,
- a description of the issue and its impact,
- steps or a proof of concept to reproduce it.

You should receive an acknowledgement within seven days. Confirmed issues are fixed in a patch release and credited in the release notes unless you prefer otherwise.

## Security design

- All file conversions run locally on the user's device — no files are ever uploaded to external servers.
- Tauri capabilities grant the interface only the minimum permissions it requires.
- External tools (FFmpeg, FFprobe, 7-Zip, tar, LibreOffice) are executed directly with argument arrays — never through a shell.
- File names are sanitized, magic bytes are validated before conversion, and archive extraction enforces zip-slip path-traversal protection.
- Application updates are accepted only when verified against the project's public signing key.
