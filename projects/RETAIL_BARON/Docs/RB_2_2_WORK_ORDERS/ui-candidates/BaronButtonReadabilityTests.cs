using NUnit.Framework;
using UnityEngine;
using RetailBaron.UI;

namespace RetailBaron.Tests
{
    public class BaronButtonReadabilityTests
    {
        [Test]
        public void GoldUsesDarkInk()
        {
            Color gold = new Color32(242, 193, 78, 255);
            Assert.AreEqual(BaronButtonReadability.WarmInk, BaronButtonReadability.TextOn(gold));
            Assert.GreaterOrEqual(BaronButtonReadability.Contrast(gold, BaronButtonReadability.TextOn(gold)), 4.5f);
        }

        [Test]
        public void DarkMaroonUsesWhite()
        {
            Color dark = new Color32(67, 16, 29, 255);
            Assert.AreEqual(Color.white, BaronButtonReadability.TextOn(dark));
        }

        [Test]
        public void SampledOpaqueColorsHaveReadableText()
        {
            for (int r = 0; r <= 16; r++)
            for (int g = 0; g <= 16; g++)
            for (int b = 0; b <= 16; b++)
            {
                Color face = new Color(r / 16f, g / 16f, b / 16f);
                Assert.GreaterOrEqual(BaronButtonReadability.Contrast(face, BaronButtonReadability.TextOn(face)), 4.5f);
            }
        }
    }
}
