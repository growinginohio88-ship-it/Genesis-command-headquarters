using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>Marks something in the store the player can tap.</summary>
    public class TapTarget : MonoBehaviour
    {
        public enum Kind { Shelf, Register, Customer, SectionPad, Mess, Light } // RB-2.8.2: expansion pad; Phase 3: tappable mess; Phase 4: buildable light
        public Kind kind;
        public Shelf shelf;
        public Customer customer; // RB-W4: a tappable person (a thief — tap-to-catch)
        public SectionId section; // RB-2.8.2: which parcel this pad previews
        public Mess mess; // RB-2.8.2 Phase 3: the mess to clean
        public new LightFixture light; // RB-2.8.2 Phase 4: the placed light to move/sell

        public void Init(Kind k, Shelf s) { kind = k; shelf = s; }
        public void InitCustomer(Customer c) { kind = Kind.Customer; customer = c; }
    }
}
