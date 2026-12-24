using System;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Local-only visual QA (2026-12-17): enters Play mode on the Store scene under Xvfb/software GL,
    /// lets the game run, and captures frames to RB_RENDER_DIR. Not part of the shipped game.
    /// Usage: Unity -batchmode -projectPath ... -executeMethod RetailBaron.EditorTools.RenderCapture.Capture
    /// (without -nographics, under xvfb-run with LIBGL_ALWAYS_SOFTWARE=1)
    /// </summary>
    [InitializeOnLoad]
    public static class RenderCapture
    {
        static double _start;
        static int _shots;
        static bool _armed;

        static RenderCapture()
        {
            EditorApplication.playModeStateChanged += OnState;
        }

        public static void Capture()
        {
            var dir = Environment.GetEnvironmentVariable("RB_RENDER_DIR");
            if (string.IsNullOrEmpty(dir)) dir = "/tmp/rb-renders";
            Directory.CreateDirectory(dir);
            EditorSceneManager.OpenScene("Assets/_Project/Scenes/Store.unity");
            _armed = true;
            EditorApplication.EnterPlaymode();
        }

        static void OnState(PlayModeStateChange state)
        {
            if (!_armed) return;
            if (state == PlayModeStateChange.EnteredPlayMode)
            {
                _start = EditorApplication.timeSinceStartup;
                _shots = 0;
                EditorApplication.update += Tick;
            }
            else if (state == PlayModeStateChange.ExitingPlayMode)
            {
                EditorApplication.update -= Tick;
            }
        }

        static void Tick()
        {
            double t = EditorApplication.timeSinceStartup - _start;
            // Shots at ~6 s (FTUE/store populated) and ~14 s (crowd built up)
            if ((_shots == 0 && t > 6) || (_shots == 1 && t > 14))
            {
                var dir = Environment.GetEnvironmentVariable("RB_RENDER_DIR");
                if (string.IsNullOrEmpty(dir)) dir = "/tmp/rb-renders";
                string path = Path.Combine(dir, $"frame-{_shots + 1}.png");
                ScreenCapture.CaptureScreenshot(path, 1);
                Debug.Log("RB_RENDER captured " + path + " at t=" + t.ToString("0.0"));
                _shots++;
            }
            if (t > 20)
            {
                _armed = false;
                EditorApplication.Exit(0);
            }
        }
    }
}
