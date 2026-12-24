using System.Collections;
using System.IO;
using NUnit.Framework;
using RetailBaron.Characters;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// Prototype evidence for Mark's character-pipeline direction: real
    /// MPFB/MakeHuman (CC0) characters exported from Blender as FBX, dropped
    /// into Characters/Incoming, imported as Unity Humanoid, wired with the
    /// life layer (blink/breath/eye darts), and captured on the bright stage
    /// and inside the actual store. No APK — frames for approval.
    /// </summary>
    public class PrototypeCharacterCaptureTests
    {
        static string Dir => Path.Combine(
            System.Environment.GetFolderPath(System.Environment.SpecialFolder.UserProfile),
            "workspace/retail-baron-2.8/proof/proof-frames-prototype");

        GameObject LoadPrototype(string name, Vector3 pos, float yawDeg)
        {
            var fbx = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>(
                CharacterPipeline.IncomingFolder + "/" + name + ".fbx");
            if (fbx == null)
                Assert.Ignore($"Legacy pre-Mixamo prototype FBX '{name}.fbx' not present (superseded by Cast282).");
            var prefab = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>(
                CharacterPipeline.PrefabsFolder + "/" + name + ".prefab");
            Assert.IsNotNull(prefab, "prototype prefab built (Build Prefabs From Incoming): " + name);
            var go = Object.Instantiate(prefab);
            go.transform.position = pos;
            go.transform.rotation = Quaternion.Euler(0f, yawDeg, 0f);
            var animator = go.GetComponentInChildren<Animator>();
            Assert.IsNotNull(animator, name + " has Animator");
            Debug.Log($"[Prototype] {name}: isHuman={animator.isHuman} " +
                      $"avatar={(animator.avatar != null ? animator.avatar.name : "null")} " +
                      CharacterLodSetup.Measure(go));
            Assert.IsTrue(animator.isHuman, name + " imported as Humanoid");
            // No retargeted clips yet (Mixamo downloads need Mark's Adobe ID):
            // an Animator with an empty Idle state would force the avatar
            // reference pose and collapse the bind pose, so capture the
            // authored pose with the life layer running.
            animator.enabled = false;
            go.AddComponent<CharacterLifeLayer>();
            go.AddComponent<CharacterAnimatorDriver>();
            CharacterLodSetup.Apply(go);
            return go;
        }

        [UnityTest]
        public IEnumerator PrototypeCharactersInStore()
        {
            Directory.CreateDirectory(Dir);
            foreach (var l in Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
                l.enabled = false;

            // Bright warm stage (same presentation rule as friendly cast).
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.localScale = new Vector3(2f, 1f, 2f);
            floor.GetComponent<MeshRenderer>().sharedMaterial =
                RetailBaron.Store.LowPoly.LowPolyPalette.Mat(new Color(0.88f, 0.76f, 0.58f));
            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.transform.position = new Vector3(0f, 2.4f, -2.2f);
            back.transform.localScale = new Vector3(12f, 6f, 0.2f);
            back.GetComponent<MeshRenderer>().sharedMaterial =
                RetailBaron.Store.LowPoly.LowPolyPalette.Mat(new Color(0.99f, 0.93f, 0.82f));
            var lightGo = new GameObject("Key");
            var dl = lightGo.AddComponent<Light>();
            dl.type = LightType.Directional; dl.intensity = 1.3f;
            dl.shadows = LightShadows.None;
            dl.color = new Color(1f, 0.96f, 0.90f);
            lightGo.transform.rotation = Quaternion.Euler(30f, -24f, 0f);
            var fillGo = new GameObject("Fill");
            var fill = fillGo.AddComponent<Light>();
            fill.type = LightType.Directional; fill.intensity = 0.8f;
            fill.shadows = LightShadows.None;
            fillGo.transform.rotation = Quaternion.Euler(8f, 20f, 0f);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.85f, 0.82f, 0.76f);
            RenderSettings.ambientEquatorColor = new Color(0.78f, 0.72f, 0.64f);
            RenderSettings.ambientGroundColor = new Color(0.70f, 0.62f, 0.52f);

            var camGo = new GameObject("ProtoCam");
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = 46f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.99f, 0.93f, 0.82f);

            var f = LoadPrototype("Prototype_MPFB_CustomerF", new Vector3(-0.45f, 0f, 0f), 8f);
            var m = LoadPrototype("Prototype_MPFB_CustomerM", new Vector3(0.45f, 0f, 0f), -8f);
            yield return new WaitForSecondsRealtime(1.2f); // life layer settles

            cam.transform.position = new Vector3(0f, 1.45f, 3.4f);
            cam.transform.LookAt(new Vector3(0f, 0.95f, 0f));
            yield return null;
            Snap(cam, "prototype_01_pair_stage");

            cam.transform.position = new Vector3(0.55f, 1.62f, 1.35f);
            cam.transform.LookAt(new Vector3(-0.42f, 1.48f, 0f));
            yield return null;
            Snap(cam, "prototype_02_face_closeup");

            // Inside the actual store at gameplay distance.
            Object.Destroy(f); Object.Destroy(m);
            Object.Destroy(floor); Object.Destroy(back);
            Object.Destroy(lightGo); Object.Destroy(fillGo); Object.Destroy(camGo);
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            var view = Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(view);
            var pf = LoadPrototype("Prototype_MPFB_CustomerF", new Vector3(-1.2f, 0f, 2.2f), 175f);
            var pm = LoadPrototype("Prototype_MPFB_CustomerM", new Vector3(0.2f, 0f, 2.6f), 185f);
            yield return new WaitForSecondsRealtime(1.0f);
            Snap(view.cam, "prototype_03_in_store");
            Object.Destroy(pf); Object.Destroy(pm);
            Debug.Log("PROTOTYPE_FRAMES done -> " + Dir);
        }

        void Snap(Camera cam, string name)
        {
            const int W = 810, H = 1440;
            var rt = new RenderTexture(W, H, 24);
            var prev = cam.targetTexture;
            cam.targetTexture = rt;
            cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(W, H, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, W, H), 0, 0);
            tex.Apply();
            File.WriteAllBytes(Path.Combine(Dir, name + ".png"), tex.EncodeToPNG());
            cam.targetTexture = prev;
            RenderTexture.active = null;
            Object.Destroy(rt); Object.Destroy(tex);
        }
    }
}
