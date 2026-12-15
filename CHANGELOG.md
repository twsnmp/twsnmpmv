# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.2.0] - 2026-12-15

### Added
- **Modernized DrawItem Visualizations**: Redesigned map DrawItem widgets (ring gauge, gradient line chart, bar, and KPI) with light/dark theme support while preserving classic gauge rendering.
- **OpenFreeMap Style Presets**: Added OpenFreeMap Dark and OpenFreeMap Positron map style presets in place of CARTO raster presets.
- **Expanded Test Coverage**: Added unit tests for `DataStore` and map rendering (`datastore.test.ts`, `map.test.ts`) as well as Playwright E2E tests (`map_neo.spec.ts`) for TWSNMP NEO parallel lines, DrawItems, custom icons, and `MapSize` handling.

### Changed
- **TWSNMP NEO Map Rendering**: Improved compatibility for TWSNMP NEO maps, including parallel line display, DrawItem rendering, custom icon registration, `/api/map/backimage/raw` background image URL resolution, and dynamic `MapSize` with WebKit canvas area clamping.
- **Warning Status Color**: Updated warning status color to `#f59e0b` across charts and site status indicators for better visibility.
- **iOS Lifecycle**: Adopted the `UIScene` lifecycle (`SceneDelegate.swift` and `Info.plist`) to fix iOS launch crashes, and bumped build number to 8.

### Fixed
- **API Resilience & Timeout Handling**: Added `fetchWithTimeout` and null/object guards for API responses in `TwsnmpAPI`.
- **Site Polling Reliability**: Added per-site concurrency guards (`checkingSet`), `checkIndex` bounds checks, and `visibilitychange` foreground refresh in `DataStore`.
- **Component Cleanup**: Fixed subscription and timer cleanup on unmount in `List.svelte` and `Map.svelte`.
- **Security Dependency Overrides**: Updated `package.json` overrides for `cross-spawn`, `tar`, `minimatch`, and `glob`.

---

## [2.1.0] - 2026-11-08

### Added
- **Report Dialogs Redesign & KPI Cards**: Comprehensively redesigned report and management dialogs (IPAM, Environmental, LAN, Certificate, Event Log, Node, Polling, and Anomaly Detection).
  - Introduced KPI summary cards showing key metrics at a glance with dark mode and unit support.
  - Added visual charts (ECharts) across reports to visualize status distribution, severity breakdowns, and health metrics.
  - IPAM report redesign: added an IP address density heatmap, /24 subnet block distributions, and an interactive 1–254 host grid map optimized for mobile screens.
- **TWSNMP NEO Support**: Added full support for fetching and displaying report views from TWSNMP NEO instances.
- **Playwright E2E Testing & Screen Recording**: Migrated the end-to-end testing and video recording pipeline from Maestro to Playwright, enabling automated tests and mobile screen recordings on Mobile Chrome and Mobile Safari.
- **Enhanced Map Settings**: Improved map configuration options based on twsnmpfk, including enhanced support for MapLibre GL v6 raster/vector tile layers.
- **UI Mode & Tasks in mise**: Added `e2e:test`, `e2e:ui`, and `e2e:record` tasks to `mise.toml`.

### Changed
- **Svelte 5 & Vite 8 Upgrade**: Migrated the application to Svelte 5 (using `mount()`) and upgraded build tooling to Vite 8.3.6 with `@sveltejs/vite-plugin-svelte` 7.3.1.
- **Component Refactoring**: Replaced Flowbite dependencies with pure, lightweight Tailwind UI components.
- **Form Input UX & Auto-conversion**: Improved site edit and settings forms with real-time full-width to half-width character conversion, restricted input characters to valid alphanumeric sets, and optimized iOS keyboard input modes.
- **Terminology Update**: Renamed "AI Analysis" to "Anomaly Detection" (異常検知) for consistency across TWSNMP FC and TWSNMP NEO.
- **iOS Deployment Target**: Updated iOS deployment target to 15.0.

### Fixed
- **Mobile Viewport & Gesture Improvements**: Disabled unwanted double-tap zoom on iOS/Android WebViews and optimized viewport safe area insets (notches and home indicator).
- **iOS WebKit Crash & Form Suspend Fixes**: Resolved WebKit `CandidateGeneration` crashes and app suspension issues caused by URL input field responder loss.
- **Simulator Compatibility**: Fixed `native-run` simulator path detection for Xcode 16+ and filtered non-functional simulators.
- Fixed duplicated vertical scrollbars on tables with scrollable contents.
- Fixed Dropdown toggle behavior and removed invalid button nesting in BottomNavItem.
- Fixed Modal `onopen` infinite loop caused by Svelte 5 `$effect` reactive tracking.
- Updated security-related dependencies (postcss, undici, capacitor, maplibre-gl).

---

## [2.0.0] - 2026-05-15

### Added
- **Environmental Monitoring Enhancements**: Added RSSI time-series charting, dynamic table integration, filtering out 0-value data, and improved mobile tab navigation.
- **Direct Report Navigation**: Organized bottom navigation bar to allow directly opening each report screen from the map.
- **Automated Release Workflow**: Added GitHub Actions workflow to build and attach signed release APKs on new tag pushes.
- **Automated Version Management**: Integrated `capacitor-set-version` with `mise.toml` to synchronize version and build numbers across Android and iOS projects.

### Changed
- Standardized modal layouts with uniform headers and close buttons; simplified deletion confirmation flows.

### Fixed
- Fixed node display and image icon rendering bugs on initial load.
- Resolved build and packaging issues for Android and iOS release targets.

---

## [1.0.0] - 2024-01-08

### Added
- Initial release of TWSNMP Map Viewer (`twsnmpmv`).
- Multi-site monitoring for TWSNMP networks.
- Interactive network map rendering with p5.js (nodes, lines, status indicators).
- Real-time status polling and color-coded status visualization.
- Cross-platform support for iOS and Android using Capacitor.
