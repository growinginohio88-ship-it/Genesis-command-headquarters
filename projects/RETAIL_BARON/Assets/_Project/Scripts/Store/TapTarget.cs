using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>Marks something in the store the player can tap.</summary>
    public class TapTarget : MonoBehaviour
    {
        public enum Kind { Shelf, Register }
        public Kind kind;
        public Shelf shelf;

        public void Init(Kind k, Shelf s) { kind = k; shelf = s; }
    }
}
