using System;
using RetailBaron.Simulation;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;

namespace RetailBaron.Store
{
    /// <summary>
    /// Visual Pass — the store camera rig and Layout-mode pointer handling (Baron Engine modules:
    /// CameraRig + Placement input). One finger drags to pan, pinch/wheel zooms (dolly, not FOV —
    /// FOV zoom warps the toy proportions), double-tap or the HUD button resets. All clamp/math
    /// rules live in Simulation.CameraMath so EditMode tests cover them.
    ///
    /// Input conflict scheme: a press that starts over UI never touches the world. Movement under
    /// the 12 px tap threshold is a tap; above it is a drag. In Layout mode a drag that starts on
    /// a shelf moves that shelf; a drag that starts on the floor pans. While a tray ghost is
    /// active, floor drags move the ghost and release (or a tap) confirms it.
    /// </summary>
    public partial class StoreView
    {
        // ---------------------------------------------------------------- rig state
        Vector2 _pan, _panTarget;
        float _zoom = 1f, _zoomTarget = 1f;
        public float CameraZoom => _zoomTarget;
        public Vector2 CameraPan => _panTarget;

        public void ResetCameraView() { _panTarget = Vector2.zero; _zoomTarget = 1f; ExteriorView = false; } // front wall fades by zoom (Phase 2)

        // Exterior (Front) view: a fixed framing of the storefront, parking lot and sign.
        public bool ExteriorView { get; private set; }
        public void ToggleExteriorView()
        {
            ExteriorView = !ExteriorView;
            // RB-2.8.2: no hard show/hide — TickFrontWall fades the facade
            // in for the exterior view and back out by zoom afterwards.
            if (!ExteriorView) ApplyCameraRig();
        }

        void ApplyExteriorCamera()
        {
            if (cam == null || _sim == null) return;
            float frontZ = _sim.Footprint.MaxZ;
            var door = _sim.Layout.DoorPos(_sim.TierDef);
            // Pulled back and up vs the first version (proof f16 framed only the facade):
            // the lot, bays and parked cars are the subject as much as the sign.
            // Cycle-1: pulled a touch further back/up so two-plus bays with parked
            // cars sit above the dock in frame (first f16 cropped the only car).
            // Prototype 2.3 NOTE: a tier-scaled closer framing for small stores
            // was tried here (dist 13.8 / height 8.1 at tier 1) and REJECTED on
            // its proof frame: at the closer distance the sign clipped under the
            // HUD and the lot, bays and neighbour context left the frame — a
            // worse picture than the wide shot it replaced. The proven 2.2
            // framing below stands unchanged. (See the 2.3 report.)
            // RB-2.8.2: distance scales with the widened footprint so the
            // whole facade + sign stay in the portrait frame at every size.
            float extra = Mathf.Max(0f, _sim.Footprint.Width - 11f);
            float lookX = (_sim.Footprint.CentreX + door.x * 2f) / 3f;
            cam.transform.position = new Vector3(lookX + 1.2f, 9.6f + extra * 0.85f, frontZ + 17.5f + extra * 1.7f);
            cam.transform.LookAt(new Vector3(lookX, 1.2f, frontZ + 1.0f));
        }

        /// <summary>Proof/debug hook: set the rig instantly (RenderProof uses this).</summary>
        public void SetCameraView(Vector2 pan, float zoom)
        {
            // RB-2.8.2: pan bounds follow the footprint rect spans.
            float spanX = _sim != null ? _sim.Footprint.Width : 11f;
            float spanZ = _sim != null ? _sim.Footprint.Depth : 11f;
            _pan = _panTarget = new Vector2(
                CameraMath.ClampPan(pan.x, spanX),
                CameraMath.ClampPan(pan.y, spanZ));
            _zoom = _zoomTarget = CameraMath.ClampZoom(zoom);
            ApplyCameraRig();
        }

        void ApplyCameraRig()
        {
            if (cam == null || CameraLocked || !_camBaseSet) return;
            if (ExteriorView) { ApplyExteriorCamera(); return; }
            var target = _camBaseTarget + new Vector3(_pan.x, 0, _pan.y);
            var offset = (_camBasePos - _camBaseTarget) / Mathf.Max(0.2f, _zoom);
            cam.transform.position = target + offset;
            cam.transform.LookAt(target);
        }

