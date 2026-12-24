using System;
using System.Collections.Generic;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store.LowPoly;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.7 (workstream 5, issues #9 + #10) — the PLAYABLE BARON LOOP.
    ///
    /// #9: the Baron lives at the store ENTRANCE now. BuildRegister (hook edits in
    /// StoreView.cs, marked) parents him to the store root at
    /// <see cref="BaronEntrancePos"/> instead of inside the checkout group, so he
    /// greets from the door and no longer rides along when the till is moved.
    /// Still exactly ONE Baron: the same BaronMarker / BaronRegistry discipline,
    /// the same single _baronAnim — this file only moves and drives him.
    ///
    /// #10: BARON MODE. Enter by tapping the Baron in the world (TapAt hook) or
    /// the HUD's BE THE BARON button (GameHudBaron27.cs). While in the mode:
    ///  • Drag on the floor = the Baron walks toward your finger; tap the floor
    ///    = walk there; tap a shelf = walk to its front; tap the stockroom end of
    ///    the floor = walk to the warehouse. Movement follows the sim's own BFS
    ///    routes (StoreLayout.Route over StoreSimulation.BlockedGrid — the same
    ///    grid shoppers use), so he walks AROUND shelves, never through them.
    ///  • At the WAREHOUSE (the physical stockroom dressing along the back wall,
    ///    BuildStockroom in StoreViewVisualPass.cs; its stand point is the
    ///    manager's stockroom waypoint) he picks up a box: a claim on ready
    ///    warehouse goods via StoreSimulation.BaronClaimBox (default: the product
    ///    of the emptiest assigned shelf; the HUD picker offers every stocked
    ///    product). The carry is VISIBLE — LowPolyFigure's Carry pose + the
    ///    BaronModel carry-box prop, tinted with the product's colour.
    ///  • At a shelf assigned that product, the HUD's big STOCK IT button (and
    ///    tapping the shelf) stocks through StoreSimulation.BaronStockBox —
    ///    Warehouse.Take → Shelf.AddStock → OnRestock, the sim's real transfer
    ///    internals, so the JuiceDirector's sparkle/SFX/pop-in fire and counts
    ///    and invoice costs stay honest. The Baron loop NEVER buys stock.
    ///  • DROP releases the claim (goods never left the warehouse — see
    ///    BaronCarry's accounting contract), EXIT restores the camera and walks
    ///    the Baron home. Staff automation is untouched throughout.
    ///
    /// Camera: while in the mode the rig's pan target follows the Baron (the
    /// player's zoom is left alone); on exit the pre-mode pan/zoom are restored.
    /// Normal camera/tap input is suspended by a marked hook in HandleInput —
    /// this file polls the pointer itself, with the same UI-block and
    /// tap-vs-drag rules as the main input path.
    ///
    /// Save safety: Baron mode is pure view/control state — no save fields, no
    /// schema change. The carry is a CLAIM (BaronCarry), so a save or quit
    /// mid-carry cannot duplicate or vanish goods; exiting the mode drops the
    /// claim through the same BaronDropBox path as the DROP button.
    /// </summary>
    public partial class StoreView
    {
        // ------------------------------------------------------------------ state
        public bool BaronMode { get; private set; }
        /// <summary>The Baron's carry box (a claim on warehouse goods — BaronCarry).</summary>
        public BaronCarry BaronBox { get; } = new BaronCarry();
        public event Action BaronTapped;                 // world tap on the Baron (HUD enters the mode)
        public event Action<bool> BaronModeChanged;      // HUD shows/hides the Baron bar
        public event Action<Shelf, int> BaronStocked;    // shelf, units — HUD toast (juice rides OnRestock)
        public event Action BaronArrivedWarehouse;       // HUD opens the box picker

        PersonAnimator _baronBound;                      // the figure instance the mode state belongs to
        readonly List<Vec2> _baronRoute = new List<Vec2>();
        Shelf _baronTargetShelf;
        bool _baronGoWarehouse, _baronReturning;
        float _baronHeading;
        Vector2 _baronSavedPan; float _baronSavedZoom; bool _baronCamSaved;
        bool _baronPressActive, _baronPressUi, _baronDragging;
        Vector2 _baronPressPos;
        Vec2 _baronDragTarget;
        bool _baronHasDragTarget;
        float _baronPinchDist = -1f;

        public const float BaronWalkSpeed = 3.0f;        // RB-2.8.1: up from 2.6 — crossing the store felt like wading
        // RB-2.8.2 latency: heading turns at a capped rate instead of an
        // exponential slerp (tau ~83 ms, ~190 ms to 90% — he visibly slid
        // sideways/backwards while turning). 720°/s = a 90° turn in 125 ms.
        public const float BaronTurnDegPerSec = 720f;
        const float BaronNearDist = 1.7f;                // "standing at it" distance (stand points sit ~1.15 m out)

        // ------------------------------------------------------------------ places
        /// <summary>#9: the Baron's home — just inside the entrance, beside the
        /// door (the same spot the manager's door waypoint uses), in store-root
        /// coordinates. He spawns here and walks back here when the mode ends.</summary>
        public Vector3 BaronEntrancePos()
        {
            var tier = _sim != null ? _sim.TierDef : null;
            float size = tier != null ? tier.floorSize : 11f;
            float half = size / 2f;
            float centreZ = -size * 0.25f + 1.5f;
            float frontZ = _sim != null ? _sim.Footprint.MaxZ : (centreZ + half);
            var door = _sim != null ? _sim.Layout.DoorPos(tier) : new Vec2(-3.6f, 0f);
            return new Vector3(door.x + 1.4f, 0, frontZ - 1.3f);
        }

        /// <summary>Where the Baron stands to work the warehouse: the stockroom
        /// stand point on the back wall (the manager's waypoint 2 — the physical
        /// stockroom dressing BuildStockroom builds along that wall).</summary>
        public Vector3 BaronWarehousePos() => ManagerWaypointPos(2);

        public Vector3 BaronPosition => _baronAnim != null ? _baronAnim.transform.localPosition : BaronEntrancePos();
        Vec2 BaronPos2 => new Vec2(BaronPosition.x, BaronPosition.z);
        /// <summary>RB-2.8.1: "at the warehouse" means INSIDE the closet, not
        /// merely within 1.7 m of the pickup stand — that radius reached
        /// through the partition, so the picker/auto-pickup fired from the
        /// shop floor outside the room. The whole closet interior is the
        /// trigger (generous once he has walked in through the doorway);
        /// the HUD picker, its info line and the auto-pickup all read this.</summary>
        public bool BaronNearWarehouse => _sim != null
            && WarehouseState.ClosetContains(_sim.Warehouse.Level, _sim.TierDef.floorSize, BaronPos2);
        public ProductDef BaronCarryProduct => _sim != null && BaronBox.ProductId != null ? _sim.E.products.Find(p => p.id == BaronBox.ProductId) : null;

        LowPolyFigure BaronFigure() => _baronAnim != null ? _baronAnim.GetComponent<LowPolyFigure>() : null;

        // ------------------------------------------------------------------ mode enter/exit
        public bool EnterBaronMode()
        {
            if (_sim == null || _baronAnim == null || LayoutMode || BaronMode) return false;
            BaronMode = true;
            _baronReturning = false;
            _baronRoute.Clear(); _baronTargetShelf = null; _baronGoWarehouse = false;
            _baronSavedPan = _panTarget; _baronSavedZoom = _zoomTarget; _baronCamSaved = true;
            _baronHeading = _baronAnim.transform.localEulerAngles.y * Mathf.Deg2Rad;
            var fig = BaronFigure();
            if (fig != null) fig.SetPose(FigurePose.Wave, 1.2f); // "that's me!" — the greeting on taking control
            AudioDirector.Instance?.Play(Sfx.Happy, 0, 0.5f);
            BaronModeChanged?.Invoke(true);
            return true;
        }

        public void ExitBaronMode()
        {
            if (!BaronMode) return;
            BaronDrop(); // the claim is released on exit — the drop/return path (goods never left the warehouse)
            BaronMode = false;
            _baronTargetShelf = null; _baronGoWarehouse = false;
            if (_baronCamSaved) { _panTarget = _baronSavedPan; _zoomTarget = _baronSavedZoom; _baronCamSaved = false; }
            _baronReturning = true;
            RouteBaronTo(new Vec2(BaronEntrancePos().x, BaronEntrancePos().z)); // he walks home on his own
            BaronModeChanged?.Invoke(false);
        }

        // ------------------------------------------------------------------ the loop's verbs (HUD + tests drive these)
        public void BaronGoToWarehouse()
        {
            if (!BaronMode || _sim == null) return;
            _baronTargetShelf = null; _baronGoWarehouse = true;
            var w = BaronWarehousePos();
            RouteBaronTo(new Vec2(w.x, w.z));
        }

        public void BaronGoToShelf(Shelf shelf)
        {
            if (!BaronMode || _sim == null || shelf == null || !shelf.Placed) return;
            _baronTargetShelf = shelf; _baronGoWarehouse = false;
            RouteBaronTo(_sim.StandPos(shelf));
        }

        /// <summary>Claim a box of this product at the warehouse. Returns units claimed.
        /// RB-2.8.1: gated on actually standing inside the closet
        /// (BaronNearWarehouse) — no picking up through the partition.</summary>
        public int BaronPickUp(ProductDef product)
        {
            if (_sim == null || product == null || !BaronNearWarehouse) return 0;
            int n = _sim.BaronClaimBox(BaronBox, product);
            if (n > 0) { RefreshCarryVisual(); AudioDirector.Instance?.Play(Sfx.Purchase, 0, 0.5f); }
            return n;
        }

        /// <summary>Claim the default box: the emptiest assigned shelf's product.</summary>
        public int BaronPickUpDefault() => _sim != null ? BaronPickUp(_sim.BaronDefaultCarryProduct()) : 0;

        /// <summary>The shelf STOCK IT would fill right now: a placed shelf the
        /// Baron is standing at, assigned the carried product, with room left.
        /// Null when there is nothing to stock here.</summary>
        public Shelf BaronStockTarget()
        {
            if (_sim == null || !BaronBox.Carrying) return null;
            Shelf best = null; float bestD = BaronNearDist;
            foreach (var s in _sim.Shelves)
            {
                if (!s.Placed || s.Product == null || s.Product.id != BaronBox.ProductId) continue;
                if (s.Stock >= s.MaxStock) continue;
                float d = Vec2.Distance(BaronPos2, _sim.StandPos(s));
                if (d <= bestD) { bestD = d; best = s; }
            }
            return best;
        }

        /// <summary>Stock the carried box onto the shelf the Baron is standing at,
        /// through the sim's warehouse→shelf transfer (BaronStockBox). Returns
        /// units stocked; the shelf pop-in, sparkle and Restock SFX ride the
        /// sim's OnRestock event into JuiceDirector, like every other restock.</summary>
        public int BaronStockIt()
        {
            var shelf = BaronStockTarget();
            if (shelf == null || _sim == null) return 0;
            int n = _sim.BaronStockBox(BaronBox, shelf);
            if (n > 0)
            {
                RefreshCarryVisual();
                BaronStocked?.Invoke(shelf, n);
            }
            else RefreshCarryVisual(); // POLISH #1 (D2): a refused stock may have shrunk/cleared the claim — the box in his hands must agree
            return n;
        }

        /// <summary>POLISH #1 (D2): revalidate the carry claim against the
        /// warehouse's current ready goods (staff automation may have drained
        /// the claimed product since pick-up) and refresh the carry visual if
        /// the claim shrank or cleared. The HUD calls this every frame while
        /// the carry bar is up, so the bar's ×N is always real. Returns true
        /// when the claim changed.</summary>
        public bool RevalidateBaronClaim()
        {
            if (_sim == null || !BaronBox.Carrying) return false;
            int before = BaronBox.Units;
            _sim.BaronRevalidateClaim(BaronBox);
            if (BaronBox.Carrying && BaronBox.Units == before) return false;
            RefreshCarryVisual();
            return true;
        }

        /// <summary>Drop the box: release the claim (BaronDropBox). No goods move —
        /// they were only ever claimed, never lifted out of the warehouse.</summary>
        public void BaronDrop()
        {
            if (_sim != null) _sim.BaronDropBox(BaronBox);
            else BaronBox.Clear();
            RefreshCarryVisual();
        }

        /// <summary>Make the carry VISIBLE: Carry pose + the carry-box prop,
        /// tinted with the carried product's colour; empty hands restore Auto
        /// (idle/walk) and hide the prop.</summary>
        void RefreshCarryVisual()
        {
            var fig = BaronFigure();
            if (fig == null) return;
            if (BaronBox.Carrying)
            {
                fig.SetPose(FigurePose.Carry); // holds until changed; ApplyPose shows the box
                if (fig.carryBox != null)
                {
                    fig.carryBox.gameObject.SetActive(true);
                    var p = BaronCarryProduct;
                    if (p != null && ColorUtility.TryParseHtmlString(p.colorHex, out var col))
                    {
                        var mpb = new MaterialPropertyBlock();
                        foreach (var r in fig.carryBox.GetComponentsInChildren<Renderer>())
                        {
                            r.GetPropertyBlock(mpb);
                            mpb.SetColor("_BaseColor", col);
                            mpb.SetColor("_Color", col);
                            r.SetPropertyBlock(mpb);
                        }
                    }
                }
            }
            else
            {
                if (fig.carryBox != null) fig.carryBox.gameObject.SetActive(false);
                fig.SetPose(FigurePose.Auto);
            }
        }

        // ------------------------------------------------------------------ movement
        void RouteBaronTo(Vec2 dest)
        {
            _baronRoute.Clear();
            if (_sim == null) return;
            var pts = _sim.Layout.Route(_sim.BlockedGrid(), BaronPos2, dest);
            _baronRoute.AddRange(pts);
            // POLISH #1 (D9): the straight-line fallback only fires when the
            // destination is actually NEAR (a stand point in the same open
            // patch; Movement281's PrepareRoute still sanitises it). An empty
            // route to a FAR destination means unreachable — RB-2.8.1: with
            // the corridor fallback gone this is now a real outcome, so clear
            // the arrival flags too: he stays put and no warehouse/shelf
            // arrival fires for a place he never reached.
            if (_baronRoute.Count == 0 && Vec2.Distance(BaronPos2, dest) > 0.05f && Vec2.Distance(BaronPos2, dest) <= BaronNearDist)
                _baronRoute.Add(dest); // near enough to walk straight (sanitised downstream)
            else if (_baronRoute.Count == 0 && Vec2.Distance(BaronPos2, dest) > BaronNearDist)
            {
                _baronGoWarehouse = false;
                _baronTargetShelf = null;
                _baronReturning = false;
            }
            // RB-2.8.2 latency: sanitise NOW, in the same call that ordered
            // the route. Before, Movement281Frame prepared the route AFTER
            // StepBaronRoute had already stepped along the raw BFS route —
            // whose first waypoint is a cell centre that can sit BEHIND him
            // (measured: first step went +z, away from a -z target), so the
            // first visible motion was a backwards stutter, then a correction.
            PrepareBaronRouteNow281();
        }

        /// <summary>Advance the Baron along his route. Returns true while walking.</summary>
        bool StepBaronRoute(float dt)
        {
            if (_baronAnim == null || _baronRoute.Count == 0) return false;
            var t = _baronAnim.transform;
            var pos = BaronPos2;
            var goal = _baronRoute[0];
            var delta = goal - pos;
            float dist = delta.Length;
            float step = BaronWalkSpeed * dt;
            if (dist <= Mathf.Max(0.09f, step))
            {
                pos = goal;
                _baronRoute.RemoveAt(0);
            }
            else
            {
                pos += delta * (step / dist);
                _baronHeading = Mathf.Atan2(delta.x, delta.z);
            }
            var lp = t.localPosition;
            lp.x = pos.x; lp.z = pos.z; // y is the PersonAnimator hop's — leave it alone
            t.localPosition = lp;
            var target = Quaternion.Euler(0, _baronHeading * Mathf.Rad2Deg, 0);
            t.localRotation = Quaternion.RotateTowards(
                t.localRotation, target, BaronTurnDegPerSec * dt);
            return true;
        }

        void FollowBaronCamera()
        {
            if (_sim == null) return;
            var bp = BaronPosition;
            _panTarget = new Vector2( // RB-2.8.2: rect-span pan bounds
                CameraMath.ClampPan(bp.x - _camBaseTarget.x, _sim.Footprint.Width),
                CameraMath.ClampPan(bp.z - _camBaseTarget.z, _sim.Footprint.Depth));
            // Zoom is the player's — the follow never fights their pinch/wheel.
        }

        // ------------------------------------------------------------------ per-frame (called from StoreView.Update via the marked hook)
        void BaronModeFrame(float dt)
        {
            if (_sim == null || _baronAnim == null) return;
            // A rebuild / new game replaced the figure: the mode belonged to the
            // old one. Reset quietly — the claim is dropped (it never held goods).
            if (_baronBound != _baronAnim)
            {
                _baronBound = _baronAnim;
                if (BaronMode) { BaronMode = false; BaronModeChanged?.Invoke(false); }
                BaronBox.Clear();
                _baronRoute.Clear(); _baronReturning = false; _baronTargetShelf = null; _baronGoWarehouse = false;
                RefreshCarryVisual();
            }
            if (BaronMode) BaronPointerInput();
            bool walking = StepBaronRoute(dt);
            if (!walking && _baronRoute.Count == 0)
            {
                if (_baronGoWarehouse)
                {
                    _baronGoWarehouse = false;
                    // RB-2.8.1: only a Baron who actually got inside the
                    // closet picks up / opens the picker — a route that ended
                    // at the doorway (clamped, stuck, layout changed) does not.
                    if (BaronNearWarehouse)
                    {
                        if (!BaronBox.Carrying) BaronPickUpDefault(); // the default box, straight into his hands
                        BaronArrivedWarehouse?.Invoke();
                    }
                }
                if (_baronReturning) _baronReturning = false;
                _baronTargetShelf = null;
            }
            if (BaronMode) FollowBaronCamera();
            // Puppet-path figures take the clip vocabulary; low-poly figures read
            // their limbs from actual movement + the carry prop (LowPolyFigure).
            if (_baronAnim.HasClips)
                _baronAnim.Play(walking ? "Walk" : BaronBox.Carrying ? "CarryBox" : "BaronIdle");
        }

        // ------------------------------------------------------------------ pointer (Baron mode only; HandleInput stands down via its marked hook)
        void BaronPointerInput()
        {
            if (cam == null || !InputEnabled || CameraLocked || ExteriorView) return;
            var pointer = Pointer.current;
            if (pointer == null) return;
            var pos = pointer.position.ReadValue();

            // Pinch zoom still works — the follow camera keeps the pan, the
            // player keeps the zoom. RB-2.8.2: a pinch that starts with one
            // finger already down cancels the route that finger's press just
            // ordered (the player meant "zoom", not "walk there"), and the
            // press is consumed so the surviving finger does not re-route
            // him when the pinch ends.
            var ts = Touchscreen.current;
            if (ts != null && ts.touches.Count >= 2 && ts.touches[0].isInProgress && ts.touches[1].isInProgress)
            {
                float d = Vector2.Distance(ts.touches[0].position.ReadValue(), ts.touches[1].position.ReadValue());
                if (_baronPinchDist > 0 && d > 0) _zoomTarget = CameraMath.ClampZoom(_zoomTarget * d / _baronPinchDist);
                _baronPinchDist = d;
                if (_baronPressActive)
                {
                    _baronPressActive = false; _baronDragging = false;
                    _baronRoute.Clear();
                    _baronTargetShelf = null; _baronGoWarehouse = false; _baronReturning = false;
                }
                return;
            }
            _baronPinchDist = -1f;
            var mouse = Mouse.current;
            if (mouse != null)
            {
                float sc = mouse.scroll.ReadValue().y;
                if (Mathf.Abs(sc) > 0.01f) _zoomTarget = CameraMath.ClampZoom(_zoomTarget * (1f + sc * 0.0012f));
            }

            // RB-2.8.2 LATENCY (Mark: "seriously delayed"): act on PRESS, not
            // release. Before, a tap only routed on wasReleasedThisFrame, so
            // first motion waited out the whole finger contact (measured in
            // BaronControlLatencyTests: press→move = the full 9-frame hold,
            // ~150 ms at 60 fps for a quick tap, proportionally worse for a
            // natural longer one), and a drag first had to cross the 28 px
            // tap threshold. In Baron mode there is no camera pan to protect
            // and no tap/drag ambiguity to resolve — the press point IS the
            // order. Holding and moving the finger re-routes (drag), lifting
            // it changes nothing: he is already walking.
            if (pointer.press.wasPressedThisFrame)
            {
                _baronPressActive = true; _baronDragging = false; _baronHasDragTarget = false;
                _baronPressPos = pos;
                _baronPressUi = UiBlocks(pos) || (EventSystem.current != null && EventSystem.current.IsPointerOverGameObject());
                if (!_baronPressUi)
                {
                    BaronTap(pos); // route / go-to-shelf / warehouse / stock, now
                    // Seed the drag target with the press floor point so a
                    // still finger never re-routes him off a shelf/warehouse
                    // order; only real finger travel (>0.35 m of floor) does.
                    if (FloorPoint(pos, out var wp0))
                    {
                        _baronDragTarget = new Vec2(wp0.x, wp0.z);
                        _baronHasDragTarget = true;
                    }
                }
            }
            if (pointer.press.isPressed && _baronPressActive && !_baronPressUi)
            {
                if (!_baronDragging && !CameraMath.IsTap(Vector2.Distance(pos, _baronPressPos))) _baronDragging = true;
                if (FloorPoint(pos, out var wp))
                {
                    // Held finger = walk toward it, re-routed as it moves
                    // (0.35 m of floor travel per re-route, RB-2.8.1).
                    var target = new Vec2(wp.x, wp.z);
                    if (!_baronHasDragTarget || Vec2.Distance(target, _baronDragTarget) > 0.35f)
                    {
                        _baronDragTarget = target; _baronHasDragTarget = true;
                        _baronTargetShelf = null; _baronGoWarehouse = false; _baronReturning = false;
                        RouteBaronTo(target);
                    }
                }
            }
            if (pointer.press.wasReleasedThisFrame && _baronPressActive)
            {
                // Nothing to confirm on release — the press already acted.
                _baronPressActive = false;
                _baronDragging = false;
            }
        }

        /// <summary>A tap in Baron mode: a shelf = go there (and stock it if
        /// already standing at it with the right box); the stockroom = go to the
        /// warehouse; anywhere else on the floor = walk there.</summary>
        void BaronTap(Vector2 screen)
        {
            var ray = cam.ScreenPointToRay(screen);
            if (Physics.Raycast(ray, out var hit, 200f))
            {
                var tap = hit.collider.GetComponentInParent<TapTarget>();
                if (tap != null && tap.kind == TapTarget.Kind.Mess && tap.mess != null)
                {
                    BaronCleanMess(tap.mess); // Phase 3: tap mess in Baron mode too
                    return;
                }
                if (tap != null && tap.kind == TapTarget.Kind.Shelf && tap.shelf != null)
                {
                    var shelf = tap.shelf;
                    if (BaronStockTarget() == shelf) { BaronStockIt(); return; }
                    BaronGoToShelf(shelf);
                    return;
                }
            }
            if (FloorPoint(screen, out var wp))
            {
                var target = new Vec2(wp.x, wp.z);
                var w = BaronWarehousePos();
                if (Vec2.Distance(target, new Vec2(w.x, w.z)) <= BaronNearDist + 0.6f) { BaronGoToWarehouse(); return; }
                _baronTargetShelf = null; _baronGoWarehouse = false; _baronReturning = false;
                RouteBaronTo(target);
            }
        }
    }
}
