# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - Unreleased

First release.

### Added

- `FeedbackProvider` and `useFeedback()`: shrink the app into a preview, annotate it, and get back `{ text, screenshot, extra }`.
- Optional side button (`button` prop) that opens feedback from any screen. Users can drag it along either edge. Hide it with `button.visible` or `setButtonVisible()`.
- Device and app metadata in every report, plus your own values through the `metadata` prop.
- Breadcrumbs (`addBreadcrumb`) and optional console capture (`logs` prop), sent with each report.
- Several screenshots per report with the Add screenshot button (`maxScreenshots` prop).
- Optional report image (`reportImage` prop): the text, screenshots, metadata and logs in one image, for sharing without a reporting tool.
- Draw and Navigate modes, color swatches, undo and clear.
- Draggable bottom sheet that stays above the keyboard on iOS and Android, including edge-to-edge Android 15+.
- Custom forms through the `feedbackForm` prop, with extra fields returned in `extra`.
- Light and dark themes, overridable strings and locale-based translations.
- Android back button: undo, then switch to Navigate, then close.
- Screenshot options: PNG or JPG, base64, data URI or temp file, and pixel ratio.

[0.1.0]: https://github.com/cuongnguyenledinh/react-native-better-feedback/releases/tag/v0.1.0
