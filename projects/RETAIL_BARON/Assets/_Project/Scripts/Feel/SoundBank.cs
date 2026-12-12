using UnityEngine;

namespace RetailBaron.Feel
{
    /// <summary>
    /// Sound slots named after the SFX column of RB_Juice_Haptics_Spec.csv. Drop the audio team's clips in;
    /// any empty slot plays a small synthesized placeholder so the game is never silent.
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
    }
}
