// Retail Baron — Baron hero shader (2.8.2 polish iteration 3).
// Mark: "Baron is the only one who can slightly pass the hero budget.
// Make him look good. Polish, textures, shaders, light."
//
// One mobile-safe URP lit shader for every Baron material, tuned per
// surface: velvet sheen (fresnel pile glow) on the candy coat/trousers,
// wrap-diffuse + back-scatter fake SSS on skin, metallic gold with a
// procedural warm studio environment so trim/chain/pin read as metal
// even where the store has no reflection probe, monocle glass glint,
// leather gloss, hat felt. Detail maps (weave/brocade/felt/leather/
// hair strands) are sampled triplanar in object space — the modeled
// props have no UVs and the detail sticks to the surface as he moves.
// PINNED: keeper material in Resources/ShaderKeepers + Always Included
// (HotfixShaderKeepers) — the pink-screen lesson.
Shader "RB/BaronHero"
{
    Properties
    {
        _BaseColor ("Base Color", Color) = (1,1,1,1)
        _BaseMap ("Base Map (UV, body atlas)", 2D) = "white" {}
        _NormalMap ("Normal Map (UV)", 2D) = "bump" {}
        _NormalScale ("Normal Scale", Float) = 1
        _MaskMap ("Mask (R metal, G occ, A smooth)", 2D) = "white" {}
        _UseMaskMap ("Use Mask Map", Float) = 0
        _DetailMap ("Detail Map (triplanar, A=height)", 2D) = "white" {}
        _DetailScale ("Detail Scale (tiles per metre)", Float) = 14
        _DetailStrength ("Detail Strength", Float) = 0.85
        _BumpStrength ("Detail Bump Strength", Float) = 0.35
        _Smoothness ("Smoothness", Range(0,1)) = 0.4
        _Metallic ("Metallic", Range(0,1)) = 0
        _Wrap ("Diffuse Wrap (soft/SSS)", Range(0,1)) = 0.25
        _SSSColor ("SSS Colour", Color) = (0.55,0.16,0.10,1)
        _SSSStrength ("SSS Strength", Range(0,1)) = 0
        _SheenColor ("Sheen Colour (velvet)", Color) = (1,0.45,0.38,1)
        _SheenStrength ("Sheen Strength", Range(0,2)) = 0
        _SheenPower ("Sheen Power", Range(1,8)) = 3
        _RimColor ("Rim Colour", Color) = (1,0.78,0.42,1)
        _RimStrength ("Rim Strength", Range(0,2)) = 0.25
        _EnvBoost ("Environment Boost (metal/glass)", Float) = 1
        _EmissionColor ("Emission", Color) = (0,0,0,1)
        _AlphaClip ("Alpha Clip", Float) = 0
        _Cutoff ("Alpha Cutoff", Range(0,1)) = 0.45
        [HideInInspector] _SrcBlend ("Src Blend", Float) = 1
        [HideInInspector] _DstBlend ("Dst Blend", Float) = 0
        [HideInInspector] _ZWrite ("ZWrite", Float) = 1
        [HideInInspector] _Cull ("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry"
               "RenderPipeline" = "UniversalPipeline" }
        LOD 300
        Blend [_SrcBlend] [_DstBlend]
        ZWrite [_ZWrite]
        Cull [_Cull]

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode" = "UniversalForward" }

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile _ _ADDITIONAL_LIGHTS_VERTEX _ADDITIONAL_LIGHTS
            #pragma multi_compile_fragment _ _ADDITIONAL_LIGHT_SHADOWS
            #pragma multi_compile_fragment _ _REFLECTION_PROBE_BLENDING
            #pragma multi_compile_fragment _ _REFLECTION_PROBE_BOX_PROJECTION
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fog

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            TEXTURE2D(_BaseMap);   SAMPLER(sampler_BaseMap);
            TEXTURE2D(_NormalMap); SAMPLER(sampler_NormalMap);
            TEXTURE2D(_MaskMap);   SAMPLER(sampler_MaskMap);
            TEXTURE2D(_DetailMap); SAMPLER(sampler_DetailMap);

            CBUFFER_START(UnityPerMaterial)
                float4 _BaseColor;
                float4 _BaseMap_ST;
                float _NormalScale, _UseMaskMap;
                float _DetailScale, _DetailStrength, _BumpStrength;
                float _Smoothness, _Metallic, _Wrap;
                float4 _SSSColor; float _SSSStrength;
                float4 _SheenColor; float _SheenStrength, _SheenPower;
                float4 _RimColor; float _RimStrength;
                float _EnvBoost;
                float4 _EmissionColor;
                float _AlphaClip, _Cutoff;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS   : NORMAL;
                float4 tangentOS  : TANGENT;
                float2 uv         : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                float3 positionWS  : TEXCOORD0;
                float3 positionOS  : TEXCOORD1;
                float3 normalWS    : TEXCOORD2;
                float3 normalOS    : TEXCOORD3;
                float4 tangentWS   : TEXCOORD4;
                float2 uv          : TEXCOORD5;
                float  fogFactor   : TEXCOORD6;
            };

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                VertexPositionInputs pos = GetVertexPositionInputs(IN.positionOS.xyz);
                VertexNormalInputs nrm = GetVertexNormalInputs(IN.normalOS, IN.tangentOS);
                OUT.positionHCS = pos.positionCS;
                OUT.positionWS = pos.positionWS;
                OUT.positionOS = IN.positionOS.xyz;
                OUT.normalWS = nrm.normalWS;
                OUT.normalOS = IN.normalOS;
                OUT.tangentWS = float4(nrm.tangentWS, IN.tangentOS.w);
                OUT.uv = TRANSFORM_TEX(IN.uv, _BaseMap);
                OUT.fogFactor = ComputeFogFactor(pos.positionCS.z);
                return OUT;
            }

            // Triplanar detail in bind-pose object space: sticks to the
            // surface through animation, no UVs needed on modeled props.
            float4 TriplanarDetail(float3 posOS, float3 normalOS)
            {
                float3 w = pow(abs(normalize(normalOS)), 4.0);
                w /= max(w.x + w.y + w.z, 1e-4);
                float2 uvX = posOS.zy * _DetailScale;
                float2 uvY = posOS.xz * _DetailScale;
                float2 uvZ = posOS.xy * _DetailScale;
                return SAMPLE_TEXTURE2D(_DetailMap, sampler_DetailMap, uvX) * w.x
                     + SAMPLE_TEXTURE2D(_DetailMap, sampler_DetailMap, uvY) * w.y
                     + SAMPLE_TEXTURE2D(_DetailMap, sampler_DetailMap, uvZ) * w.z;
            }

            // Derivative bump (Mikkelsen): perturb N by a height field
            // without tangents — weave/brocade relief at close range.
            float3 PerturbNormal(float3 posWS, float3 normalWS, float height, float strength)
            {
                float3 dpx = ddx(posWS), dpy = ddy(posWS);
                float dhx = ddx(height), dhy = ddy(height);
                float3 r1 = cross(dpy, normalWS);
                float3 r2 = cross(normalWS, dpx);
                float det = dot(dpx, r1);
                float3 grad = sign(det) * (dhx * r1 + dhy * r2);
                return normalize(abs(det) * normalWS - strength * grad);
            }

            // Procedural warm studio environment: bright cream sky,
            // golden horizon band, walnut floor. Metals/glass stay
            // readable anywhere; a real probe adds on top when present.
            half3 StudioEnv(half3 dir, half roughness)
            {
                half t = saturate(dir.y * 0.5 + 0.5);
                half3 sky = half3(1.05, 0.96, 0.84);
                half3 horizon = half3(1.25, 0.92, 0.55);
                half3 floorC = half3(0.30, 0.18, 0.11);
                half band = pow(1.0 - abs(dir.y), 6.0);
                half3 env = lerp(floorC, sky, smoothstep(0.15, 0.85, t));
                env += horizon * band * 0.85;
                return env * lerp(1.0, 0.45, roughness);
            }

            half3 ShadeLight(Light light, half3 albedo, half3 normalWS,
                             half3 viewDir, half smoothness, half metallic,
                             half sheenFresnel)
            {
                half3 L = normalize(light.direction);
                half ndl = dot(normalWS, L);
                half wrapDiff = saturate((ndl + _Wrap) / (1.0 + _Wrap));
                wrapDiff *= wrapDiff;
                half3 H = normalize(L + viewDir);
                half ndh = saturate(dot(normalWS, H));
                half roughness = max(1.0 - smoothness, 0.04);
                half alpha = roughness * roughness;
                half denom = ndh * ndh * (alpha * alpha - 1.0) + 1.0;
                half D = (alpha * alpha) / max(3.14159 * denom * denom, 1e-4);
                half ndv = saturate(dot(normalWS, viewDir));
                half k = roughness * 0.5;
                half G = (ndv / max(ndv * (1.0 - k) + k, 1e-4))
                       * (saturate(ndl) / max(saturate(ndl) * (1.0 - k) + k, 1e-4));
                half3 F0 = lerp(half3(0.04, 0.04, 0.04), albedo, metallic);
                half3 F = F0 + (1.0 - F0) * pow(1.0 - saturate(dot(H, viewDir)), 5.0);
                half3 spec = D * G * F / max(4.0 * ndv * saturate(ndl), 1e-3);
                spec *= saturate(ndl);
                half3 diffuse = albedo * (1.0 - metallic) * wrapDiff;
                // velvet sheen: pile glow strongest at grazing angles,
                // lit by the same light so it tracks the key direction
                half3 sheen = _SheenColor.rgb * _SheenStrength * sheenFresnel
                            * saturate(ndl * 0.5 + 0.5) * (1.0 - metallic);
                // fake SSS: light bleeding through toward the camera
                half back = pow(saturate(dot(viewDir, -L)), 3.0)
                           * saturate(0.6 - ndl);
                half3 sss = _SSSColor.rgb * _SSSStrength * back;
                half atten = light.distanceAttenuation * light.shadowAttenuation;
                return (diffuse + spec + sheen + sss) * light.color * atten;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                half4 baseSample = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, IN.uv);
                half4 albedo4 = baseSample * _BaseColor;
                if (_AlphaClip > 0.5) clip(albedo4.a - _Cutoff);

                float4 detail = TriplanarDetail(IN.positionOS, IN.normalOS);
                // Fade detail+bump as pixel footprint grows (distance)
                // so fabric never aliases into sparkle on a phone.
                float footprint = length(fwidth(IN.positionWS));
                float detailFade = saturate(1.6 - footprint * _DetailScale * 2.2);
                float detailStrength = _DetailStrength * detailFade;
                albedo4.rgb *= lerp(1.0, detail.rgb, detailStrength);

                half smoothness = _Smoothness;
                half metallic = _Metallic;
                half occlusion = 1.0;
                if (_UseMaskMap > 0.5)
                {
                    half4 mask = SAMPLE_TEXTURE2D(_MaskMap, sampler_MaskMap, IN.uv);
                    metallic = mask.r;
                    occlusion = mask.g;
                    smoothness = mask.a;
                }
                // detail height drives roughness variation too (pile
                // crests catch light, valleys stay matte)
                smoothness = saturate(smoothness
                    + (detail.a - 0.5) * 0.14 * detailStrength);

                half3 normalWS = normalize(IN.normalWS);
                if (_NormalScale > 0.001)
                {
                    half3 nTS = UnpackNormalScale(
                        SAMPLE_TEXTURE2D(_NormalMap, sampler_NormalMap, IN.uv),
                        _NormalScale);
                    half3 bitangent = cross(normalWS, IN.tangentWS.xyz)
                                    * IN.tangentWS.w;
                    normalWS = normalize(
                        IN.tangentWS.xyz * nTS.x + bitangent * nTS.y
                        + normalWS * nTS.z);
                }
                if (_BumpStrength > 0.001)
                    normalWS = PerturbNormal(IN.positionWS, normalWS,
                                             detail.a,
                                             _BumpStrength * detailFade);

                half3 viewDir = normalize(GetWorldSpaceViewDir(IN.positionWS));
                half ndv = saturate(dot(normalWS, viewDir));
                half sheenFresnel = pow(1.0 - ndv, _SheenPower);

                float4 shadowCoord = TransformWorldToShadowCoord(IN.positionWS);
                Light mainLight = GetMainLight(shadowCoord);
                half3 color = ShadeLight(mainLight, albedo4.rgb, normalWS,
                                         viewDir, smoothness, metallic,
                                         sheenFresnel);

                #if defined(_ADDITIONAL_LIGHTS)
                    uint count = GetAdditionalLightsCount();
                    for (uint i = 0; i < count; i++)
                    {
                        Light l = GetAdditionalLight(i, IN.positionWS);
                        color += ShadeLight(l, albedo4.rgb, normalWS, viewDir,
                                            smoothness, metallic, sheenFresnel);
                    }
                #endif

                // ambient + environment
                half3 ambient = max(SampleSHVertex(normalWS),
                    lerp(half3(0.34, 0.27, 0.20), half3(0.52, 0.48, 0.42),
                         normalWS.y * 0.5 + 0.5));
                color += albedo4.rgb * (1.0 - metallic) * ambient * occlusion;
                half roughness = 1.0 - smoothness;
                half3 reflectDir = reflect(-viewDir, normalWS);
                half3 probe = GlossyEnvironmentReflection(
                    reflectDir, IN.positionWS, roughness, occlusion);
                half3 env = max(probe, StudioEnv(reflectDir, roughness)
                                        * _EnvBoost);
                half3 F0 = lerp(half3(0.04, 0.04, 0.04), albedo4.rgb, metallic);
                half3 fres = F0 + (max(half3(smoothness, smoothness, smoothness), F0)
                                   - F0) * pow(1.0 - ndv, 5.0);
                color += env * fres * occlusion;
                // gold rim: separates him from the store backdrop
                color += _RimColor.rgb * _RimStrength * pow(1.0 - ndv, 3.0)
                       * (0.35 + 0.65 * saturate(mainLight.direction.y));
                color += _EmissionColor.rgb;

                color = MixFog(color, IN.fogFactor);
                return half4(color, albedo4.a);
            }
            ENDHLSL
        }

        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode" = "ShadowCaster" }
            ZWrite On
            ZTest LEqual
            ColorMask 0
            Cull [_Cull]

            HLSLPROGRAM
            #pragma vertex ShadowVert
            #pragma fragment ShadowFrag
            #pragma target 3.0
            #pragma multi_compile_vertex _ _CASTING_PUNCTUAL_LIGHT_SHADOW
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"

            float3 _LightDirection;
            float3 _LightPosition;

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; };
            struct Varyings { float4 positionHCS : SV_POSITION; };

            Varyings ShadowVert(Attributes IN)
            {
                Varyings OUT;
                float3 positionWS = TransformObjectToWorld(IN.positionOS.xyz);
                float3 normalWS = TransformObjectToWorldNormal(IN.normalOS);
                #if defined(_CASTING_PUNCTUAL_LIGHT_SHADOW)
                    float3 lightDirectionWS = normalize(_LightPosition - positionWS);
                #else
                    float3 lightDirectionWS = _LightDirection;
                #endif
                float4 positionCS = TransformWorldToHClip(
                    ApplyShadowBias(positionWS, normalWS, lightDirectionWS));
                #if UNITY_REVERSED_Z
                    positionCS.z = min(positionCS.z, UNITY_NEAR_CLIP_VALUE);
                #else
                    positionCS.z = max(positionCS.z, UNITY_NEAR_CLIP_VALUE);
                #endif
                OUT.positionHCS = positionCS;
                return OUT;
            }
            half4 ShadowFrag(Varyings IN) : SV_Target { return 0; }
            ENDHLSL
        }

        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode" = "DepthOnly" }
            ZWrite On
            ColorMask 0
            Cull [_Cull]

            HLSLPROGRAM
            #pragma vertex DepthVert
            #pragma fragment DepthFrag
            #pragma target 3.0
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            struct Attributes { float4 positionOS : POSITION; };
            struct Varyings { float4 positionHCS : SV_POSITION; };
            Varyings DepthVert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionHCS = TransformObjectToHClip(IN.positionOS.xyz);
                return OUT;
            }
            half4 DepthFrag(Varyings IN) : SV_Target { return 0; }
            ENDHLSL
        }
    }
    FallBack "Universal Render Pipeline/Lit"
}
