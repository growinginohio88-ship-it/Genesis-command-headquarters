# Ask the Bible — Search Integrity Repair

## Scope
Preserve the existing app and search modes. No new features, tabs, modes, or redesign.

## Repairs applied to the standalone HTML asset
- Corrected speaker detection to identify the speaker from the grammatical subject of the question rather than simply filtering whenever a speaker's name appears. This distinguishes “What did God say about Jesus?” from “What did Jesus say about God?”
- Corrected “say about” parsing so God/Jesus are removed only when they are the speaker, not when they are the topic.
- Added a narrow morphology normalization so “loneliness” uses the existing “lonely” search/key-verse path.
- Added God as a recognized speaker for “What did God say…?” / “What does the Lord say…?” questions and adjusted speaker-term removal so the topic remains in the query.
- Corrected the reader's Psalms Strong's lookup to use the dictionary index's canonical `Psalm` key while retaining the `Psalms` display name.
- Restored 2,153 missing Strong's dictionary entries from the previously recovered source.
- Restored source metadata to existing entries and recovered the source dictionary definition for 51 entries whose expanded APK meaning was incomplete/damaged. The prior expanded text is preserved in `previousExpandedMeaning` rather than discarded.
- All dictionary entries and definitions used for recovery came from the v8.11 Hebrew Headword Recovery source; no definitions were invented.

## Checks completed
- All inline JavaScript blocks passed `node --check` after the repair.
- The actual embedded search function was executed in a Node-based test harness against the APK’s bundled KJV and index.
- Speaker-filter assertions passed: God/forgiveness (9 results, all God); Jesus/love (155, all Jesus); God/about Jesus (19, all God); Jesus/about God (274, all Jesus).
- God-about-Jesus key ranking now places the indexed “beloved Son” passages first: Matthew 3:17, Matthew 17:5, Mark 1:11, Luke 3:22.
- “loneliness” now returns 810 matches and ranks Hebrews 13:5 and Psalms 25:16 in the first two positions.
- Generic “What does the Bible say about God?” returns results in the full-Bible mode; God is no longer stripped as a topic.
- KJV corpus: 31,102 verses across 66 books.
- Direct speech index: 152 excerpts; all 152 match the exact KJV verse text.
- Jesus marker data: 2,025 verses and 2,613 ranges; all ranges are within their verse boundaries.
- Strong's index: 31,102 keys; 13,654 unique IDs referenced; 14,193 lexicon entries after recovery; 0 referenced IDs missing.
- Psalms Strong's index: 2,461 verse entries; reader alias repair applied.

## Not yet release-verified
- This is the repaired standalone `assets/index.html`, not a rebuilt/signed APK.
- Android device QA, offline cold-start, first-search latency, memory use, and end-to-end ranking benchmark still need to be run on the actual Android build.
- The full semantic completeness of the Jesus red-letter index has not been proven; range integrity was checked.
- Headless Chromium did not complete loading the full page in this environment, so no claim is made that browser/device runtime QA passed.

## Suggested on-device regression queries
1. What did God say about forgiveness?
2. What did Jesus say about love?
3. What did God say about Jesus?
4. What did Jesus say about God?
5. What does the Angel of the LORD say about fear?
6. What did the Holy Spirit say?
7. forgiveness
8. anxiety
9. loneliness
10. fear not
11. mercy
12. grace
13. salvation
14. repentance
15. hope
16. anger
17. wisdom
18. healing
19. God's promises
20. Psalms 23 — confirm Strong's word tags appear in the reader.