using UnityEngine;

namespace RetailBaron.Feel
{
    /// <summary>
    /// Sound slots named after the SFX column of RB_Juice_Haptics_Spec.csv. Drop the audio team's clips in;
    /// any empty slot plays a small synthesized placeholder so the game is never silent.
    ///
    /// RB-2.8.1 OUTSOURCING DROP-IN CONTRACT: every slot below is wired in
    /// Assets/_Project/Data/SoundBank.asset to a file under
    /// Assets/_Project/Art/Drive/WO-10_Audio_Music/ogg/. To replace a sound,
    /// overwrite that exact file (same name, keep its .meta so the GUID the
    /// bank references survives) -- no code or asset changes needed.
    ///   music         RB_MUS_StoreTheme281_Loop.ogg     (interim synth loop)
    ///   musicAlt      RB_MUS_StoreTheme281Alt_Loop.ogg  (interim, "Classical")
    ///   townMusic     RB_MUS_TitleTheme281_Loop.ogg     (interim, title/Quiet/Town)
    ///   rushHourLoop  RB_MUS_RushHour281_Loop.ogg       (interim)
    ///   stingGoal/TierUp/Buyout/Franchise  RB_MUS_Sting_*.ogg
    ///   all SFX + ambience slots           RB_SFX_*.ogg (WO-10 names)
    /// Music loops: seamless OGG Vorbis, stereo 44.1/48 kHz, ~-16 LUFS
    /// integrated, peaks &lt;= -1 dBFS (AudioDirector trims music ~13 dB under
    /// full-scale SFX, so do not master hot). The pre-2.8.1 mono 22.05 kHz
    /// RB_MUS_*27_Loop.wav files and the WO-10 RB_MUS_*_Loop.ogg originals are
    /// left in the tree unwired for reference; do not rewire them.
    /// </summary>
    [CreateAssetMenu(menuName = "Retail Baron/Sound Bank")]
    public class SoundBank : ScriptableObject
    {
        public AudioClip[] coinDrop = new AudioClip[0];   // CoinDrop A/B/C, picked at random
        public AudioClip registerDrawer;
        public AudioClip[] scanBeep = new AudioClip[0];   // ScanBeep Step1-6, one per combo step
        public AudioClip restockThud;
        public AudioClip uiError;
        public AudioClip walkoutGrumble;
        public AudioClip stingGoal;
        public AudioClip stingTierUp;
        public AudioClip stingBuyout;
        public AudioClip stingFranchise;
        public AudioClip doorChime;
        public AudioClip uiPurchase;
        public AudioClip uiTap;
        public AudioClip music;
        public AudioClip rushHourLoop;
        // Revamp 2.7 (music replacement, issue #1): second arrangement of the
        // store theme. AudioDirector alternates music <-> musicAlt at each
        // natural loop boundary while in the store, so long sessions rotate
        // between the two arrangements. Empty = always play `music`.
        public AudioClip musicAlt;

        // RB-U07 (deep-scan B5): the WO-10 clips that shipped with no slots and were
        // never played. All wired in AudioDirector/JuiceDirector/PuppetRig/TownView.
        public AudioClip storeAmbience;          // RB_SFX_AmbStore_Loop — the room tone under everything
        public AudioClip[] footsteps = new AudioClip[0];   // Footstep A/B/C, picked at random per gait beat
        public AudioClip baronChuckle;           // the Baron's laugh on goal / rank-up celebrations
        public AudioClip basketRattle;           // a shopper drops an item into the basket
        public AudioClip shopperHappy;           // a satisfied "mm-hm" after a completed sale
        public AudioClip sheetOpen;
        public AudioClip sheetClose;
        public AudioClip townMusic;              // Revamp 2.7: the calm TitleTheme27 variant — plays on the title/menu at boot and swaps in while visiting a rival

        // RB-W4: a thief is caught (tap or guard). FINAL-2.5 (W6 scan SFX-1):
        // a real clip is assigned now — RB_SFX_ThiefCaught, synthesized for
        // this slot (a rising two-tone "gotcha" sting with a coin sparkle,
        // 48 kHz mono matched to the WO-10 bank). AudioDirector's synth
        // fallback remains only as the never-silent safety net.
        public AudioClip thiefCaught;
        public AudioClip voltageAmbience, pageQuillAmbience, bloomAmbience;
    }
}
