using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// Guards the tuned pacing from the prototype: the full 26-goal chain took 20.4 min for an active
    /// player and 25.2 min for a casual one (playtest bot, prototype v4/v5). Fails if a change moves
    /// either by more than 10%.
    /// </summary>
    public class PacingTests
    {
        const double PrototypeActiveMins = 20.4;
        const double PrototypeCasualMins = 25.2;
        const double Tolerance = 0.10;

        static double AverageChain(PlaytestBot.Persona p)
        {
            var e = EconomyDefaults.Create();
            double sum = 0;
            for (int seed = 1; seed <= 3; seed++)
            {
                var r = PlaytestBot.Run(e, p, 45, seed);
                Assert.IsTrue(r.ChainMinutes.HasValue, $"{p.Name} seed {seed} did not finish the goal chain in 45 min");
                sum += r.ChainMinutes.Value;
            }
            return sum / 3;
        }

        [Test]
        public void ActivePlayerFinishesChainInAbout20Minutes()
        {
            double m = AverageChain(PlaytestBot.Active);
            Assert.That(m, Is.InRange(PrototypeActiveMins * (1 - Tolerance), PrototypeActiveMins * (1 + Tolerance)), $"active chain took {m:0.0} min");
        }

        [Test]
        public void CasualPlayerFinishesChainInAbout25Minutes()
        {
            double m = AverageChain(PlaytestBot.Casual);
            Assert.That(m, Is.InRange(PrototypeCasualMins * (1 - Tolerance), PrototypeCasualMins * (1 + Tolerance)), $"casual chain took {m:0.0} min");
        }

        [Test]
        public void CasualPlayerFeelsRushHours()
        {
            var r = PlaytestBot.Run(EconomyDefaults.Create(), PlaytestBot.Casual, 45, 1);
            Assert.Greater(r.Rushes, 0);
            Assert.Greater(r.Walkouts, 0, "rush hours should cost a casual player a few walkouts");
        }
    }
}
