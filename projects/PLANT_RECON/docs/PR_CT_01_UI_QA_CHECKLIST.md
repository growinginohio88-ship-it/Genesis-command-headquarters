# Plant Recon — PR-CT-01 UI and accessibility QA

**Candidate:** `plant-recon/pr-ct-01-ui-polish`  
**Purpose:** Verify the closed-test user experience on the exact build before accepting PR-CT-01.  
**Status:** Checklist prepared; device and emulator execution is still pending.

## Test setup
- Record app version, commit SHA, device model, Android version, screen size and font scale.
- Test the release-equivalent build where possible; do not use the debug premium override as proof of Play purchase behavior.
- Run once in light mode and once in dark mode.
- Run at the default font scale and at 1.3× and 2.0×.
- Run with TalkBack enabled.
- Repeat the offline flows in airplane mode.

## Home
- [ ] Closed-beta notice explains what testers should exercise and that photo comparisons are not confirmed identifications.
- [ ] Brand name and approved icon are clear and not clipped.
- [ ] Main photo action opens the photo tools.
- [ ] Search accepts common names, scientific names and feature descriptions.
- [ ] Keyboard Search and the visible Search button submit the same query.
- [ ] Blank search cannot be submitted.
- [ ] Plant Doctor and Journal quick actions open the correct tabs.
- [ ] Photo status accurately reports checking, experimental, unavailable or on-device state.
- [ ] Safety warning is readable and does not imply that a photo result is safe.
- [ ] Settings opens and returns without losing navigation state.

## Photo tools / Identify
- [ ] With no approved model, Quick Scan and Deep Scan are disabled and the screen explains that browsing/photo intake remain available.
- [ ] With a research-only model, the screen says research comparison only and never suggests confirmed identification.
- [ ] Page help button opens a readable explanation and closes with Back, outside dismissal and Got it.
- [ ] Subject chips are readable, selectable and horizontally scrollable.
- [ ] Camera permission prompt appears only after choosing Take photo.
- [ ] Denying camera permission leaves gallery selection available.
- [ ] Gallery picker imports a supported photo and handles cancellation.
- [ ] Imported photos display the correct subject label and orientation.
- [ ] Five-photo limit is enforced; the user can start over.
- [ ] Quick Scan and Deep Scan enabled/disabled states are accurate for the installed model and photo count.
- [ ] Research-only model warning is visible before scanning.
- [ ] Model-unavailable, inconclusive, unsupported and non-plant results are understandable.
- [ ] No result is presented as a safety verdict.
- [ ] Save-to-Journal behavior matches the entitlement state and never claims success before saving.

## Browse / field guide
- [ ] Search results and species profiles distinguish Browse only, Research comparison only, Photo ID unavailable and validated Photo ID supported states.
- [ ] Page help explains catalog versus recognition coverage.
- [ ] Exact common-name and scientific-name searches work offline.
- [ ] Suggested searches populate and submit correctly.
- [ ] Search results open the correct profile.
- [ ] Empty results and database errors are understandable.
- [ ] Hazard, safety-not-assessed, review and browse-only labels remain distinct.
- [ ] Profile title, italic scientific name, source list and safety section fit on screen.
- [ ] Missing information is not presented as evidence of safety.

## Plant Doctor and Journal
- [ ] Plant Doctor clearly says photo diagnosis is unavailable in this build.
- [ ] Reference information opens Browse without implying a diagnosis.
- [ ] Journal empty, locked and unlocked states are understandable.
- [ ] Journal help explains that saved entries are personal notes, not confirmed identifications.
- [ ] Delete and profile actions are accessible and work as labelled.

## Navigation and accessibility
- [ ] All five bottom tabs remain in their approved order and open the correct destinations.
- [ ] Selected tab is visually distinct in both themes.
- [ ] Back navigation works from profile, settings, premium and camera screens.
- [ ] TalkBack announces page headings, help controls, buttons, search fields and result status.
- [ ] No control has a touch target smaller than 48dp.
- [ ] Text remains readable at 2.0× font scale; no essential action or warning is clipped.
- [ ] Focus order follows the visual reading order.
- [ ] No horizontal overflow occurs on the smallest supported phone width.

## Visual and stability checks
- [ ] Cards, status tags, page headings and spacing are consistent.
- [ ] Light and dark themes have readable text and sufficient contrast.
- [ ] No screen has overlapping controls, clipped labels or unexpected blank space.
- [ ] Rotation, process recreation and returning from system pickers do not crash or lose the current task.
- [ ] Offline first launch, search, profile and navigation complete without a network connection.
- [ ] Capture screenshots for Home, Identify, Browse results, Profile, Plant Doctor and Journal in both themes.
- [ ] Record all defects with screen, steps, expected result, actual result and severity.

## Acceptance rule
PR-CT-01 is not complete until automated build/lint/emulator checks pass and the applicable manual items above have evidence. Record exceptions explicitly. Do not claim TalkBack, larger-font or physical-device acceptance from emulator smoke results alone.