        void StepRig()
        {
            if (CameraLocked || !_camBaseSet) return;
            if (ExteriorView) { ApplyExteriorCamera(); return; }
            // RB-2.8.1 (movement): Baron-mode follow is a DEAD ZONE, not a
            // re-centre. FollowBaronCamera (StoreViewBaron.cs) pins the pan
            // target to the Baron every frame, so while dragging him the floor
            // point under a held finger kept shifting as the camera chased
            // him — he walked toward a moving target and the input felt like
            // it was fighting back. Here the target is recomputed from the
            // CURRENT pan: the camera only moves once the Baron (plus a small
            // heading lead) leaves a central box, and then only by the excess.
            // A held finger therefore keeps pointing at the same floor spot,
            // nearby shelves stay framed, and the player's zoom is untouched.
            // (StepRig runs before BaronModeFrame in Update, so this target
            // is the one that gets stepped; FollowBaronCamera's value is
            // overwritten here next frame before use.)
            float rate = 11f;
            if (BaronMode && _sim != null && _baronAnim != null)
            {
                var bp = BaronPosition;
                var lead = Vector2.zero;
                if (_baronRoute.Count > 0)
                    lead = new Vector2(Mathf.Sin(_baronHeading), Mathf.Cos(_baronHeading)) * 0.45f;
                _panTarget = BaronFollowPan(_pan, new Vector2(bp.x, bp.z) + lead,
                    new Vector2(_camBaseTarget.x, _camBaseTarget.z), _zoomTarget, Mathf.Max(_sim.Footprint.Width, _sim.Footprint.Depth));
                rate = 11f; // RB-2.8.2: same rate as the normal rig — the dead zone absorbs jitter, a slower glide only added perceived lag once he left the box
            }
            float k = 1f - Mathf.Exp(-rate * Time.deltaTime);
            var np = Vector2.Lerp(_pan, _panTarget, k);
            float nz = Mathf.Lerp(_zoom, _zoomTarget, k);
            if (np != _pan || !Mathf.Approximately(nz, _zoom)) { _pan = np; _zoom = nz; ApplyCameraRig(); }
        }

        /// <summary>RB-2.8.1: dead-zone follow pan. Returns the pan target that
        /// keeps <paramref name="baronWorld"/> inside a central box around the
        /// current view centre (baseTarget + pan), moving only by the excess
        /// past the box edge. The box shrinks as the player zooms in (same
        /// share of the screen), and the pan is clamped a little past the
        /// floor edge so the Baron can be followed right into a corner
        /// without the camera wandering off into the void. Pure — EditMode
        /// tested (MovementCollision281Tests).</summary>
        public static Vector2 BaronFollowPan(Vector2 pan, Vector2 baronWorld, Vector2 baseTarget,
                                             float zoom, float floorSize)
        {
            float z = Mathf.Max(0.2f, zoom);
            float deadX = 1.7f / z, deadZ = 1.3f / z;
            var centre = baseTarget + pan;
            float dx = baronWorld.x - centre.x;
            float dz = baronWorld.y - centre.y;
            var target = pan;
            if (dx > deadX) target.x += dx - deadX;
            else if (dx < -deadX) target.x += dx + deadX;
            if (dz > deadZ) target.y += dz - deadZ;
            else if (dz < -deadZ) target.y += dz + deadZ;
            float cap = floorSize * 0.52f;
            target.x = Mathf.Clamp(target.x, -cap, cap);
            target.y = Mathf.Clamp(target.y, -cap, cap);
            return target;
        }

        // ---------------------------------------------------------------- layout state
        public bool LayoutMode { get; private set; }
        public Shelf GhostShelf { get; private set; }
        public string GhostDecorId { get; private set; }
        public Shelf SelectedShelf { get; private set; }
        public int LayoutVersion { get; private set; }
        public event Action<string> LayoutMessage;         // reason strings for the HUD to toast
        public event Action<Vector3> PlacementConfirmed;   // world pos, for a juice burst

        Shelf _dragShelf;
        PlacedDecor _ghostDecor;
        GameObject _ghostDecorView;
        int _ghostCx, _ghostCz, _ghostRot;
        string _ghostReason;
        GameObject _gridOverlay;
        Texture2D _gridOverlayTex;
        Material _gridOverlayMat;
        int _overlayTier = -1;

        void DisposeGridOverlayResources()
        {
            if (_gridOverlay != null) { Destroy(_gridOverlay); _gridOverlay = null; }
            if (_gridOverlayMat != null) { Destroy(_gridOverlayMat); _gridOverlayMat = null; }
            if (_gridOverlayTex != null) { Destroy(_gridOverlayTex); _gridOverlayTex = null; }
            _overlayTier = -1;
        }

        public bool GhostCheckout { get; private set; }
        // RB-W4: the guard-post ghost — placing/moving the guard's post is the
        // same one-cell ghost flow as decor, judged by GuardPlacementReason.
        public bool GhostGuard { get; private set; }
        GameObject _ghostGuardView;
        // RB-2.8.2 Phase 4: the lighting ghost — snaps between anchors
        // (ceiling grid / walls / lamp posts), never free floor cells.
        public LightFixture GhostLight { get; private set; }
        public int GhostLightAnchor { get; private set; }
        GameObject _ghostLightView;
        public event Action<LightFixture> LightTapped; // Build-mode tap on a placed light
        public bool GhostActive => GhostShelf != null || GhostDecorId != null || GhostCheckout || GhostGuard || GhostLight != null;
        int _origCx, _origCz, _origRot; bool _hasOrig;
        GameObject _ghostArrow;
        public string GhostReason => _ghostReason;

        public void SetLayoutMode(bool on)
        {
            LayoutMode = on;
            if (!on) { CancelGhost(); SelectedShelf = null; _dragShelf = null; }
            RefreshGridOverlay();
            LayoutVersion++;
        }

