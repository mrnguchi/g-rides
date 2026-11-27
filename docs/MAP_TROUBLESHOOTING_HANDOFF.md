# Maps — troubleshooting and resume notes

Updated: 14 October 2026

## Decision and priorities

**Map integration is postponed. We will use Google Maps Platform for mapping.**

- Keep `react-native-maps` with the Google provider for the native map on both iOS and Android.
- Configure Maps SDK for iOS and Maps SDK for Android when development-build work resumes.
- Use the appropriate Google APIs for future real routing, location search and geocoding; enable only the services actually needed.
- The temporary Apple Maps substitution was undone at the user's request. Google Maps and its original styling remain in the code.
- Next priorities: **polish the core rental UI, then plan and begin setting up the backend architecture**. The backend stack has not been selected as part of this troubleshooting work.
- Maintenance/repair decisions are separately deferred for management discussion: see [the maintenance meeting handoff](MAINTENANCE_REPAIR_MEETING_HANDOFF.md).

This document supplements the [map implementation roadmap](MAP_IMPLEMENTATION_ROADMAP.md). The roadmap is a future plan, not proof that live maps, routing or tracking are operational.

## Observed issue

The user is testing on an iPhone through **Expo Go**, not an installed G-Rides development build. The owner Vehicle details screen shows a blank grey map background while G-Rides controls and labels are visible.

The screenshot also shows “Sharing: Inactive,” “Last updated: Not available” and “No location reported.” These describe a separate missing-data condition: the current owner screen explicitly supplies `locationOnly.available: false`. There is no live renter-phone location feed. Fixing the base map will not automatically produce a vehicle location or enable tracking.

## Findings and limits of verification

- Both map components explicitly select Google Maps.
- The installed `react-native-maps` version is `1.27.2`, matching the installed Expo package's expected native version at the time of inspection.
- Map containers have explicit height and an absolute-fill map view; no zero-height layout was found in the source.
- Expo documents that Google Maps support was removed from Expo Go on iOS. The current runtime/provider combination therefore cannot be used to validate the intended Google implementation. See [Expo's SDK 51 release note](https://expo.dev/changelog/2024-05-07-sdk-51).
- The project has no configured Google Maps native API keys, app bundle/package identifiers or EAS build profile yet. A standalone Google Maps build requires that setup.
- `routePreviewService.ts` generates local demonstration coordinates, distance and duration. It does not call Google Routes API, follow actual roads or provide real traffic-aware navigation.
- No development build has been created or tested on the user's device. Do not describe the grey-map issue as fixed.

## Changes already made

### Navigation conflict

The user reported that map panning was triggering back navigation. The shared back-swipe handler was tightened:

- Record the actual touch start at the left screen edge instead of relying only on the gesture origin.
- Require a single-touch, predominantly horizontal gesture starting within 20 pixels of that edge.
- Require at least 100 pixels of rightward travel to navigate back; remove the short, fast-swipe shortcut.
- Disable back swipes while the customer or owner detail map is active.
- Disable swipe-back on the full-screen nearby map; retain explicit back controls and Android hardware back.

Seven targeted gesture checks passed, including centre-screen swipes, short swipes, deliberate edge swipes, diagonal gestures, pinch gestures, active-map blocking and Android hardware back. Physical-device verification remains necessary.

### Map code and dependencies

- Restored Google Maps and its original custom styling after the temporary native-provider change.
- Corrected `showsPointsOfInterests` in the nearby map.
- Corrected unsupported status-bar/style usage in that map component.
- Made location-only recentering target the destination coordinate.
- Installed the Expo-compatible `expo-dev-client` package (`~57.0.19`) to prepare for development builds.
- Temporary map diagnostics were removed after confirming the Expo Go runtime limitation.

No Google Cloud project, key, Apple membership, signing configuration or cloud build was created. Existing account credentials were not supplied.

## Required setup when map work resumes

The user confirmed they do not currently have an Apple Developer membership or a Google Cloud project for G-Rides.

1. **Create/choose the Google Cloud project.** Enable billing and the relevant Maps SDKs. Decide ownership of the project and billing account.
2. **Choose stable app identifiers.** Set the iOS bundle identifier and Android package name before restricting keys or creating builds.
3. **Create restricted keys.** Use separate iOS/Android keys, restricted to the application and required APIs. Android restrictions also use signing-certificate fingerprints. Set budgets, alerts and appropriate quotas.
4. **Configure the native maps plugin.** Supply keys through build configuration/environment values. Do not paste private credentials into chat or commit unrestricted credentials. Backend web-service credentials must stay out of the mobile app.
5. **Prepare an iPhone development build.** For the current Windows/EAS cloud-build path, arrange an Expo account/project, Apple Developer membership, signing and registered test device. A Mac/Xcode local route is a separate alternative with different requirements.
6. **Build and install G-Rides.** Add an EAS development profile and complete native configuration. Installing `expo-dev-client` alone does not produce a development build or add Google Maps support to Expo Go.
7. **Test a minimal Google map first.** Verify base tiles, then markers, styling, recentering, zoom and interaction inside the existing screens. Check native logs and key restrictions if tiles remain blank.
8. **Verify on both platforms.** Test permission denial, unavailable network, screen navigation, pinch/pan, background/resume and small-screen layouts.
9. **Connect real data separately.** Add authorised location sharing and real route/search services after the map itself works.

References: [Expo map configuration](https://docs.expo.dev/versions/latest/sdk/map-view/) and [development builds](https://docs.expo.dev/develop/development-builds/introduction/). Recheck setup requirements when resuming; no paid account registration or build was initiated in this work.

## Backend architecture considerations to carry forward

- Define separate interfaces for vehicle/pickup coordinates, route previews and live shared locations so UI mocks can be replaced without rewriting screens.
- Associate shared locations with an authorised user and active booking. Store timestamp, accuracy and sharing status; distinguish stale data from a current position.
- A renter's phone location is not guaranteed to be the vehicle's location. Preserve that distinction in the data model and customer copy.
- Establish owner/renter/driver permissions, consent, retention and when sharing stops before enabling tracking.
- Validate incoming coordinates and timestamps on the server. Avoid exposing exact live positions through public listings.
- Keep server credentials and service calls appropriately separated from native map rendering. The native SDK uses its platform-restricted key; future Routes/Places integrations should follow the chosen backend boundary.
- Treat the roadmap's PostgreSQL/PostGIS, Redis, Socket.IO and query-library choices as proposals to evaluate, not infrastructure already installed or approved.

## Relevant files

| File | Purpose |
| --- | --- |
| `mobile/src/components/CarRouteMap.tsx` | Customer route preview and owner location-only map |
| `mobile/src/components/NearbyCarsMap.tsx` | Embedded/full-screen nearby map component |
| `mobile/src/hooks/useScreenBackNavigation.ts` | Edge-swipe and Android back handling |
| `mobile/src/screens/CarDetailScreen.tsx` | Disables back swipe during customer map interaction |
| `mobile/src/screens/OwnerVehicleDetailsScreen.tsx` | Owner map and placeholder location-sharing state |
| `mobile/src/services/routePreviewService.ts` | Local route preview; no real routing API |
| `mobile/app.json` | Native Maps SDK configuration still to be added |
| `mobile/package.json` | Includes maps, location and development-client dependencies |

## Resume checkpoint

Return here after the rental UI/backend architecture priorities, or when the user explicitly resumes maps. Start with account/build readiness and a minimal Google Maps development-build test. Do not spend further UI iterations expecting forced Google Maps to render in iPhone Expo Go.
