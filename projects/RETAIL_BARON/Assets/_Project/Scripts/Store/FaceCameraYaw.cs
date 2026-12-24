using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// RETIRED (2.8.1, Mark's playtest directive: "NONE of the images or banners
    /// should move as you move around"). This was a yaw-only camera billboard for
    /// flat sprite visuals; it is now a deliberate NO-OP so the ~42 prefabs and
    /// the editor setup scripts (Proto2Setup/Proto21Setup) that still carry /
    /// add the component keep working with no missing-script or null-ref fallout.
    /// The visual keeps whatever fixed local rotation it was authored with —
    /// anchored to its parent (figure facing, shelf rotation, fixture mount) —
    /// and never tracks the camera. Do not re-add tracking here; mount signs /
    /// art at a fixed readable angle instead (see StoreViewVisualPass labels).
    /// </summary>
    public class FaceCameraYaw : MonoBehaviour
    {
        // Intentionally empty: no LateUpdate, no camera lookup, no rotation.
    }
}
