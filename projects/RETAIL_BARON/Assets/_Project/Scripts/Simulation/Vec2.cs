using System;

namespace RetailBaron.Simulation
{
    /// <summary>A point on the store floor: x left/right, z back/front (matches Unity's XZ plane).</summary>
    [Serializable]
    public struct Vec2
    {
        public float x, z;
        public Vec2(float x, float z) { this.x = x; this.z = z; }
        public static Vec2 operator +(Vec2 a, Vec2 b) => new Vec2(a.x + b.x, a.z + b.z);
        public static Vec2 operator -(Vec2 a, Vec2 b) => new Vec2(a.x - b.x, a.z - b.z);
        public static Vec2 operator *(Vec2 a, float k) => new Vec2(a.x * k, a.z * k);
        public float Length => (float)Math.Sqrt(x * x + z * z);
        public static float Distance(Vec2 a, Vec2 b) => (a - b).Length;
        public override string ToString() => $"({x:0.00}, {z:0.00})";
    }

    public interface IRandom
    {
        /// <summary>Uniform in [0, 1).</summary>
        double Next();
    }

    public sealed class SystemRandom : IRandom
    {
        readonly Random _r;
        public SystemRandom(int seed) { _r = new Random(seed); }
        public SystemRandom() { _r = new Random(); }
        public double Next() => _r.NextDouble();
    }
}
