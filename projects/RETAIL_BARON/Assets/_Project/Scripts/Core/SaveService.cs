using System;
using System.IO;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Core
{
    /// <summary>Local JSON save in persistentDataPath, written atomically. Cloud Save sync comes in Phase 3.</summary>
    public static class SaveService
    {
        static string PathFor(string slot) => System.IO.Path.Combine(Application.persistentDataPath, slot + ".json");

        public static void Save(SaveData data, string slot = "store")
        {
            try
            {
                string path = PathFor(slot), tmp = path + ".tmp";
                File.WriteAllText(tmp, JsonUtility.ToJson(data));
                if (File.Exists(path)) File.Replace(tmp, path, null);
                else File.Move(tmp, path);
            }
            catch (Exception ex) { Debug.LogWarning("Save failed: " + ex.Message); }
        }

        public static SaveData Load(string slot = "store")
        {
            try
            {
                string path = PathFor(slot);
                if (!File.Exists(path)) return null;
                var d = JsonUtility.FromJson<SaveData>(File.ReadAllText(path));
                return d != null && d.version >= 1 ? d : null;
            }
            catch (Exception ex) { Debug.LogWarning("Load failed: " + ex.Message); return null; }
        }

        public static void Delete(string slot = "store")
        {
            string path = PathFor(slot);
            if (File.Exists(path)) File.Delete(path);
        }
    }
}
