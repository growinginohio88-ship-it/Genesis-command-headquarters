# Verification log

What has actually been checked, newest first. A commit title is not evidence; add a line here when you
compile, test, or play the game. Include the date, commit, who/what checked it, and the result.

| Date | Commit | Check | How | Result |
|---|---|---|---|---|
| 2026-12-12 | this branch | Simulation + EditMode tests | `dotnet test Tools/SimTests` (.NET 8, no Unity) | 24/24 pass, pacing within 10% |
| 2026-12-12 | this branch | C# compiles (game, editor) | .NET compile against UnityEngine 2021.3 reference assemblies + uGUI/Input System/URP API stubs | Compiles. Not a substitute for a Unity 6.3 compile. |
| 2026-12-12 | 6b771f1 (`main`) | C# compiles | same method | **Fails**: `TownView.cs` uses `ArtCatalog.Rival`, `StoreView.CameraLocked`, `StoreView.InputEnabled`, which that commit removed |
| 2026-12-12 | 6b771f1 (`main`) | .meta coverage | script | 85 files/folders had no `.meta`; 74 were duplicate starter models |
| 2026-12-10 | (working copy, not `main`) | Unity headless Auto-fill, EditMode 16/16 | Unity 6000.3.30f1 on the art VM | Passed on that copy. It did not contain the 2026-12-10 code on `main`. |

Not yet verified by anyone: Unity 6.3 compile of current code, Play mode, any Android or iOS build, device
frame rate, memory, install size, touch layout, audio mix, haptics on a device.