        void RefreshGridOverlay()
        {
            if (_gridOverlay != null) { Destroy(_gridOverlay); _gridOverlay = null; _overlayTier = -1; }
            if (!LayoutMode || _sim == null || _root == null) return;
            _overlayTier = _sim.Tier;
            // RB-2.8.2: overlay covers the whole grid; cells light by
            // the footprint rect (parcels included) via Grid.InFloor.
            int cols32 = LayoutGrid.Width - LayoutGrid.MinCellX, rows32 = LayoutGrid.Height - LayoutGrid.MinCellZ;
            int px = cols32 * 32, pz = rows32 * 32;
            if (_gridOverlayTex == null || _gridOverlayTex.width != px || _gridOverlayTex.height != pz)
            {
                if (_gridOverlayTex != null) Destroy(_gridOverlayTex);
                _gridOverlayTex = new Texture2D(px, pz, TextureFormat.RGBA32, false);
            }
            var tex = _gridOverlayTex;
            var cols = new Color32[px * pz];
            var line = new Color32(242, 193, 78, 150);
            // Placement highlights (Mark's spec): with an item in hand, every cell is coloured
            // by the SAME validity function the commit uses — legal anchors glow gold-green,
            // illegal floor cells dim red. No parallel guesswork.
            CellMap glow = null;
            if (GhostActive && GhostLight == null) glow = ComputeGlow(); // lights glow by anchor discs
            var origCells = new System.Collections.Generic.HashSet<(int, int)>();
            if (_hasOrig)
            {
                bool wide = GhostCheckout || GhostShelf != null;
                foreach (var c in LayoutGrid.Footprint(_origCx, _origCz, _origRot, wide)) origCells.Add(c);
                if (!wide) origCells.Add((_origCx, _origCz));
            }
            for (int y = 0; y < pz; y++)
                for (int x = 0; x < px; x++)
                {
                    int cellX = x / 32 + LayoutGrid.MinCellX, cellZ = y / 32 + LayoutGrid.MinCellZ;
                    bool inFloor = _sim.Layout.Grid.InFloor(cellX, cellZ);
                    bool onLine = x % 32 < 2 || y % 32 < 2;
                    var col = inFloor && onLine ? line : new Color32(0, 0, 0, 0);
                    if (glow != null && inFloor)
                        col = glow[cellX, cellZ] ? new Color32(110, 255, 140, 95) : new Color32(255, 70, 60, 50);
                    if (origCells.Contains((cellX, cellZ)) && (x % 32 < 4 || x % 32 > 27 || y % 32 < 4 || y % 32 > 27))
                        col = new Color32(255, 255, 255, 200); // the item's original spot, outlined
                    cols[y * px + x] = col;
                }
            var flipped = new Color32[px * pz];
            for (int y = 0; y < pz; y++)
                for (int x = 0; x < px; x++)
                    flipped[(pz - 1 - y) * px + x] = cols[y * px + x];
            tex.SetPixels32(flipped); tex.Apply();
            if (_gridOverlayMat == null)
            {
                _gridOverlayMat = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard"));
                _gridOverlayMat.SetFloat("_Surface", 1f); _gridOverlayMat.SetOverrideTag("RenderType", "Transparent"); _gridOverlayMat.renderQueue = 2900; _gridOverlayMat.SetInt("_ZWrite", 0);
            }
            _gridOverlayMat.mainTexture = tex;
            _gridOverlay = Quad(_root, new Vector3(LayoutGrid.OriginX + LayoutGrid.MinCellX + cols32 / 2f, 0.05f, LayoutGrid.OriginZ + LayoutGrid.MinCellZ + rows32 / 2f), new Vector2(cols32, rows32), _gridOverlayMat, "GridOverlay");
            _gridOverlay.transform.localRotation = Quaternion.Euler(-90, 0, 0);
        }

        // ---------------------------------------------------------------- ghost lifecycle
        /// <summary>Per-cell legal-anchor map for the item in hand, computed from the very
        /// reason functions Place/✓ will use (single source of truth).</summary>
        CellMap ComputeGlow()
        {
            var glow = new CellMap();
            foreach (var (cx, cz) in _sim.Layout.Grid.FloorCells())
                {
                    string r;
                    if (GhostShelf != null) r = _sim.ShelfPlacementReason(GhostShelf, cx, cz, _ghostRot);
                    else if (GhostCheckout) r = _sim.CheckoutPlacementReason(cx, cz, _ghostRot);
                    else if (GhostGuard) r = _sim.GuardPlacementReason(cx, cz);
                    else if (GhostDecorId != null)
                    {
                        var def = _sim.DecorDefOf(GhostDecorId);
                        var probe = new PlacedDecor { DecorId = GhostDecorId, GridX = cx, GridZ = cz, Wall = def != null && def.wall };
                        r = _sim.DecorPlacementReason(probe);
                    }
                    else r = "x";
                    glow[cx, cz] = r == null;
                }
            return glow;
        }

        public void BeginPlaceShelf(Shelf s)
        {
            CancelGhost();
            GhostShelf = s;
            _ghostCx = s.GridX; _ghostCz = s.GridZ; _ghostRot = s.Rot;
            _origCx = s.GridX; _origCz = s.GridZ; _origRot = s.Rot; _hasOrig = s.Placed;
            SyncShelfView(s);
            UpdateGhostValidity();
            RefreshGridOverlay();
            LayoutVersion++;
        }

