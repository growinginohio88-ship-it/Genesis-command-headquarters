/* G1 Golden Scene: Gemini's first production masters, optimized and scoped to the Big Blue scene. Rights pending; internal Pre-Beta only. */
const lfGoldenPack = {
  "scenes": {
    "bigblue": [
      {
        "id": "sky",
        "src": "assets/living-frontier/bigblue/sky_horizon.webp",
        "box": [
          0,
          0,
          100,
          100
        ],
        "order": 0,
        "zone": "back",
        "mode": "static"
      },
      {
        "id": "midground",
        "src": "assets/living-frontier/bigblue/midground_trail.webp",
        "box": [
          -5,
          0,
          110,
          100
        ],
        "order": 1,
        "zone": "back",
        "mode": "drift",
        "period": 36,
        "drift": -3
      },
      {
        "id": "foreground",
        "src": "assets/living-frontier/bigblue/foreground_grass.webp",
        "box": [
          -3,
          0,
          106,
          100
        ],
        "order": 0,
        "zone": "front",
        "mode": "drift",
        "period": 10,
        "drift": -2
      }
    ]
  },
  "rigs": {
    "g1_wagon_standard": [
      {
        "id": "wagon_shadow",
        "src": "assets/living-frontier/wagon/wagon_shadow.webp",
        "box": [
          -3,
          69,
          103,
          31
        ],
        "order": 0,
        "pivot": [
          50,
          50
        ],
        "motion": "static"
      },
      {
        "id": "far_rear_wheel",
        "src": "assets/living-frontier/wagon/wheel_face.webp",
        "box": [
          16,
          49,
          16,
          35
        ],
        "order": 1,
        "pivot": [
          50,
          50
        ],
        "motion": "projected-wheel",
        "period": 1.8
      },
      {
        "id": "far_front_wheel",
        "src": "assets/living-frontier/wagon/wheel_face.webp",
        "box": [
          60,
          37,
          13,
          28
        ],
        "order": 1,
        "pivot": [
          50,
          50
        ],
        "motion": "projected-wheel",
        "period": 1.6
      },
      {
        "id": "axles_chassis_pole",
        "src": "assets/living-frontier/wagon/axles_chassis_pole.webp",
        "box": [
          7,
          38,
          105,
          59
        ],
        "order": 2,
        "pivot": [
          50,
          80
        ],
        "motion": "static"
      },
      {
        "id": "body",
        "src": "assets/living-frontier/wagon/body_cover.webp",
        "box": [
          0,
          0,
          90,
          83
        ],
        "order": 3,
        "pivot": [
          50,
          90
        ],
        "motion": "static",
        "period": 1.8
      },
      {
        "id": "lantern",
        "src": "assets/living-frontier/wagon/lantern.webp",
        "box": [
          24,
          34,
          7,
          16
        ],
        "order": 4,
        "pivot": [
          50,
          10
        ],
        "motion": "sway",
        "period": 1.4,
        "phase": 0.3
      },
      {
        "id": "near_rear_wheel",
        "src": "assets/living-frontier/wagon/wheel_face.webp",
        "box": [
          22,
          53,
          21,
          46
        ],
        "order": 5,
        "pivot": [
          50,
          50
        ],
        "motion": "projected-wheel",
        "period": 1.8
      },
      {
        "id": "near_front_wheel",
        "src": "assets/living-frontier/wagon/wheel_face.webp",
        "box": [
          66,
          44,
          16,
          37
        ],
        "order": 5,
        "pivot": [
          50,
          50
        ],
        "motion": "projected-wheel",
        "period": 1.6
      }
    ],
    "g1_team_oxen": [
      {
        "id": "oxen_pair",
        "src": "assets/living-frontier/team/oxen/oxen_pair_stride.webp",
        "box": [
          0,
          0,
          100,
          100
        ],
        "order": 0,
        "pivot": [
          50,
          90
        ],
        "motion": "static",
        "period": 1.8
      }
    ],
    "g1_walker_eli": [
      {
        "id": "stride",
        "src": "assets/living-frontier/walkers/eli_stride.webp",
        "box": [
          0,
          0,
          100,
          100
        ],
        "order": 0,
        "pivot": [
          50,
          92
        ],
        "motion": "static",
        "period": 1.6
      }
    ],
    "g1_walker_rose": [
      {
        "id": "stride",
        "src": "assets/living-frontier/walkers/rose_stride.webp",
        "box": [
          0,
          0,
          100,
          100
        ],
        "order": 0,
        "pivot": [
          50,
          92
        ],
        "motion": "static",
        "period": 1.6
      }
    ],
    "g1_walker_eli_idle": [
      {
        "id": "stride",
        "src": "assets/living-frontier/walkers/eli_idle.webp",
        "box": [
          0,
          0,
          100,
          100
        ],
        "order": 0,
        "pivot": [
          50,
          92
        ],
        "motion": "static",
        "period": 1.6
      }
    ],
    "g1_walker_rose_idle": [
      {
        "id": "stride",
        "src": "assets/living-frontier/walkers/rose_idle.webp",
        "box": [
          0,
          0,
          100,
          100
        ],
        "order": 0,
        "pivot": [
          50,
          92
        ],
        "motion": "static",
        "period": 1.6
      }
    ]
  },
  "portraits": {
    "portrait_g1_eli_base": "assets/living-frontier/portraits/eli_base.webp",
    "portrait_g1_eli_exhausted": "assets/living-frontier/portraits/eli_exhausted.webp",
    "portrait_g1_rose_base": "assets/living-frontier/portraits/rose_base.webp",
    "portrait_g1_rose_exhausted": "assets/living-frontier/portraits/rose_exhausted.webp"
  },
  "ui": {
    "header_panel_blank": "assets/living-frontier/ui/header_panel_blank.webp",
    "wheel_ornament": "assets/living-frontier/ui/wheel_ornament.webp",
    "parchment_notice_panel": "assets/living-frontier/ui/parchment_notice_panel.webp",
    "button_normal": "assets/living-frontier/ui/button_normal.webp",
    "button_pressed": "assets/living-frontier/ui/button_pressed.webp",
    "route_sign_post_blank": "assets/living-frontier/ui/route_sign_post_blank.webp",
    "wagon_gauge_shell": "assets/living-frontier/ui/wagon_gauge_shell.webp",
    "gauge_fill_segments": "assets/living-frontier/ui/gauge_fill_segments.webp",
    "portrait_frame_blank": "assets/living-frontier/ui/portrait_frame_blank.webp",
    "party_strip_bar": "assets/living-frontier/ui/party_strip_bar.webp",
    "icon_map": "assets/living-frontier/ui/icon_map.webp",
    "icon_satchel": "assets/living-frontier/ui/icon_satchel.webp"
  }
};
let lfGoldenReady=false;
const lfGoldenLoad=typeof Image==='function'?(async()=>{try{
  // Decode auxiliary UI/effect assets as well as all catalog layers before activation.
  const extra=["assets/living-frontier/wagon/wagon_shadow.webp","assets/living-frontier/wagon/axles_chassis_pole.webp","assets/living-frontier/wagon/body_cover.webp","assets/living-frontier/wagon/lantern.webp","assets/living-frontier/wagon/wheel_face.webp","assets/living-frontier/team/oxen/oxen_pair_stride.webp","assets/living-frontier/portraits/eli_base.webp","assets/living-frontier/portraits/eli_exhausted.webp","assets/living-frontier/portraits/rose_base.webp","assets/living-frontier/portraits/rose_exhausted.webp","assets/living-frontier/walkers/eli_stride.webp","assets/living-frontier/walkers/eli_idle.webp","assets/living-frontier/walkers/rose_stride.webp","assets/living-frontier/walkers/rose_idle.webp","assets/living-frontier/bigblue/sky_horizon.webp","assets/living-frontier/bigblue/midground_trail.webp","assets/living-frontier/bigblue/foreground_grass.webp","assets/living-frontier/bigblue/fx_dust_cloud.webp","assets/living-frontier/ui/header_panel_blank.webp","assets/living-frontier/ui/wheel_ornament.webp","assets/living-frontier/ui/parchment_notice_panel.webp","assets/living-frontier/ui/button_normal.webp","assets/living-frontier/ui/button_pressed.webp","assets/living-frontier/ui/route_sign_post_blank.webp","assets/living-frontier/ui/wagon_gauge_shell.webp","assets/living-frontier/ui/gauge_fill_segments.webp","assets/living-frontier/ui/portrait_frame_blank.webp","assets/living-frontier/ui/party_strip_bar.webp","assets/living-frontier/ui/icon_map.webp","assets/living-frontier/ui/icon_satchel.webp"];
  await Promise.all(extra.map(async src=>{const i=new Image();i.src=src;await i.decode();if(!i.naturalWidth)throw Error('Cannot decode '+src)}));
  await LivingFrontier.prepareCatalog(lfGoldenPack);lfGoldenReady=true;
  if(typeof render==='function'&&screen==='travel'&&!cinematic)render();
  return true;
}catch(e){console.warn('Golden Scene artwork unavailable; retaining legacy art',e);return false}})():Promise.resolve(false);
