# Honor of Empires Core Build 0.34 — Historical Nation Selection & AI Homelands

## Campaign setup
- Ancient starts continue to offer the six founding peoples.
- Bronze through Future starts now display the nation roster for the selected era, with nation name and culture-group information.
- Selecting a roster nation carries its name into the campaign and preserves the selected nation ID in settings.
- Player start choices are focused around the selected nation's approximate historical homeland; that region is reserved from AI capitals and expansion.

## AI world generation
- Later-era AI civilizations use named nations from the selected era's roster instead of generic culture-generated names.
- AI capitals are placed near historical/cultural homeland anchors (for example, Japan in Japan, the United States in North America, and Russia in Russia).
- Later-era AI nations begin with established territorial footprints scaled to the AI density setting.
- Era-specific borders, leaders, exact population distributions, and complete historical scenario maps are not yet implemented; political ownership beyond the homeland anchors remains procedurally generated.

## Verification
- Added a historical nation smoke test to verify era roster membership, player nation identity, homeland reservation, and representative AI capital locations.
- Full build verifier covers syntax, module imports, campaign, era starts, historical nation starts, and intelligence.
