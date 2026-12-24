using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// RB-U07 (deep-scan A6): the Town rival sign. Until now no PlayMode test ever
    /// visited the Town, which is how the magenta sign board survived three builds.
    /// This test boots the real scene, asserts every rival sign is a SpriteRenderer
    /// on the always-included Sprites/Default shader (the runtime URP material is
    /// gone), then visits a rival and pixel-checks the rendered frame for Unity's
    /// error magenta (255,0,255).
    /// </summary>
    public class TownSignTests
    {
        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/u07-renders");

        [UnityTest]
        public IEnumerator RivalSignsAreSpritesAndRenderWithoutMagenta()
        {
            Directory.CreateDirectory(Dir);
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(2f);
            var loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            var view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            var town = UnityEngine.Object.FindFirstObjectByType<TownView>();
            Assert.IsNotNull(loop); Assert.IsNotNull(view); Assert.IsNotNull(town);

            // Structural: every SignArt in Town is a SpriteRenderer with a real sprite
            // on the built-in sprite shader — no runtime Shader.Find material remains.
            int signs = 0;
            foreach (var sr in UnityEngine.Object.FindObjectsByType<SpriteRenderer>(FindObjectsSortMode.None))
            {
                if (sr.gameObject.name != "SignArt") continue;
                signs++;
                Assert.IsNotNull(sr.sprite, "SignArt has no sprite");
                // Under URP the SpriteRenderer's default material is the pipeline's own
                // sprite shader; in the built-in pipeline it is Sprites/Default. Both are
                // engine-supplied and always included — what matters is that the sign is
                // NOT a hand-built runtime material (the magenta path) nor the error shader.
                var shaderName = sr.sharedMaterial.shader.name;
                Assert.IsTrue(shaderName == "Universal Render Pipeline/2D/Sprite-Unlit-Default"
                    || shaderName == "Sprites/Default",
                    "SignArt must render on the engine sprite shader, was: " + shaderName);
            }
            Assert.GreaterOrEqual(signs, 3, "Voltage, Page & Quill and Bloom & Stem all carry sign art");

            // Visit the first rival and render what the player would see.
            town.Visit(loop.Economy.rivals[0]);
            yield return new WaitForSecondsRealtime(1.6f);
            Assert.IsTrue(town.Visiting);

            var cam = view.cam;
            const int W = 540, H = 960;
            var rt = new RenderTexture(W, H, 24);
            var prev = cam.targetTexture;
            cam.targetTexture = rt;
            cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(W, H, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, W, H), 0, 0);
            tex.Apply();
            cam.targetTexture = prev;
            RenderTexture.active = null;
            rt.Release();
            File.WriteAllBytes(Path.Combine(Dir, "u07_town_sign.png"), tex.EncodeToPNG());

            // Pixel evidence: Unity's broken-material magenta is pure (255,0,255).
            // (The electronics rival's counter colour #D946EF is a deliberate palette
            // colour and does not match these thresholds.)
            var px = tex.GetPixels32();
            int magenta = 0;
            foreach (var p in px)
                if (p.r > 240 && p.g < 40 && p.b > 240) magenta++;
            UnityEngine.Object.DestroyImmediate(tex);
            Assert.AreEqual(0, magenta, "error-magenta pixels in the Town visit frame");
        }
    }
}