        public void BeginPlaceCheckout()
        {
            CancelGhost();
            GhostCheckout = true;
            _ghostCx = _sim.CheckoutGridX; _ghostCz = _sim.CheckoutGridZ; _ghostRot = _sim.CheckoutRot;
            _origCx = _ghostCx; _origCz = _ghostCz; _origRot = _ghostRot; _hasOrig = true;
            RefreshRegisterVisibility(); // RB-2.8.1: the group is the ghost visual, even before first placement
            UpdateGhostValidity();
            RefreshGridOverlay();
            LayoutVersion++;
        }

        /// <summary>RB-W4: pick up the guard's post (the guard figure follows the
        /// real post once placed; the ghost is a navy marker figure).</summary>
        public void BeginPlaceGuard()
        {
            CancelGhost();
            if (_sim == null || _sim.GuardCount <= 0) return;
            GhostGuard = true;
            _ghostCx = _sim.GuardGridX; _ghostCz = _sim.GuardGridZ; _ghostRot = 0;
            _origCx = _ghostCx; _origCz = _ghostCz; _origRot = 0; _hasOrig = _sim.HasGuardPost;
            _ghostGuardView = MakeGreyboxPerson(_root, new Vector3(LayoutGrid.CentreX(_ghostCx), 0, LayoutGrid.CentreZ(_ghostCz)), new Color(0.13f, 0.18f, 0.38f), "GuardGhost").root;
            UpdateGhostValidity();
            RefreshGridOverlay();
            LayoutVersion++;
        }

        public void BeginPlaceDecor(string decorId)
        {
            CancelGhost();
            GhostDecorId = decorId;
            _ghostDecor = new PlacedDecor { DecorId = decorId, GridX = LayoutGrid.CellX(-1f), GridZ = LayoutGrid.CellZ(0.5f) };
            _ghostCx = _ghostDecor.GridX; _ghostCz = _ghostDecor.GridZ; _ghostRot = 0;
            _hasOrig = false;
            _ghostDecorView = MakeDecorView(_ghostDecor);
            UpdateGhostValidity();
            RefreshGridOverlay();
            LayoutVersion++;
        }

        /// <summary>RB-2.8.2 Phase 4: pick up a lighting fixture (tray or
        /// placed) — the ghost snaps between its family's anchors, shown
        /// as glowing discs; the sim never moves the fixture until ✓.</summary>
        public void BeginPlaceLight(LightFixture f)
        {
            CancelGhost();
            if (f == null || _sim == null) return;
            GhostLight = f;
            int free = _sim.FirstFreeLightAnchor(f.Kind);
            GhostLightAnchor = f.placed ? f.anchor : (free >= 0 ? free : f.anchor);
            SnapGhostLight(GhostLightAnchor);
            RefreshGridOverlay();
            LayoutVersion++;
        }

        void SnapGhostLight(int anchor)
        {
            if (GhostLight == null || _sim == null) return;
            var anchors = _sim.LightAnchorsFor(GhostLight.Kind);
            GhostLightAnchor = Mathf.Clamp(anchor, 0, Mathf.Max(0, anchors.Count - 1));
            if (_ghostLightView != null) Destroy(_ghostLightView);
            _ghostLightView = null;
            if (anchors.Count > 0)
            {
                _ghostLightView = BuildLightFixture(GhostLight.Kind, anchors[GhostLightAnchor]);
                _ghostLightView.transform.SetParent(_root, false);
                foreach (var col in _ghostLightView.GetComponentsInChildren<Collider>()) Destroy(col);
            }
            _ghostReason = _sim.LightPlacementReason(GhostLight, GhostLightAnchor);
            RefreshAnchorDiscs(GhostLight, GhostLightAnchor);
        }

        /// <summary>Snap the light ghost to the anchor nearest a floor point.</summary>
        void SnapGhostLightToPoint(Vector3 wp)
        {
            if (GhostLight == null || _sim == null) return;
            var anchors = _sim.LightAnchorsFor(GhostLight.Kind);
            int best = GhostLightAnchor; float bestD = float.MaxValue;
            for (int i = 0; i < anchors.Count; i++)
            {
                float dx = anchors[i].x - wp.x, dz = anchors[i].z - wp.z;
                float d = dx * dx + dz * dz;
                if (d < bestD) { bestD = d; best = i; }
            }
            if (best != GhostLightAnchor) { SnapGhostLight(best); LayoutVersion++; }
        }

        public void CancelGhost()
        {
            // Cancel is safe by construction: the sim never moved the item while it was a
            // ghost, so clearing the ghost restores a picked-up item to its original
            // cell/rotation exactly (its faint outline in the highlight overlay).
            if (GhostShelf != null) { SetViewTint(GhostShelf, null); SyncShelfView(GhostShelf); }
            if (_ghostDecorView != null) Destroy(_ghostDecorView);
            if (_ghostGuardView != null) { Destroy(_ghostGuardView); _ghostGuardView = null; }
            if (_ghostLightView != null) { Destroy(_ghostLightView); _ghostLightView = null; }
            RefreshAnchorDiscs(null, -1);
            if (_ghostArrow != null) { Destroy(_ghostArrow); _ghostArrow = null; }
            GhostShelf = null; GhostDecorId = null; GhostCheckout = false; GhostGuard = false; GhostLight = null; _ghostDecor = null; _ghostDecorView = null; _ghostReason = null; _hasOrig = false;
            if (_regGroup != null) TintRoot(_regGroup, null);
            RefreshRegisterTransform();
            RefreshRegisterVisibility(); // RB-2.8.1: cancelling an unplaced register's ghost hides the model again
            RefreshGridOverlay();
            LayoutVersion++;
        }

