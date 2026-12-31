# Contributing to Pandal Hopper

Thanks for helping improve the festival map. Keep contributions respectful, accurate and compatible with the project's existing data separation.

## Software changes

1. Discuss substantial features or schema/rules changes with the maintainer first.
2. Create a feature branch from the latest main.
3. Make focused changes and test the relevant mobile/desktop flows.
4. Run the regression tests listed in the [README](README.md).
5. Open a pull request describing the change, test results and any deployment/migration requirements.

Use a separate development project for database writes. Do not reset production databases or bypass authentication, rules or XP checks. Preserve existing user records and legacy data compatibility. Avoid unrelated formatting changes or large unoptimized assets.

## Map and artwork contributions

Only mark publicly accessible places and routes. Verify category, coordinates and information; avoid private homes, sensitive tracks and unrelated personal data. Submit new map information using the application's contribution workflow. Only submit original artwork or files you have permission to share; document its source and reuse terms.

## Code review and scope

Include screenshots for UI changes and regression tests for bug fixes where practical. State any untested device or backend behavior explicitly. Contributions are subject to the repository's [license](LICENSE) and third-party asset restrictions in [NOTICE.md](NOTICE.md); submitting an issue is not permission to redistribute the project.

For security or privacy concerns, follow [SECURITY.md](SECURITY.md).
