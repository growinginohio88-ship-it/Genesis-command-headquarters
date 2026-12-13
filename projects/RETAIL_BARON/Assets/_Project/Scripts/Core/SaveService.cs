using System;
using System.IO;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Core
{
    /// <summary>Local JSON save with a previous-generation recovery copy.</summary>
    public static class SaveService
    {
        static string PathFor(string slot) => Path.Combine(Application.persistentDataPath, slot + ".json");

        static SaveData ReadValid(string path)
        {
            if (!File.Exists(path)) return null;
            try
            {
                var d = JsonUtility.FromJson<SaveData>(File.ReadAllText(path));
                if (d == null || d.version < 1 || d.version > SaveData.CurrentVersion ||
                    d.savedAtUnixSecs <= 0 || d.savedAtUnixSecs > 253402300799L ||
                    double.IsNaN(d.cash) || double.IsInfinity(d.cash) ||
                    double.IsNaN(d.earned) || double.IsInfinity(d.earned) ||
                    float.IsNaN(d.rep) || float.IsInfinity(d.rep)) return null;
                return d;
            }
            catch (Exception ex) { Debug.LogWarning("Invalid save " + Path.GetFileName(path) + ": " + ex.Message); return null; }
        }

        public static void Save(SaveData data, string slot = "store")
        {
            try
            {
                string path = PathFor(slot), tmp = path + ".tmp", backup = path + ".bak";
                File.WriteAllText(tmp, JsonUtility.ToJson(data));
                if (ReadValid(tmp) == null) throw new IOException("Temporary save did not validate.");
                if (!File.Exists(path)) { File.Move(tmp, path); return; }

                // Never replace a healthy backup with a damaged primary.
                bool primaryValid = ReadValid(path) != null;
                try { File.Replace(tmp, path, primaryValid ? backup : null); }
                catch (PlatformNotSupportedException)
                {
                    if (primaryValid) File.Copy(path, backup, true);
                    File.Delete(path);
                    File.Move(tmp, path);
                }
            }
            catch (Exception ex) { Debug.LogWarning("Save failed: " + ex.Message); }
        }

        public static SaveData Load(string slot = "store")
        {
            string path = PathFor(slot);
            var data = ReadValid(path);
            if (data != null) return data;
            data = ReadValid(path + ".bak");
            if (data != null) { Debug.LogWarning("Recovered previous Retail Baron save."); return data; }
            return ReadValid(path + ".tmp");
        }

        public static void Delete(string slot = "store")
        {
            string path = PathFor(slot);
            foreach (string file in new[] { path + ".tmp", path + ".bak", path })
                if (File.Exists(file)) File.Delete(file);
        }
    }
}