        public void RotateGhostOrSelected()
        {
            if (GhostShelf != null || GhostCheckout)
            {
                _ghostRot = (_ghostRot + 1) % 4;
                PositionGhostView();
                UpdateGhostValidity();
                RefreshGridOverlay();
                LayoutVersion++;
            }
            else if (SelectedShelf != null)
            {
                var s = SelectedShelf;
                if (!_sim.TryPlaceShelf(s, s.GridX, s.GridZ, (s.Rot + 1) % 4, out var reason))
                    LayoutMessage?.Invoke(reason);
                LayoutVersion++;
            }
        }

        public void RemoveSelectedToTray()
        {
            if (SelectedShelf == null) return;
            _sim.UnplaceShelf(SelectedShelf);
            SelectedShelf = null;
            LayoutVersion++;
        }

        void PositionGhostView()
        {
            if (GhostShelf != null && _shelves.TryGetValue(GhostShelf, out var v) && v.root != null)
            {
                var c = LayoutGrid.FootprintCentre(_ghostCx, _ghostCz, _ghostRot);
                v.root.transform.localPosition = new Vector3(c.x, 0, c.z);
                v.root.transform.localRotation = Quaternion.Euler(0, _ghostRot * 90f, 0);
            }
            if (_ghostDecorView != null)
                _ghostDecorView.transform.localPosition = new Vector3(LayoutGrid.CentreX(_ghostCx), _ghostDecor != null && _ghostDecor.Wall ? 0.9f : 0f, LayoutGrid.CentreZ(_ghostCz));
            if (_ghostGuardView != null)
                _ghostGuardView.transform.localPosition = new Vector3(LayoutGrid.CentreX(_ghostCx), 0, LayoutGrid.CentreZ(_ghostCz));
            if (GhostCheckout && _regGroup != null)
            {
                var c = LayoutGrid.FootprintCentre(_ghostCx, _ghostCz, _ghostRot);
                _regGroup.localPosition = new Vector3(c.x, 0, c.z);
                _regGroup.localRotation = Quaternion.Euler(0, _ghostRot * 90f, 0);
            }
            UpdateGhostArrow();
        }

        /// <summary>The ghost's front indicator: a gold chevron on the floor at the footprint's
        /// facing edge, so rotation reads instantly.</summary>
        void UpdateGhostArrow()
        {
            if (!GhostActive || _root == null) { if (_ghostArrow != null) _ghostArrow.SetActive(false); return; }
            if (_ghostArrow == null)
            {
                _ghostArrow = new GameObject("GhostFront");
                _ghostArrow.transform.SetParent(_root, false);
                var shaft = Prim(PrimitiveType.Cube, _ghostArrow.transform, new Vector3(0, 0, -0.14f), new Vector3(0.16f, 0.03f, 0.34f), GoldMat, "Shaft");
                Destroy(shaft.GetComponent<Collider>());
                var head = Prim(PrimitiveType.Cube, _ghostArrow.transform, new Vector3(0, 0, 0.16f), new Vector3(0.3f, 0.03f, 0.3f), GoldMat, "Head");
                head.transform.localRotation = Quaternion.Euler(0, 45, 0);
                Destroy(head.GetComponent<Collider>());
            }
            _ghostArrow.SetActive(true);
            bool wide = GhostShelf != null || GhostCheckout;
            var c = LayoutGrid.FootprintCentre(_ghostCx, _ghostCz, _ghostRot, wide);
            var f = LayoutGrid.FrontDir(_ghostRot);
            float dist = wide ? 0.95f : 0.65f;
            _ghostArrow.transform.localPosition = new Vector3(c.x + f.x * dist, 0.06f, c.z + f.z * dist);
            _ghostArrow.transform.localRotation = Quaternion.Euler(0, _ghostRot * 90f, 0);
            var col = _ghostReason == null ? GoldMat : new Color(1f, 0.4f, 0.35f);
            foreach (var r in _ghostArrow.GetComponentsInChildren<Renderer>()) r.material.color = col;
        }

