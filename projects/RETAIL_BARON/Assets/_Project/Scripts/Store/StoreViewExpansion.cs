using System.Collections.Generic;
using System.Linq;
using RetailBaron.Data;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    public partial class StoreView
    {
        readonly List<GameObject> _extraTillViews = new List<GameObject>();
        readonly Dictionary<SliceStack, (Sprite front, Sprite side, Sprite back)> _outfitOriginals = new Dictionary<SliceStack, (Sprite, Sprite, Sprite)>();
        string _outfitApplied;
        GameObject _outfitFigure;

        void ExpansionFrame()
        {
            if (_sim == null || _root == null) return;
            // Dismissal and rest affect the actual cast, not only staff-sheet text.
            foreach (var pair in _stockers.ToArray())
                if (!_sim.Stockers.Contains(pair.Key)) { Destroy(pair.Value.root); _stockers.Remove(pair.Key); }
                else pair.Value.root.SetActive(_sim.IsOnDuty(StaffRole.Stocker, pair.Key.Index));
            for (int i = 0; i < _cashierFigures.Count; i++)
            {
                var figure = _cashierFigures[i];
                // RB-2.8.1: matches StoreView.Update — cashiers stand at a till only while one is placed.
                figure.SetActive(_sim.RegisterPlaced && i < _sim.Upg[UpgradeId.Cashier] && _sim.IsOnDuty(StaffRole.Cashier, i));
                if (i > 0 && i < _sim.TillCount)
                {
                    var pos = _sim.TillPosition(i);
                    var front = LayoutGrid.FrontDir(_sim.TillRotation(i));
                    figure.transform.position = _root.TransformPoint(new Vector3(pos.x - front.x * .8f, 0, pos.z - front.z * .8f));
                    figure.transform.rotation = _root.rotation * Quaternion.Euler(0, _sim.TillRotation(i) * 90, 0);
                }
                UpdateMemberLabel(figure, StaffRole.Cashier, i);
            }
            foreach (var pair in _stockers) UpdateMemberLabel(pair.Value.root, StaffRole.Stocker, pair.Key.Index);
            for (int i = 0; i < _guards.Count; i++)
            { _guards[i].root.SetActive(_sim.IsOnDuty(StaffRole.Guard, i)); DressFigure(_guards[i].root, "GUARD", MaroonMat, 2f); UpdateMemberLabel(_guards[i].root, StaffRole.Guard, i); }
            while (_extraTillViews.Count > _sim.ExtraTills.Count || (_extraTillViews.Count > 0 && _extraTillViews[0] == null))
            { int last = _extraTillViews.Count - 1; if (_extraTillViews[last] != null) Destroy(_extraTillViews[last]); _extraTillViews.RemoveAt(last); }
            while (_extraTillViews.Count < _sim.ExtraTills.Count)
            {
                var view = art != null && art.register != null ? Spawn(art.register, _root, Vector3.zero, "ExtraTill")
                    : Prim(PrimitiveType.Cube, _root, Vector3.zero, new Vector3(1.6f, .9f, .7f), MaroonMat, "ExtraTill");
                EnsureCollider(view);
                view.AddComponent<TapTarget>().kind = TapTarget.Kind.Register;
                _extraTillViews.Add(view);
            }
            for (int i = 0; i < _extraTillViews.Count; i++)
            {
                var pos = _sim.TillPosition(i + 1);
                _extraTillViews[i].transform.localPosition = new Vector3(pos.x, 0, pos.z);
                _extraTillViews[i].transform.localRotation = Quaternion.Euler(0, _sim.TillRotation(i + 1) * 90, 0);
            }
            ApplyExpandedOutfit();
        }

        void UpdateMemberLabel(GameObject figure, StaffRole role, int index)
        {
            var member = _sim.MemberOf(role, index);
            if (member == null) return;
            foreach (var entry in _roleLabels)
                if (entry.target == figure.transform && entry.label != null)
                {
                    var text = entry.label.GetComponent<TextMesh>();
                    if (text != null)
                    {
                        text.text = role.ToString().ToUpperInvariant();
                        float w = Mathf.Max(0.76f, text.text.Length * 0.095f + 0.18f);
                        var plate = entry.label.Find("LabelBack");
                        if (plate != null) plate.localScale = new Vector3(w, 0.22f, 1f);
                        var trim = entry.label.Find("LabelGoldTrim");
                        if (trim != null) trim.localScale = new Vector3(w + 0.03f, 0.026f, 1f);
                    }
                }
        }

        void ApplyExpandedOutfit()
        {
            if (_baronAnim == null) return;
            var figure = _baronAnim.gameObject;
            if (_outfitFigure == figure && _outfitApplied == _sim.BaronOutfit) return;
            if (_outfitFigure != figure) _outfitOriginals.Clear();
            _outfitFigure = figure; _outfitApplied = _sim.BaronOutfit;
            var rig = figure.GetComponentInChildren<PuppetRig>();
            if (rig == null || rig.torso == null) return;
            int row = _sim.BaronOutfit == "Ceremonial" ? 0 : _sim.BaronOutfit == "Winter" ? 1 : -1;
            foreach (var stack in rig.torso.GetComponentsInChildren<SliceStack>(true))
            {
                if (!_outfitOriginals.TryGetValue(stack, out var originals))
                { originals = (stack.sprFront, stack.sprSide, stack.sprBack); _outfitOriginals[stack] = originals; }
                stack.sprFront = row >= 0 ? ExpansionArt.Cell(0, row, originals.front) : originals.front;
                stack.sprSide = row >= 0 ? ExpansionArt.Cell(1, row, originals.side ?? originals.front) : originals.side;
                stack.sprBack = row >= 0 ? ExpansionArt.Cell(2, row, originals.back ?? originals.front) : originals.back;
                stack.RefreshView();
            }
            // Whole-pose art depicts the classic suit; articulated hat tips/waves remain.
            rig.allowWholePose = row < 0;
        }

        GameObject ExpandedProduct(Sprite sprite, Transform parent, Vector3 position)
        {
            var unit = new GameObject("Unit");
            unit.transform.SetParent(parent, false);
            unit.transform.localPosition = position;
            var renderer = unit.AddComponent<SpriteRenderer>(); renderer.sprite = sprite;
            unit.transform.localScale = Vector3.one * .10f;
            return unit;
        }
    }
}
