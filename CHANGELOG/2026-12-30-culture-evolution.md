# Honor of Empires 1.1: evolution by culture (30 December 2026)

Started from `main` at `4909a1e7f728`. Version stays 1.1.0; the build number rises with the build.

## What changed

- A nation evolves along its own culture (`web/src/data/nation_lines.js`). China cannot become Rome, nor Rome the Mongol Empire. Some cultures grow into others where history did: the Norse into Normandy, Rome into Italy and Byzantium, Spain into Mexico and Argentina.
- Where the capital lies on the map no longer opens or closes a path in the dated starts.
- The player's choices pick the branch. A nation of history that asked for no choice now asks for the government it really had, and the well-known forks have goals of their own.
- About 200 new nations, historical and what-if, so that every culture has somewhere to go: the Scottish Empire, a Rome that never fell, a Carthage that won, the Aztec Restoration, Wales, Portugal, Armenia, Burma, Somalia and many more. The old list stays.
- A what-if nation of no single culture stays open to its whole people, and whoever takes it keeps its culture. Hordes and khanates are for steppe cultures, emirates and sultanates for the Islamic world.
- The nation path page names your culture, puts its nations first and says what each choice leads to. "Later ages" lists only what you can still reach.
- "Adopt the Ways of the Land" now opens the what-if nations of that people, not its nations of history.

## Saved games

They load as before. A nation that already crossed from one culture into another keeps its present form and goes on from that culture.

## How it was tested

- `tests/national_paths.test.mjs`: every nation can be reached and offers at least two ways on, no culture turns into a stranger, every realm of every dated start knows its culture and has at least two paths.
- The whole test suite. The one failure, in `honor-of-empires/tests/painted_people.test.mjs`, is also on `main`.
- The nation path page at 412x892 in a browser, as Scotland in 1200.
- Not tested: a physical phone. The new nations use the heraldic flag generator; none has a painted flag.
