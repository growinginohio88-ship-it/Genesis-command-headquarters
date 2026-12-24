using System.Collections;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// RB-2.8.2 beta phase 1 — Baron control latency (Mark: "Is Baron Control
    /// fixed? It was seriously delayed before."). Simulates a real pointer
    /// press on the floor in Baron mode, holds it like a natural tap
    /// (~9 frames ≈ 150 ms at 60 fps), releases, and measures in frames:
    /// press → first visible displacement, press → walk animation driving
    /// (Speed param + Walk state), ground speed once moving, and heading
    /// alignment. Budget: first motion ≤ 6 frames after PRESS (≤ ~100 ms
    /// at 60 fps) — i.e. motion must not wait for the finger to lift.
    /// HUD canvases are disabled so the measurement isolates the world
    /// input path (UI-block rects are covered by other tests).
    /// </summary>
    public class BaronControlLatencyTests : InputTestFixture
    {
        GameLoop _loop;
        StoreView _view;

        [UnityTest]
        public IEnumerator TapPressMovesBaronWithin100ms()
        {
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(3.6f);
            _loop = Object.FindFirstObjectByType<GameLoop>();
            _view = Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view);
            Assert.IsNotNull(_view.Baron, "the Baron figure exists");
            foreach (var c in Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
                c.gameObject.SetActive(false);

            Assert.IsTrue(_view.EnterBaronMode(), "Baron mode engages");
            yield return null; yield return null;

            var start = _view.BaronPosition;
            // A clear floor target a few metres into the store (blank canvas:
            // no fixtures to route around in this measurement).
            var target = start + new Vector3(-2.2f, 0f, -3.2f);
            var screen = _view.cam.WorldToScreenPoint(target);
            Assert.Greater(screen.z, 0f, "target in front of camera");
            Assert.IsTrue(screen.x > 40 && screen.x < Screen.width - 40
                       && screen.y > 40 && screen.y < Screen.height - 40,
                "target on screen: " + screen + " of " + Screen.width + "x" + Screen.height);

            var animator = _view.Baron.GetComponentInChildren<Animator>();
            Assert.IsNotNull(animator, "Baron animator");

            var mouse = InputSystem.AddDevice<Mouse>("LatencyTestMouse");
            int frame = 0;
            int firstMoveFrame = -1, walkAnimFrame = -1, speedFrame = -1;
            float headingErrAt6 = -1f;
            Vector3 posAtFirstMove = start;
            float distAt12AfterMove = -1f;
            const int HoldFrames = 9; // natural tap contact ≈150 ms @60fps
            try
            {
                // PRESS (frame 0) and hold, then release — a normal tap.
                Set(mouse.position, new Vector2(screen.x, screen.y));
                Press(mouse.leftButton);
                for (frame = 0; frame < 90; frame++)
                {
                    if (frame == HoldFrames)
                    {
                        Release(mouse.leftButton);
                    }
                    yield return null;
                    var pos = _view.BaronPosition;
                    float moved = Vector3.Distance(
                        new Vector3(pos.x, 0, pos.z), new Vector3(start.x, 0, start.z));
                    if (firstMoveFrame < 0 && moved > 0.02f)
                    {
                        firstMoveFrame = frame;
                        posAtFirstMove = pos;
                    }
                    if (speedFrame < 0 && animator.GetFloat("Speed") > 0.5f)
                        speedFrame = frame;
                    if (walkAnimFrame < 0)
                    {
                        var st = animator.GetCurrentAnimatorStateInfo(0);
                        bool walking = st.IsName("Walk") || st.IsName("CarryWalk")
                            || st.IsName("BagWalk");
                        if (!walking && animator.IsInTransition(0))
                        {
                            var nx = animator.GetNextAnimatorStateInfo(0);
                            walking = nx.IsName("Walk") || nx.IsName("CarryWalk")
                                || nx.IsName("BagWalk");
                        }
                        if (walking) walkAnimFrame = frame;
                    }
                    if (firstMoveFrame >= 0 && frame == firstMoveFrame + 6)
                    {
                        var toTarget = target - pos; toTarget.y = 0;
                        var fwd = _view.Baron.transform.forward; fwd.y = 0;
                        headingErrAt6 = Vector3.Angle(fwd, toTarget);
                    }
                    if (firstMoveFrame >= 0 && frame == firstMoveFrame + 12)
                        distAt12AfterMove = Vector3.Distance(
                            new Vector3(pos.x, 0, pos.z),
                            new Vector3(posAtFirstMove.x, 0, posAtFirstMove.z));
                    if (firstMoveFrame >= 0 && frame > firstMoveFrame + 14
                        && walkAnimFrame >= 0)
                        break;
                }
            }
            finally
            {
                InputSystem.RemoveDevice(mouse);
            }

            Debug.Log($"[BaronLatency] press->firstMove frames={firstMoveFrame} " +
                      $"(~{firstMoveFrame * 1000f / 60f:0}ms @60fps, hold={HoldFrames}f) " +
                      $"press->Speed>0.5 frames={speedFrame} press->WalkState frames={walkAnimFrame} " +
                      $"headingErr@move+6f={headingErrAt6:0}deg dist@move+12f={distAt12AfterMove:0.00}m " +
                      $"animatorSpeed={animator.speed:0.00} speedParam={animator.GetFloat("Speed"):0.00}");

            Assert.GreaterOrEqual(firstMoveFrame, 0, "the Baron moved at all");
            Assert.LessOrEqual(firstMoveFrame, 6,
                "first visible motion within ~100ms of PRESS (not release)");
            Assert.GreaterOrEqual(walkAnimFrame, 0, "walk animation engaged");
            Assert.LessOrEqual(walkAnimFrame, 10,
                "walk animation driving within ~167ms of press");
            // Ground speed sync: 12 frames at full stride ≈ 0.6 m at 3 m/s;
            // allow ramp/frame-rate slack but catch a wading Baron.
            Assert.Greater(distAt12AfterMove, 0.35f,
                "Baron covers ground at full stride once moving");
            _view.ExitBaronMode();
            SaveService.Delete();
        }
    }
}