        void UpdateGhostValidity()
        {
            if (GhostShelf != null)
            {
                _ghostReason = _sim.ShelfPlacementReason(GhostShelf, _ghostCx, _ghostCz, _ghostRot);
                SetViewTint(GhostShelf, _ghostReason == null ? new Color(1f, 0.88f, 0.55f) : new Color(1f, 0.45f, 0.45f));
            }
            else if (GhostCheckout)
            {
                _ghostReason = _sim.CheckoutPlacementReason(_ghostCx, _ghostCz, _ghostRot);
                if (_regGroup != null) TintRoot(_regGroup, _ghostReason == null ? new Color(1f, 0.88f, 0.55f) : new Color(1f, 0.45f, 0.45f));
                PositionGhostView();
            }
            else if (GhostDecorId != null && _ghostDecor != null)
            {
                _ghostDecor.GridX = _ghostCx; _ghostDecor.GridZ = _ghostCz;
                var def = _sim.DecorDefOf(GhostDecorId);
                _ghostDecor.Wall = def != null && def.wall;
                _ghostReason = _sim.DecorPlacementReason(_ghostDecor);
                if (_ghostDecorView != null) TintRoot(_ghostDecorView.transform, _ghostReason == null ? new Color(1f, 0.88f, 0.55f) : new Color(1f, 0.45f, 0.45f));
            }
            else if (GhostGuard)
            {
                _ghostReason = _sim.GuardPlacementReason(_ghostCx, _ghostCz);
                if (_ghostGuardView != null) TintRoot(_ghostGuardView.transform, _ghostReason == null ? new Color(1f, 0.88f, 0.55f) : new Color(1f, 0.45f, 0.45f));
            }
            PositionGhostView();
        }

        public void ConfirmGhost()
        {
            if (GhostLight != null)
            {
                var f = GhostLight;
                if (_sim.TryPlaceLight(f, GhostLightAnchor, out var lreason))
                {
                    if (_ghostLightView != null) Destroy(_ghostLightView);
                    _ghostLightView = null;
                    GhostLight = null; _ghostReason = null; _hasOrig = false;
                    RefreshAnchorDiscs(null, -1);
                    if (_ghostArrow != null) _ghostArrow.SetActive(false);
                    var pos = _sim.LightPosition(f);
                    PlacementConfirmed?.Invoke(pos.HasValue
                        ? new Vector3(pos.Value.x, 2.1f, pos.Value.z) : Vector3.up);
                }
                else LayoutMessage?.Invoke(lreason);
                RefreshGridOverlay();
                LayoutVersion++;
                return;
            }
            if (GhostGuard)
            {
                if (_sim.TryPlaceGuardPost(_ghostCx, _ghostCz, out var greason))
                {
                    if (_ghostGuardView != null) Destroy(_ghostGuardView);
                    _ghostGuardView = null;
                    GhostGuard = false; _ghostReason = null; _hasOrig = false;
                    if (_ghostArrow != null) _ghostArrow.SetActive(false);
                    PlacementConfirmed?.Invoke(new Vector3(LayoutGrid.CentreX(_ghostCx), 0.8f, LayoutGrid.CentreZ(_ghostCz)));
                }
                else LayoutMessage?.Invoke(greason);
                RefreshGridOverlay();
                LayoutVersion++;
                return;
            }
            if (GhostCheckout)
            {
                if (_sim.TryPlaceCheckout(_ghostCx, _ghostCz, _ghostRot, out var creason))
                {
                    if (_regGroup != null) TintRoot(_regGroup, null);
                    GhostCheckout = false; _ghostReason = null; _hasOrig = false;
                    if (_ghostArrow != null) _ghostArrow.SetActive(false);
                    RefreshRegisterTransform();
                    RefreshRegisterVisibility(); // RB-2.8.1: placed now — model stays, as the real till
                    PlacementConfirmed?.Invoke(_regGroup != null ? _regGroup.position + Vector3.up : Vector3.up);
                }
                else LayoutMessage?.Invoke(creason);
                RefreshGridOverlay();
                LayoutVersion++;
                return;
            }
            if (GhostShelf != null)
            {
                var s = GhostShelf;
                if (_sim.TryPlaceShelf(s, _ghostCx, _ghostCz, _ghostRot, out var reason))
                {
                    SetViewTint(s, null);
                    GhostShelf = null; _ghostReason = null; _hasOrig = false;
                    if (_ghostArrow != null) _ghostArrow.SetActive(false);
                    RefreshGridOverlay();
                    PlacementConfirmed?.Invoke(new Vector3(s.Position.x, 1f, s.Position.z));
                }
                else LayoutMessage?.Invoke(reason);
            }
            else if (GhostDecorId != null && _ghostDecor != null)
            {
                _ghostDecor.GridX = _ghostCx; _ghostDecor.GridZ = _ghostCz;
                if (_sim.TryPlaceDecor(_ghostDecor, out var reason))
                {
                    if (_ghostDecorView != null) Destroy(_ghostDecorView);
                    _ghostDecorView = null;
                    PlacementConfirmed?.Invoke(new Vector3(LayoutGrid.CentreX(_ghostCx), 0.8f, LayoutGrid.CentreZ(_ghostCz)));
                    GhostDecorId = null; _ghostDecor = null; _ghostReason = null; _hasOrig = false;
                    if (_ghostArrow != null) _ghostArrow.SetActive(false);
                    RefreshGridOverlay();
                }
                else LayoutMessage?.Invoke(reason);
            }
            LayoutVersion++;
        }

        void SetViewTint(Shelf s, Color? tint)
        {
            if (_shelves.TryGetValue(s, out var v) && v.root != null) TintRoot(v.root.transform, tint);
        }

