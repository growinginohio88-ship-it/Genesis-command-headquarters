// Retail Baron — stacked-sprite shader (Prototype 2.1).
// A fixture/car is ONE mesh of horizontal slice bands (built by Proto21Setup);
// this shader shears the whole stack sideways by _Shear * height so the pile
// leans as the entity turns relative to the camera — the stacked-sprite turn.
// Unlit + transparent like a sprite. PINNED: listed in Always Included Shaders
// and kept by a keeper material (see HotfixShaderKeepers / Proto21Setup) —
// the pink-screen lesson: never rely on a runtime-found shader shipping.
Shader "RB/StackedSprite"
{
    Properties
    {
        _MainTex ("Texture", 2D) = "white" {}
        _Shear ("Shear (m sideways per m up)", Float) = 0
        _Tint ("Tint", Color) = (1,1,1,1)
    }
    SubShader
    {
        Tags { "RenderType" = "Transparent" "Queue" = "Transparent" "RenderPipeline" = "UniversalPipeline" }
        Cull Off
        ZWrite Off
        Blend SrcAlpha OneMinusSrcAlpha

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            float _Shear;
            float4 _Tint;

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                float2 uv : TEXCOORD0;
            };

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                float3 pos = IN.positionOS.xyz;
                pos.x += _Shear * max(pos.y, 0.0);
                OUT.positionHCS = TransformObjectToHClip(pos);
                OUT.uv = IN.uv;
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half4 c = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, IN.uv) * _Tint;
                if (c.a < 0.01) discard;
                return c;
            }
            ENDHLSL
        }
    }
    Fallback "Universal Render Pipeline/Unlit"
}
