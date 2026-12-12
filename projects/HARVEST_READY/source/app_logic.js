
      (function () {
        "use strict";
        var $ = function (id) { return document.getElementById(id); };
        function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

        var TRICH = { clear: 15, cloudy: 55, mix: 85, amber: 100 };
        var LOUPE_LABEL = { unknown: "not checked", clear: "mostly clear", cloudy: "mostly cloudy", mix: "cloudy + some amber", amber: "mostly amber" };

        var PHOTO_STEPS = [
          {
            key: "trich", title: "Trichomes (close-up)",
            instruction: "Get as close as you can to the frost. Fill the frame with the white/cloudy heads. Side light helps.",
            previewAlt: "Your trichome close-up photo",
            samples: [
              { label: "cloudy + amber", path: "samples/sample_2.webp" },
              { label: "clear", path: "samples/sample_1.webp" }
            ]
          },
          {
            key: "plant", title: "Whole plant",
            instruction: "Step back and show the whole plant or the main cola. We use this to see overall fade and finish.",
            previewAlt: "Your whole plant photo",
            samples: []
          },
          {
            key: "calyx", title: "Bud close-up",
            instruction: "Get close to a few calyxes so we can see the pistils (the little hairs).",
            previewAlt: "Your bud close-up photo",
            samples: [
              { label: "ripe bud", path: "samples/sample_4.jpg" },
              { label: "young bud", path: "samples/sample_3.jpg" }
            ]
          }
        ];

        var state = null;
        function freshState() {
          return {
            photos: { trich: null, plant: null, calyx: null },
            skipped: { trich: false, plant: false, calyx: false },
            photoIndex: 0,
            week: 7,
            pistilVal: null, pistilLabel: null,
            loupe: null,
            lastResult: null,
            saved: false
          };
        }
        state = freshState();
        var journal = [];
        var JOURNAL_KEY = "hr_journal_v1";
        function loadJournal() {
          try {
            var raw = localStorage.getItem(JOURNAL_KEY);
            if (!raw) return;
            var arr = JSON.parse(raw);
            if (!Array.isArray(arr)) return;
            journal = arr.map(function (e) { e.when = new Date(e.when); return e; });
          } catch (err) { journal = []; }
        }
        function thumbToDataUrl(url, cb) {
          var img = new Image();
          img.onload = function () {
            try {
              var s = Math.min(1, 160 / Math.max(img.width, img.height));
              var w = Math.max(1, Math.round(img.width * s));
              var h = Math.max(1, Math.round(img.height * s));
              var c = document.createElement("canvas");
              c.width = w; c.height = h;
              c.getContext("2d").drawImage(img, 0, 0, w, h);
              cb(c.toDataURL("image/jpeg", 0.65));
            } catch (e) { cb(null); }
          };
          img.onerror = function () { cb(null); };
          img.src = url;
        }
        function saveJournal() {
          var entries = journal.slice(0, 20).map(function (e) {
            return {
              verdict: e.verdict, score: e.score, week: e.week, pistil: e.pistil,
              pistilLabel: e.pistilLabel, loupe: e.loupe, photoCount: e.photoCount,
              skippedCount: e.skippedCount, thumbs: (e.thumbs || []).slice(), when: e.when
            };
          });
          var pending = 0;
          function finish() {
            try {
              localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries));
            } catch (e) {
              try {
                entries.forEach(function (en) { en.thumbs = []; });
                localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries));
              } catch (e2) { /* storage unavailable */ }
            }
          }
          entries.forEach(function (en) {
            (en.thumbs || []).forEach(function (t, i) {
              if (t && t.indexOf("blob:") === 0) {
                pending++;
                thumbToDataUrl(t, function (d) {
                  if (d) en.thumbs[i] = d;
                  if (--pending === 0) finish();
                });
              }
            });
          });
          if (pending === 0) finish();
        }
        loadJournal();
        var journalReturn = "screen-start";

        /* ---------- screen navigation ---------- */
        var SCREENS = ["screen-age", "screen-exit", "screen-start", "screen-photo", "screen-questions", "screen-results", "screen-journal", "screen-ref"];
        function show(id) {
          SCREENS.forEach(function (s) { $(s).classList.toggle("active", s === id); });
          window.scrollTo(0, 0);
        }

        /* ---------- age gate ---------- */
        var AGE_KEY = "hr_age_confirmed_v1";
        function hasAgeConfirmation() {
          try { return localStorage.getItem(AGE_KEY) === "yes"; } catch (e) { return false; }
        }
        $("btnAgeYes").addEventListener("click", function () {
          try { localStorage.setItem(AGE_KEY, "yes"); } catch (e) {
            /* If storage is unavailable, continue only for this session. */
          }
          show("screen-start");
        });
        /* The age gate is shown on first launch; acceptance persists locally. */
        if (hasAgeConfirmation()) show("screen-start");
        $("btnAgeNo").addEventListener("click", function () { show("screen-exit"); });

        /* ---------- disclaimer modal ---------- */
        $("modalDisclaimer").textContent = $("ageDisclaimer").textContent;
        function openDisclaimer() { $("disclaimerModal").classList.add("show"); }
        function closeDisclaimer() { $("disclaimerModal").classList.remove("show"); }
        $("btnDisclaimerStart").addEventListener("click", openDisclaimer);
        $("btnDisclaimerResults").addEventListener("click", openDisclaimer);
        $("btnDisclaimerClose").addEventListener("click", closeDisclaimer);
        $("disclaimerModal").addEventListener("click", function (e) { if (e.target === this) closeDisclaimer(); });

        /* ---------- start ---------- */
        $("btnStart").addEventListener("click", function () {
          state = freshState();
          resetSeg("pistilSeg"); resetSeg("loupeSeg");
          renderWeek(); updateResultsBtn();
          showPhotoStep(0);
        });
        $("btnMyChecks").addEventListener("click", function () { journalReturn = "screen-start"; renderJournal(); show("screen-journal"); });
        $("btnMyChecks2").addEventListener("click", function () { journalReturn = "screen-results"; renderJournal(); show("screen-journal"); });
        $("btnJournalBack").addEventListener("click", function () { show(journalReturn); });
        $("btnRefOpen").addEventListener("click", function () { show("screen-ref"); });
        $("btnRefBack").addEventListener("click", function () { show("screen-start"); });

        /* ---------- photo steps ---------- */
        function currentStep() { return PHOTO_STEPS[state.photoIndex]; }
        function photoCount() { return ["trich", "plant", "calyx"].filter(function (k) { return !!state.photos[k]; }).length; }
        function skippedCount() { return ["trich", "plant", "calyx"].filter(function (k) { return state.skipped[k]; }).length; }

        function showPhotoStep(i) {
          state.photoIndex = i;
          var step = currentStep();
          $("photoProgress").textContent = (i + 1) + " of 3";
          for (var s = 1; s <= 3; s++) { $("pseg" + s).className = s <= i ? "on" : ""; }
          $("photoTitle").textContent = step.title;
          $("photoInstruction").textContent = step.instruction;
          $("photoPreview").alt = step.previewAlt;
          var rec = state.photos[step.key];
          if (rec) {
            $("photoPreview").src = rec.dataUrl;
            $("photoPreviewWrap").classList.add("show");
            $("photoRead").innerHTML = "<strong>Read:</strong> " + rec.identified + (rec.quality === "poor" ? " This shot was dark or mostly background, so it counts for less — a closer retake in white light would read better." : rec.quality === "fair" ? " Quality is fair — a closer, brighter shot would read better." : "");
            $("photoRead").classList.add("show");
            $("photoActions").hidden = true;
            $("photoNext").hidden = false;
          } else {
            $("photoPreviewWrap").classList.remove("show");
            $("photoPreview").removeAttribute("src");
            $("photoRead").classList.remove("show");
            $("photoRead").textContent = "";
            $("photoActions").hidden = false;
            $("photoNext").hidden = true;
            renderSamples(step);
          }
          show("screen-photo");
        }
        function renderSamples(step) {
          var row = $("sampleRow");
          row.innerHTML = "";
          if (!step.samples.length) return;
          row.appendChild(document.createTextNode("No plant handy? Try a sample: "));
          step.samples.forEach(function (sm, idx) {
            if (idx) row.appendChild(document.createTextNode(" · "));
            var b = document.createElement("button");
            b.type = "button";
            b.textContent = sm.label;
            b.addEventListener("click", function () { loadSample(sm.path); });
            row.appendChild(b);
          });
        }
        function advancePhoto() {
          if (state.photoIndex < 2) showPhotoStep(state.photoIndex + 1);
          else show("screen-questions");
        }
        $("btnPhotoNext").addEventListener("click", advancePhoto);
        $("btnSkipPhoto").addEventListener("click", function () {
          var key = currentStep().key;
          state.photos[key] = null;
          state.skipped[key] = true;
          advancePhoto();
        });
        $("btnRetake").addEventListener("click", function () {
          var key = currentStep().key;
          state.photos[key] = null;
          state.skipped[key] = false;
          showPhotoStep(state.photoIndex);
        });
        $("btnPhotoBack").addEventListener("click", function () {
          if (state.photoIndex > 0) showPhotoStep(state.photoIndex - 1);
          else show("screen-start");
        });
        $("btnTakePhoto").addEventListener("click", function () { $("fileCamera").click(); });
        $("btnGallery").addEventListener("click", function () { $("fileGallery").click(); });
        $("fileCamera").addEventListener("change", function () { if (this.files[0]) loadPhoto(this.files[0]); this.value = ""; });
        $("fileGallery").addEventListener("change", function () { if (this.files[0]) loadPhoto(this.files[0]); this.value = ""; });

        function loadSample(path) {
          fetch(path).then(function (r) { return r.blob(); }).then(function (b) {
            loadPhoto(new File([b], "sample.jpg", { type: b.type || "image/jpeg" }));
          }).catch(function () {});
        }
        function loadPhoto(file) {
          if (!file.type || file.type.indexOf("image/") !== 0) return;
          var type = currentStep().key;
          var url = URL.createObjectURL(file);
          var img = new Image();
          img.onload = function () { analyse(img, url, type); };
          img.src = url;
        }

        function rgbToHsv(r, g, b) {
          r /= 255; g /= 255; b /= 255;
          var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
          var h = 0;
          if (d) {
            if (mx === r) h = ((g - b) / d) % 6;
            else if (mx === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h *= 60; if (h < 0) h += 360;
          }
          return { h: h, s: mx ? d / mx : 0, v: mx };
        }

        function analyse(img, url, type) {
          var c = $("sampleCanvas"), ctx = c.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, 160, 160);
          var data;
          try { data = ctx.getImageData(0, 0, 160, 160).data; }
          catch (e) { return; }
          var n = 0, orange = 0, green = 0, fade = 0, white = 0, dark = 0, brightSum = 0;
          for (var i = 0; i < data.length; i += 16) {
            var p = rgbToHsv(data[i], data[i + 1], data[i + 2]);
            n++; brightSum += p.v;
            if (p.v < 0.10 && p.s < 0.5) { dark++; continue; }
            if (p.h >= 10 && p.h <= 44 && p.s > 0.26 && p.v > 0.13) orange++;
            else if (p.h > 44 && p.h <= 62 && p.s > 0.28) fade++;
            else if (p.h > 62 && p.h <= 168 && p.s > 0.16) green++;
            else if (p.s < 0.24 && p.v > 0.58) white++;
          }
          var counted = orange + green + fade + white;
          var share = function (x) { return counted ? Math.round((x / counted) * 100) : 0; };
          var coverage = n ? 1 - dark / n : 0;
          var meanBright = n ? brightSum / n : 0;
          var quality = "good";
          if (coverage < 0.45 || meanBright < 0.16) quality = "poor";
          else if (coverage < 0.68 || meanBright < 0.24 || meanBright > 0.9) quality = "fair";

          var rec = { orange: share(orange), green: share(green), fade: share(fade), white: share(white), quality: quality, dataUrl: url, pistilEst: null, fadeEst: null, trichScore: null, identified: "" };
          if (type === "calyx") {
            var pd = orange + white;
            rec.pistilEst = pd >= n * 0.02 ? Math.round((orange / pd) * 100) : null;
            rec.identified = rec.pistilEst === null ? "couldn't read the pistils — too much leaf or background in frame" : rec.pistilEst >= 70 ? "ripe — pistils mostly browned and curled in" : rec.pistilEst >= 40 ? "ripening — pistils about half turned" : "young — pistils mostly white and standing up";
          } else if (type === "plant") {
            var fd = fade + green + orange;
            rec.fadeEst = fd >= n * 0.02 ? Math.round(((fade + orange * 0.5) / fd) * 100) : null;
            rec.identified = rec.fadeEst === null ? "couldn't read the plant's fade from this shot" : rec.fadeEst >= 55 ? "finishing — strong fade across the canopy" : rec.fadeEst >= 28 ? "late flower — some yellowing and fade showing" : "still green — still feeding and building";
          } else if (type === "trich") {
            var td = orange + white;
            if (td >= n * 0.02) {
              var amberRatio = orange / td;
              rec.trichScore = Math.round(clamp(55 + amberRatio * 60, 15, 100));
              rec.identified = amberRatio >= 0.55 ? "photo estimate: mostly amber-leaning — past the classic peak" : amberRatio >= 0.18 ? "photo estimate: cloudy with some amber — the harvest-window picture" : "photo estimate: mostly milky or clear-leaning — not amber yet";
            } else {
              rec.identified = "couldn't read the trichomes — get closer, add magnification if you have it, and fill the frame with frost";
            }
          }
          state.photos[type] = rec;
          state.skipped[type] = false;
          if (currentStep().key === type) showPhotoStep(state.photoIndex);
        }

        /* ---------- questions ---------- */
        function renderWeek() { $("weekVal").textContent = state.week >= 16 ? "16+" : String(state.week); }
        $("weekMinus").addEventListener("click", function () { state.week = clamp(state.week - 1, 1, 16); renderWeek(); });
        $("weekPlus").addEventListener("click", function () { state.week = clamp(state.week + 1, 1, 16); renderWeek(); });
        renderWeek();

        function wireSeg(id, onPick) {
          var seg = $(id);
          seg.addEventListener("click", function (e) {
            var btn = e.target.closest("button");
            if (!btn) return;
            seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
            btn.setAttribute("aria-pressed", "true");
            onPick(btn);
            updateResultsBtn();
          });
        }
        function resetSeg(id) { $(id).querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); }); }
        wireSeg("pistilSeg", function (btn) {
          state.pistilVal = parseInt(btn.getAttribute("data-val"), 10);
          state.pistilLabel = btn.getAttribute("data-label");
        });
        wireSeg("loupeSeg", function (btn) { state.loupe = btn.getAttribute("data-val"); });
        function updateResultsBtn() { $("btnResults").disabled = !(state.pistilVal !== null && state.loupe !== null); }
        $("btnQuestionsBack").addEventListener("click", function () { showPhotoStep(2); });

        /* ---------- scoring & verdict messages ---------- */
        function compute() {
          var week = state.week;
          var trichPhoto = state.photos.trich, plantPhoto = state.photos.plant, calyxPhoto = state.photos.calyx;

          // Pistils: your answer blended with the bud close-up (photo 3)
          var pistil = state.pistilVal, pistilFromPhoto = false;
          if (calyxPhoto && calyxPhoto.pistilEst !== null) {
            var wPhoto = calyxPhoto.quality === "good" ? 0.5 : calyxPhoto.quality === "fair" ? 0.35 : 0.15;
            pistil = Math.round(state.pistilVal * (1 - wPhoto) + calyxPhoto.pistilEst * wPhoto);
            pistilFromPhoto = true;
          }
          // Week against a typical 8–10 week flower (mid 9)
          var weekScore = clamp(((week - 6) / 6) * 100, 0, 100);
          // Trichomes: loupe outranks the close-up photo estimate
          var trichKnown = state.loupe !== null && state.loupe !== "unknown";
          var trichFromPhoto = !trichKnown && trichPhoto && trichPhoto.trichScore !== null;
          var trichScore = trichKnown ? TRICH[state.loupe] : trichFromPhoto ? trichPhoto.trichScore : null;
          var hasTrichSignal = trichScore !== null;
          // Fade from the whole-plant photo only
          var fadeScore = null;
          if (plantPhoto && plantPhoto.fadeEst !== null) fadeScore = clamp(Math.round(plantPhoto.fadeEst * 1.4), 5, 95);

          var parts = [];
          if (hasTrichSignal) parts.push({ score: trichScore, weight: trichKnown ? 0.35 : 0.28 });
          parts.push({ score: pistil, weight: hasTrichSignal ? 0.30 : 0.40 });
          parts.push({ score: Math.round(weekScore), weight: hasTrichSignal ? 0.20 : 0.30 });
          if (fadeScore !== null) parts.push({ score: fadeScore, weight: 0.15 });
          var totalW = 0, sum = 0;
          parts.forEach(function (p) { totalW += p.weight; sum += p.score * p.weight; });
          var score = Math.round(sum / totalW);

          var days = score < 50 ? Math.max(2, Math.round((55 - score) * 0.35)) : 0;
          var verdict, vClass, text, advice;

          if (trichKnown && state.loupe === "clear" && score < 72) {
            verdict = "Not yet"; vClass = "v1";
            text = "Your loupe settles it: mostly clear trichomes mean the plant is still building, whatever the pistils and the calendar say. Clear heads mean the chemistry isn't finished yet.";
            advice = "Wait a few more days and check the trichomes again with a loupe.";
          } else if (score < 30) {
            verdict = "Not yet"; vClass = "v1";
            text = "This plant is still in the building phase — pistils are mostly fresh, the buds are still swelling, and there's time on the clock. Roughly " + days + " more days before the window typically opens.";
            advice = "Wait at least a few more days, keep feeding as normal, then run this check again.";
          } else if (score < 50) {
            verdict = "Getting close"; vClass = "v2";
            text = "The finish line is in sight: pistils are turning and the plant is finishing its swell, but the ripest signs aren't there yet. Roughly " + days + " days out from the window on these signals.";
            advice = "Check again in 2–3 days, and start checking trichomes daily with a loupe.";
          } else if (score < 70) {
            verdict = "Check trichomes now"; vClass = "v3";
            text = "Everything a phone can see says the window is opening — pistils well turned and the week count in range. The deciding evidence is now under magnification.";
            advice = "Check the trichomes with a loupe today: mostly cloudy with some amber means you're ready to harvest.";
          } else if (score <= 88) {
            verdict = "In the harvest window"; vClass = "v4";
            text = trichKnown
              ? "Your answers, including the loupe check, suggest the harvest window. Plant response and cultivar vary; use this as decision support, not a guarantee."
              : trichFromPhoto
              ? "The photos and your answers suggest ripeness. Phone photos cannot reliably establish trichome maturity; confirm with a loupe before making a decision."
              : "The visible signals suggest ripeness, but they cannot establish trichome maturity. Treat this as a provisional estimate until checked with magnification.";
            advice = "You're in the window — harvest when you're ready.";
          } else {
            if ((trichKnown && state.loupe === "amber") || weekScore >= 95 || pistil >= 92) {
              verdict = "Likely past peak"; vClass = "v5";
              text = "The signs have run past ripe: heavy amber, pistils fully spent, or a week count well beyond the usual range. Further delay may increase the chance of moving beyond your preferred harvest window.";
              advice = "Recheck with magnification soon and use your own harvest goals; timing varies by cultivar and conditions.";
            } else {
              verdict = "In the harvest window"; vClass = "v4";
              text = "Deep in the window — the ripe end of it. Most growers would take this plant now; a few more days of amber is a choice for a heavier effect, not a mistake. Just don't let it drift.";
              advice = "You're in the window — harvest when you're ready.";
            }
          }
          if (!hasTrichSignal && verdict === "In the harvest window" && score < 80) {
            verdict = "Check trichomes now"; vClass = "v3";
            text = "Strong ripe signals — but with no trichome close-up and no loupe check, Harvest Ready keeps the result provisional. The trichomes are the deciding vote.";
            advice = "Check the trichomes with a loupe today: mostly cloudy with some amber means you're ready to harvest.";
          }

          // Confidence — skipped photos and no trichome signal lower it
          var confPts = photoCount() + (trichKnown ? 2 : trichFromPhoto ? 1 : 0);
          var conf = confPts >= 5 ? "Medium-high" : confPts >= 3 ? "Medium" : "Low";
          var confWhy = "Based on " + photoCount() + " of 3 photos" + (trichKnown ? ", including your loupe check." : trichFromPhoto ? ", including the trichome close-up — a loupe would still outrank it." : " and no trichome signal, so confidence is capped.");
          if (skippedCount() > 0) confWhy += " Lower confidence because " + skippedCount() + (skippedCount() === 1 ? " photo was" : " photos were") + " skipped.";

          // Reasons — one per photo, one for the answers (4 bullets)
          var reasons = [];
          reasons.push(trichPhoto
            ? { t: "<strong>Photo 1 · Trichomes:</strong> " + trichPhoto.identified + "." }
            : { t: "<strong>Photo 1 · Trichomes:</strong> skipped — no close-up, so the deciding read is missing.", warn: true });
          reasons.push(plantPhoto
            ? { t: "<strong>Photo 2 · Whole plant:</strong> " + plantPhoto.identified + "." }
            : { t: "<strong>Photo 2 · Whole plant:</strong> skipped — overall fade couldn't be read.", warn: true });
          reasons.push(calyxPhoto
            ? { t: "<strong>Photo 3 · Bud:</strong> " + calyxPhoto.identified + "." }
            : { t: "<strong>Photo 3 · Bud:</strong> skipped — pistils were judged from your answer only.", warn: true });
          reasons.push({
            t: "<strong>Your answers:</strong> week " + week + " of flower, pistils " + state.pistilLabel.toLowerCase() +
               (pistilFromPhoto ? " (blended with the bud photo: ~" + pistil + "% browned)" : "") +
               ", trichomes by loupe: " + LOUPE_LABEL[state.loupe] + ". " +
               (week >= 11 ? "That week count is past the typical 8–10 week range — a push toward harvesting." : week >= 8 ? "That week count is right inside the typical range." : "Most plants need longer than that — a pull toward waiting."),
            warn: week >= 12
          });

          var thumbs = ["trich", "plant", "calyx"].map(function (k) { return state.photos[k] ? state.photos[k].dataUrl : null; }).filter(Boolean);
          return {
            verdict: verdict, vClass: vClass, text: text, advice: advice, score: score,
            conf: conf, confWhy: confWhy, reasons: reasons,
            week: week, pistil: pistil, pistilLabel: state.pistilLabel, loupe: state.loupe,
            photoCount: photoCount(), skippedCount: skippedCount(), thumbs: thumbs
          };
        }

        /* ---------- results ---------- */
        $("btnResults").addEventListener("click", function () {
          var r = compute();
          state.lastResult = r;
          state.saved = false;
          var badge = $("verdictBadge");
          badge.textContent = r.verdict;
          badge.className = "verdict-badge " + r.vClass;
          $("verdictText").textContent = r.text;
          $("adviceText").textContent = r.advice;
          $("confText").textContent = "Readiness score " + r.score + " / 100 · Confidence: " + r.conf + ". " + r.confWhy;
          $("meterFill").style.width = r.score + "%";
          $("reasons").innerHTML = r.reasons.map(function (x) {
            return "<li" + (x.warn ? " class=\"warn\"" : "") + ">" + x.t + "</li>";
          }).join("");
          $("btnSave").disabled = false;
          $("btnSave").textContent = "Save this check";
          $("savedNote").classList.remove("show");
          $("btnMyChecks2").hidden = true;
          show("screen-results");
        });
        $("btnSave").addEventListener("click", function () {
          if (!state.lastResult || state.saved) return;
          var r = state.lastResult;
          journal.unshift({
            verdict: r.verdict, score: r.score, week: r.week, pistil: r.pistil, pistilLabel: r.pistilLabel,
            loupe: r.loupe, photoCount: r.photoCount, skippedCount: r.skippedCount, thumbs: r.thumbs, when: new Date()
          });
          state.saved = true;
          saveJournal();
          $("btnSave").disabled = true;
          $("btnSave").textContent = "Saved";
          $("savedNote").classList.add("show");
          $("btnMyChecks2").hidden = false;
        });
        $("btnAnother").addEventListener("click", function () {
          state = freshState();
          resetSeg("pistilSeg"); resetSeg("loupeSeg");
          renderWeek(); updateResultsBtn();
          show("screen-start");
        });

        /* ---------- journal ---------- */
        function fmtDate(d) {
          return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " · " +
                 d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
        }
        function renderJournal() {
          var list = $("journalList");
          $("journalEmpty").style.display = journal.length ? "none" : "block";
          $("btnCopy").disabled = !journal.length;
          $("btnClearJournal").disabled = !journal.length;
          list.innerHTML = journal.map(function (e) {
            var img = e.thumbs && e.thumbs.length
              ? "<div class=\"thumbs-row\">" + e.thumbs.map(function (t) { return "<img src=\"" + t + "\" alt=\"Photo from this check\" />"; }).join("") + "</div>"
              : "<div class=\"j-noimg\">NO PHOTO</div>";
            return "<div class=\"j-entry\">" + img +
              "<div><div class=\"j-verdict\">" + e.verdict + "</div>" +
              "<h3>Week " + e.week + " of flower · score " + e.score + "/100</h3>" +
              "<p>" + e.photoCount + "/3 photos" + (e.skippedCount ? " (" + e.skippedCount + " skipped)" : "") + " · Pistils: " + e.pistilLabel.toLowerCase() + " · Loupe: " + LOUPE_LABEL[e.loupe] + "</p>" +
              "<p class=\"j-date\">" + fmtDate(e.when) + "</p></div></div>";
          }).join("");
        }
        $("btnCopy").addEventListener("click", function () {
          var lines = journal.map(function (e) {
            return fmtDate(e.when) + " — week " + e.week + ": " + e.verdict +
              " (score " + e.score + "/100, " + e.photoCount + "/3 photos, pistils " + e.pistilLabel.toLowerCase() +
              ", trichomes by loupe " + LOUPE_LABEL[e.loupe] + ")";
          });
          var text = "Harvest Ready — my checks\n" + lines.join("\n");
          function done() {
            $("copiedMsg").classList.add("show");
            setTimeout(function () { $("copiedMsg").classList.remove("show"); }, 3200);
          }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
          } else { fallbackCopy(text); done(); }
        });
        $("btnClearJournal").addEventListener("click", function () {
          journal = [];
          saveJournal();
          renderJournal();
        });
        function fallbackCopy(text) {
          var ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); } catch (e) { /* clipboard unavailable */ }
          document.body.removeChild(ta);
        }
      })();
    