        static void TintRoot(Transform root, Color? tint)
        {
            var mpb = new MaterialPropertyBlock();
            foreach (var r in root.GetComponentsInChildren<Renderer>())
            {
                if (tint == null) { r.SetPropertyBlock(null); continue; }
                r.GetPropertyBlock(mpb);
                mpb.SetColor("_BaseColor", tint.Value);
                mpb.SetColor("_Color", tint.Value);
                r.SetPropertyBlock(mpb);
            }
        }

        // ---------------------------------------------------------------- pointer input
        bool _pressActive, _pressOverUi, _dragging, _pressConsumed;
        Vector2 _pressPos, _lastPos, _lastTapPos;
        float _lastTapTime = -9, _pinchDist = -1, _lastPinchTime = -9;
        Shelf _pressShelf;

        // RB-2.8 (#13): long-press on a placed fixture in Build mode opens its
        // popup (Move · Turn · Sell) — never a separate mode. Fires once per
        // press, after 0.5s held still on the same shelf; the press is then
        // consumed so the release doesn't also tap or confirm a ghost.
        public event Action<Shelf> ShelfLongPressed;
        float _pressTime;
        const float LongPressSecs = 0.5f;

        void HandleInput()
        {
            StepRig();
            // BARON HOOK (2.7 workstream 5, #10): in Baron mode the pointer belongs
            // to the Baron (drag = walk, tap = go/stock — StoreViewBaron.cs polls it
            // in BaronModeFrame). The camera rig above still steps, so the follow
            // camera glides; normal pan/tap handling resumes on exit.
            if (BaronMode) return;
            if (cam == null || _sim == null) return;
            if (!InputEnabled || CameraLocked || ExteriorView) { _pressActive = false; return; }
            var pointer = Pointer.current;
            if (pointer == null) return;
            var pos = pointer.position.ReadValue();

            // Pinch zoom (two real touches).
            var ts = Touchscreen.current;
            if (ts != null && ts.touches.Count >= 2 && ts.touches[0].isInProgress && ts.touches[1].isInProgress)
            {
                float d = Vector2.Distance(ts.touches[0].position.ReadValue(), ts.touches[1].position.ReadValue());
                if (_pinchDist > 0 && d > 0) _zoomTarget = CameraMath.ClampZoom(_zoomTarget * d / _pinchDist);
                _pinchDist = d; _lastPinchTime = Time.unscaledTime; _dragging = true;
                return;
            }
            _pinchDist = -1;

            // Mouse wheel zoom (editor/standalone).
            var mouse = Mouse.current;
            if (mouse != null)
            {
                float sc = mouse.scroll.ReadValue().y;
                if (Mathf.Abs(sc) > 0.01f) _zoomTarget = CameraMath.ClampZoom(_zoomTarget * (1f + sc * 0.0012f));
            }

            if (pointer.press.wasPressedThisFrame)
            {
                _pressActive = true; _dragging = false; _pressConsumed = false;
                _pressTime = Time.unscaledTime;
                _pressPos = _lastPos = pos;
                _pressOverUi = UiBlocks(pos) || (EventSystem.current != null && EventSystem.current.IsPointerOverGameObject());
                _pressShelf = null;
                if (!_pressOverUi)
                {
                    if (Time.unscaledTime - _lastTapTime < 0.35f && Vector2.Distance(pos, _lastTapPos) < 60f)
                    { ResetCameraView(); _pressConsumed = true; }
                    else if (LayoutMode) _pressShelf = RaycastShelf(pos);
                }
            }

            if (pointer.press.isPressed && _pressActive && !_pressOverUi && !_pressConsumed)
            {
                // RB-2.8 (#13): the long-press check runs before drag detection —
                // a still hold on a placed shelf in Build mode opens its popup.
                if (!_dragging && LayoutMode && _pressShelf != null && _pressShelf.Placed && GhostShelf == null
                    && CameraMath.IsTap(Vector2.Distance(pos, _pressPos))
                    && Time.unscaledTime - _pressTime >= LongPressSecs)
                {
                    _pressConsumed = true;
                    SelectedShelf = _pressShelf;
                    ShelfLongPressed?.Invoke(_pressShelf);
                }
                if (!_dragging && !CameraMath.IsTap(Vector2.Distance(pos, _pressPos)))
                {
                    _dragging = true;
                    if (LayoutMode && _pressShelf != null && GhostShelf == null)
                    {
                        _dragShelf = _pressShelf;
                        GhostShelf = _dragShelf;
                        _ghostCx = _dragShelf.GridX; _ghostCz = _dragShelf.GridZ; _ghostRot = _dragShelf.Rot;
                        _origCx = _ghostCx; _origCz = _ghostCz; _origRot = _ghostRot; _hasOrig = true;
                        RefreshGridOverlay();
                    }
                }
                if (_dragging)
                {
                    if (GhostActive)
                    {
                        if (FloorPoint(pos, out var wp))
                        {
                            if (GhostLight != null) SnapGhostLightToPoint(wp); // Phase 4: anchor snap
                            else
                            {
                                var (ax, az) = GhostGuard ? (LayoutGrid.CellX(wp.x), LayoutGrid.CellZ(wp.z)) : LayoutGrid.AnchorForCentre(new Vec2(wp.x, wp.z), GhostShelf != null ? _ghostRot : 0); // RB-W4: the guard post is one cell — anchor on the tapped cell itself
                                if (ax != _ghostCx || az != _ghostCz) { _ghostCx = ax; _ghostCz = az; UpdateGhostValidity(); LayoutVersion++; }
                            }
                        }
                    }
                    else
                    {
                        var delta = pos - _lastPos;
                        float dist = Vector3.Distance(cam.transform.position, _camBaseTarget);
                        float wpp = 2f * dist * Mathf.Tan(cam.fieldOfView * 0.5f * Mathf.Deg2Rad) / Mathf.Max(1, Screen.height);
                        var right = cam.transform.right; right.y = 0; right.Normalize();
                        var fwd = cam.transform.forward; fwd.y = 0; fwd.Normalize();
                        var move = (-right * delta.x - fwd * delta.y) * wpp;
                        _panTarget = new Vector2( // RB-2.8.2: rect-span pan bounds
                            CameraMath.ClampPan(_panTarget.x + move.x, _sim.Footprint.Width),
                            CameraMath.ClampPan(_panTarget.y + move.z, _sim.Footprint.Depth));
                    }
                }
                _lastPos = pos;
            }

            if (pointer.press.wasReleasedThisFrame && _pressActive)
            {
                _pressActive = false;
                bool wasDragShelf = _dragShelf != null;
                if (_pressConsumed || _pressOverUi || Time.unscaledTime - _lastPinchTime < 0.15f)
                {
                    if (wasDragShelf) { var ds = _dragShelf; _dragShelf = null; GhostShelf = null; SetViewTint(ds, null); RefreshLayoutVisuals(); LayoutVersion++; }
                    return;
                }
                if (_dragging)
                {
                    _dragging = false;
                    if (wasDragShelf) { _dragShelf = null; ConfirmGhost(); }
                    else if (GhostActive) ConfirmGhost();
                    return;
                }
                // A true tap.
                _lastTapTime = Time.unscaledTime; _lastTapPos = pos;
                if (LayoutMode) LayoutTap(pos);
                else TapAt(pos);
            }
        }

        bool FloorPoint(Vector2 screen, out Vector3 world)
        {
            world = Vector3.zero;
            var ray = cam.ScreenPointToRay(screen);
            if (Mathf.Abs(ray.direction.y) < 0.0001f) return false;
            float t = -ray.origin.y / ray.direction.y;
            if (t < 0) return false;
            world = ray.origin + ray.direction * t;
            return true;
        }

        Shelf RaycastShelf(Vector2 screen)
        {
            var ray = cam.ScreenPointToRay(screen);
            if (!Physics.Raycast(ray, out var hit, 200f)) return null;
            var tap = hit.collider.GetComponentInParent<TapTarget>();
            return tap != null && tap.kind == TapTarget.Kind.Shelf ? tap.shelf : null;
        }

        void LayoutTap(Vector2 screen)
        {
            if (GhostActive)
            {
                if (FloorPoint(screen, out var wp))
                {
                    if (GhostLight != null) SnapGhostLightToPoint(wp);
                    else
                    {
                        var (ax, az) = GhostGuard ? (LayoutGrid.CellX(wp.x), LayoutGrid.CellZ(wp.z)) : LayoutGrid.AnchorForCentre(new Vec2(wp.x, wp.z), GhostShelf != null ? _ghostRot : 0); // RB-W4: the guard post is one cell — anchor on the tapped cell itself
                        _ghostCx = ax; _ghostCz = az;
                        UpdateGhostValidity();
                    }
                    ConfirmGhost();
                }
                return;
            }
            // Phase 4: tap a placed light in Build mode → Move/Sell popup.
            {
                var ray = cam.ScreenPointToRay(screen);
                if (Physics.Raycast(ray, out var hit, 200f))
                {
                    var tap = hit.collider.GetComponentInParent<TapTarget>();
                    if (tap != null && tap.kind == TapTarget.Kind.Light && tap.light != null)
                    {
                        LightTapped?.Invoke(tap.light);
                        LayoutVersion++;
                        return;
                    }
                }
            }
            var s = RaycastShelf(screen);
            SelectedShelf = s;
            // 2.7 (#20): a tap on an assigned, placed shelf in Layout mode restocks
            // it — the same tap semantics as the open store (TapAt). Before this,
            // LayoutTap only selected, so the first restock the setup checklist
            // demands had no working control in Build mode (the dock is hidden
            // there and TapAt is unreachable). The result rides ShelfTapped, and
            // the HUD reports the units or the reason — never silent. Selection
            // still happens, so the goods picker (with its own Restock button)
            // opens for the same shelf as before.
            // POLISH #1 (D3): the tap-restock is gated to EMPTY shelves. A tap
            // on a stocked shelf is a selection/move/pick-goods tap, and the
            // ungated version silently spent cash on every one of them. The
            // #20 FTUE fix is preserved — the first stocking is always from
            // empty — and topping up a part-full shelf stays on the explicit
            // controls (picker header Restock, tray Restock, picker card,
            // STOCK sheet), which all report their spend.
            if (s != null && s.Placed && s.Product != null && s.Stock == 0)
                ShelfTapped?.Invoke(s, _sim.RestockShelf(s));
            LayoutVersion++;
        }
    }
}
