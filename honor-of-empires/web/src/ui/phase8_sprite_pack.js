// Phase 8: compact, local-only WebP packs; index offsets are validated by the build.
// Packs are immutable concatenations of complete, independently decodable WebP files.
// Logical filenames remain stable for the renderer, even though the bytes are stored in seven files.
export const PHASE8_PACK_ROOT = './src/assets/map_sprites/phase8/';
export const PHASE8_PACKS = Object.freeze({
  "woodland": {
    "bytes": 836044,
    "sha256": "b227b845a84f92e995f3068e0b24b4277f0dcfea6fe116767d0a859579eaabf1"
  },
  "mountain": {
    "bytes": 843256,
    "sha256": "7fc5689472fbde2f4d1d020e79ac8a317ce1618c8f7190923589fed459bcf6f9"
  },
  "plains": {
    "bytes": 785936,
    "sha256": "e9968a1a49d8aff7634d94e57e3b7e7f9768f65aaa2d7d0f51081a0287fc2790"
  },
  "coastal": {
    "bytes": 863750,
    "sha256": "144f9d130009608725d8adee63c7ab4a856c4e23ea8c4fb9d4ae542dbd5270d4"
  },
  "desert": {
    "bytes": 874346,
    "sha256": "24e23e546c3c8c0f1160b2cfbef60deb368af0a693acd0c6a84a3373f9966a43"
  },
  "arctic": {
    "bytes": 910770,
    "sha256": "49ffab51d321ab24c4f84fc4fa79a40421692d0713ffb80bb5e9e2c71fcb74ce"
  },
  "structures": {
    "bytes": 171214,
    "sha256": "a1c5cbbbcce46d84fc5de70df2a8e04360e5a9ff0ac88dcdfa85fbca796ffc89"
  }
});
export const PHASE8_PACK_INDEX = Object.freeze({
  "cities/ancient_arctic_capital.webp": [
    "arctic",
    0,
    20134
  ],
  "cities/ancient_arctic_developed.webp": [
    "arctic",
    20134,
    18716
  ],
  "cities/ancient_arctic_large.webp": [
    "arctic",
    38850,
    20346
  ],
  "cities/ancient_arctic_metropolis.webp": [
    "arctic",
    59196,
    19720
  ],
  "cities/ancient_arctic_small.webp": [
    "arctic",
    78916,
    17112
  ],
  "cities/ancient_coastal_capital.webp": [
    "coastal",
    0,
    20006
  ],
  "cities/ancient_coastal_developed.webp": [
    "coastal",
    20006,
    17680
  ],
  "cities/ancient_coastal_large.webp": [
    "coastal",
    37686,
    17784
  ],
  "cities/ancient_coastal_metropolis.webp": [
    "coastal",
    55470,
    17758
  ],
  "cities/ancient_coastal_small.webp": [
    "coastal",
    73228,
    15478
  ],
  "cities/ancient_desert_capital.webp": [
    "desert",
    0,
    17764
  ],
  "cities/ancient_desert_developed.webp": [
    "desert",
    17764,
    15360
  ],
  "cities/ancient_desert_large.webp": [
    "desert",
    33124,
    17090
  ],
  "cities/ancient_desert_metropolis.webp": [
    "desert",
    50214,
    15566
  ],
  "cities/ancient_desert_small.webp": [
    "desert",
    65780,
    14656
  ],
  "cities/ancient_mountain_capital.webp": [
    "mountain",
    0,
    18774
  ],
  "cities/ancient_mountain_developed.webp": [
    "mountain",
    18774,
    16434
  ],
  "cities/ancient_mountain_large.webp": [
    "mountain",
    35208,
    17050
  ],
  "cities/ancient_mountain_metropolis.webp": [
    "mountain",
    52258,
    17746
  ],
  "cities/ancient_mountain_small.webp": [
    "mountain",
    70004,
    15858
  ],
  "cities/ancient_plains_capital.webp": [
    "plains",
    0,
    15948
  ],
  "cities/ancient_plains_developed.webp": [
    "plains",
    15948,
    14440
  ],
  "cities/ancient_plains_large.webp": [
    "plains",
    30388,
    14134
  ],
  "cities/ancient_plains_metropolis.webp": [
    "plains",
    44522,
    14422
  ],
  "cities/ancient_plains_small.webp": [
    "plains",
    58944,
    12924
  ],
  "cities/ancient_woodland_capital.webp": [
    "woodland",
    0,
    17538
  ],
  "cities/ancient_woodland_developed.webp": [
    "woodland",
    17538,
    15454
  ],
  "cities/ancient_woodland_large.webp": [
    "woodland",
    32992,
    16998
  ],
  "cities/ancient_woodland_metropolis.webp": [
    "woodland",
    49990,
    17020
  ],
  "cities/ancient_woodland_small.webp": [
    "woodland",
    67010,
    14798
  ],
  "cities/bronze_arctic_capital.webp": [
    "arctic",
    96028,
    20530
  ],
  "cities/bronze_arctic_developed.webp": [
    "arctic",
    116558,
    20564
  ],
  "cities/bronze_arctic_large.webp": [
    "arctic",
    137122,
    19920
  ],
  "cities/bronze_arctic_metropolis.webp": [
    "arctic",
    157042,
    20328
  ],
  "cities/bronze_arctic_small.webp": [
    "arctic",
    177370,
    18468
  ],
  "cities/bronze_coastal_capital.webp": [
    "coastal",
    88706,
    18728
  ],
  "cities/bronze_coastal_developed.webp": [
    "coastal",
    107434,
    16974
  ],
  "cities/bronze_coastal_large.webp": [
    "coastal",
    124408,
    16600
  ],
  "cities/bronze_coastal_metropolis.webp": [
    "coastal",
    141008,
    17146
  ],
  "cities/bronze_coastal_small.webp": [
    "coastal",
    158154,
    16148
  ],
  "cities/bronze_desert_capital.webp": [
    "desert",
    80436,
    18638
  ],
  "cities/bronze_desert_developed.webp": [
    "desert",
    99074,
    15476
  ],
  "cities/bronze_desert_large.webp": [
    "desert",
    114550,
    15852
  ],
  "cities/bronze_desert_metropolis.webp": [
    "desert",
    130402,
    15978
  ],
  "cities/bronze_desert_small.webp": [
    "desert",
    146380,
    15438
  ],
  "cities/bronze_mountain_capital.webp": [
    "mountain",
    85862,
    18124
  ],
  "cities/bronze_mountain_developed.webp": [
    "mountain",
    103986,
    16206
  ],
  "cities/bronze_mountain_large.webp": [
    "mountain",
    120192,
    16412
  ],
  "cities/bronze_mountain_metropolis.webp": [
    "mountain",
    136604,
    17348
  ],
  "cities/bronze_mountain_small.webp": [
    "mountain",
    153952,
    16238
  ],
  "cities/bronze_plains_capital.webp": [
    "plains",
    71868,
    15804
  ],
  "cities/bronze_plains_developed.webp": [
    "plains",
    87672,
    13978
  ],
  "cities/bronze_plains_large.webp": [
    "plains",
    101650,
    14428
  ],
  "cities/bronze_plains_metropolis.webp": [
    "plains",
    116078,
    15232
  ],
  "cities/bronze_plains_small.webp": [
    "plains",
    131310,
    13740
  ],
  "cities/bronze_woodland_capital.webp": [
    "woodland",
    81808,
    16460
  ],
  "cities/bronze_woodland_developed.webp": [
    "woodland",
    98268,
    16244
  ],
  "cities/bronze_woodland_large.webp": [
    "woodland",
    114512,
    16710
  ],
  "cities/bronze_woodland_metropolis.webp": [
    "woodland",
    131222,
    17702
  ],
  "cities/bronze_woodland_small.webp": [
    "woodland",
    148924,
    15002
  ],
  "cities/future_arctic_capital.webp": [
    "arctic",
    195838,
    20466
  ],
  "cities/future_arctic_developed.webp": [
    "arctic",
    216304,
    17904
  ],
  "cities/future_arctic_large.webp": [
    "arctic",
    234208,
    19534
  ],
  "cities/future_arctic_metropolis.webp": [
    "arctic",
    253742,
    19728
  ],
  "cities/future_arctic_small.webp": [
    "arctic",
    273470,
    17650
  ],
  "cities/future_coastal_capital.webp": [
    "coastal",
    174302,
    20124
  ],
  "cities/future_coastal_developed.webp": [
    "coastal",
    194426,
    18296
  ],
  "cities/future_coastal_large.webp": [
    "coastal",
    212722,
    19724
  ],
  "cities/future_coastal_metropolis.webp": [
    "coastal",
    232446,
    19710
  ],
  "cities/future_coastal_small.webp": [
    "coastal",
    252156,
    17238
  ],
  "cities/future_desert_capital.webp": [
    "desert",
    161818,
    22784
  ],
  "cities/future_desert_developed.webp": [
    "desert",
    184602,
    18780
  ],
  "cities/future_desert_large.webp": [
    "desert",
    203382,
    19830
  ],
  "cities/future_desert_metropolis.webp": [
    "desert",
    223212,
    21120
  ],
  "cities/future_desert_small.webp": [
    "desert",
    244332,
    17504
  ],
  "cities/future_mountain_capital.webp": [
    "mountain",
    170190,
    17822
  ],
  "cities/future_mountain_developed.webp": [
    "mountain",
    188012,
    16630
  ],
  "cities/future_mountain_large.webp": [
    "mountain",
    204642,
    18592
  ],
  "cities/future_mountain_metropolis.webp": [
    "mountain",
    223234,
    19252
  ],
  "cities/future_mountain_small.webp": [
    "mountain",
    242486,
    16308
  ],
  "cities/future_plains_capital.webp": [
    "plains",
    145050,
    19780
  ],
  "cities/future_plains_developed.webp": [
    "plains",
    164830,
    16586
  ],
  "cities/future_plains_large.webp": [
    "plains",
    181416,
    18860
  ],
  "cities/future_plains_metropolis.webp": [
    "plains",
    200276,
    18112
  ],
  "cities/future_plains_small.webp": [
    "plains",
    218388,
    16600
  ],
  "cities/future_woodland_capital.webp": [
    "woodland",
    163926,
    21120
  ],
  "cities/future_woodland_developed.webp": [
    "woodland",
    185046,
    16930
  ],
  "cities/future_woodland_large.webp": [
    "woodland",
    201976,
    18200
  ],
  "cities/future_woodland_metropolis.webp": [
    "woodland",
    220176,
    19740
  ],
  "cities/future_woodland_small.webp": [
    "woodland",
    239916,
    16556
  ],
  "cities/industrial_arctic_capital.webp": [
    "arctic",
    291120,
    21260
  ],
  "cities/industrial_arctic_developed.webp": [
    "arctic",
    312380,
    21314
  ],
  "cities/industrial_arctic_large.webp": [
    "arctic",
    333694,
    21756
  ],
  "cities/industrial_arctic_metropolis.webp": [
    "arctic",
    355450,
    21270
  ],
  "cities/industrial_arctic_small.webp": [
    "arctic",
    376720,
    19880
  ],
  "cities/industrial_coastal_capital.webp": [
    "coastal",
    269394,
    20018
  ],
  "cities/industrial_coastal_developed.webp": [
    "coastal",
    289412,
    18378
  ],
  "cities/industrial_coastal_large.webp": [
    "coastal",
    307790,
    18806
  ],
  "cities/industrial_coastal_metropolis.webp": [
    "coastal",
    326596,
    20476
  ],
  "cities/industrial_coastal_small.webp": [
    "coastal",
    347072,
    18074
  ],
  "cities/industrial_desert_capital.webp": [
    "desert",
    261836,
    20518
  ],
  "cities/industrial_desert_developed.webp": [
    "desert",
    282354,
    20264
  ],
  "cities/industrial_desert_large.webp": [
    "desert",
    302618,
    20302
  ],
  "cities/industrial_desert_metropolis.webp": [
    "desert",
    322920,
    19880
  ],
  "cities/industrial_desert_small.webp": [
    "desert",
    342800,
    19946
  ],
  "cities/industrial_mountain_capital.webp": [
    "mountain",
    258794,
    19964
  ],
  "cities/industrial_mountain_developed.webp": [
    "mountain",
    278758,
    17142
  ],
  "cities/industrial_mountain_large.webp": [
    "mountain",
    295900,
    18008
  ],
  "cities/industrial_mountain_metropolis.webp": [
    "mountain",
    313908,
    19242
  ],
  "cities/industrial_mountain_small.webp": [
    "mountain",
    333150,
    16814
  ],
  "cities/industrial_plains_capital.webp": [
    "plains",
    234988,
    19472
  ],
  "cities/industrial_plains_developed.webp": [
    "plains",
    254460,
    17150
  ],
  "cities/industrial_plains_large.webp": [
    "plains",
    271610,
    18178
  ],
  "cities/industrial_plains_metropolis.webp": [
    "plains",
    289788,
    18334
  ],
  "cities/industrial_plains_small.webp": [
    "plains",
    308122,
    16852
  ],
  "cities/industrial_woodland_capital.webp": [
    "woodland",
    256472,
    17188
  ],
  "cities/industrial_woodland_developed.webp": [
    "woodland",
    273660,
    16990
  ],
  "cities/industrial_woodland_large.webp": [
    "woodland",
    290650,
    16866
  ],
  "cities/industrial_woodland_metropolis.webp": [
    "woodland",
    307516,
    17768
  ],
  "cities/industrial_woodland_small.webp": [
    "woodland",
    325284,
    15756
  ],
  "cities/iron_arctic_capital.webp": [
    "arctic",
    396600,
    19390
  ],
  "cities/iron_arctic_developed.webp": [
    "arctic",
    415990,
    19192
  ],
  "cities/iron_arctic_large.webp": [
    "arctic",
    435182,
    19042
  ],
  "cities/iron_arctic_metropolis.webp": [
    "arctic",
    454224,
    18622
  ],
  "cities/iron_arctic_small.webp": [
    "arctic",
    472846,
    18312
  ],
  "cities/iron_coastal_capital.webp": [
    "coastal",
    365146,
    18362
  ],
  "cities/iron_coastal_developed.webp": [
    "coastal",
    383508,
    17224
  ],
  "cities/iron_coastal_large.webp": [
    "coastal",
    400732,
    17396
  ],
  "cities/iron_coastal_metropolis.webp": [
    "coastal",
    418128,
    17856
  ],
  "cities/iron_coastal_small.webp": [
    "coastal",
    435984,
    16134
  ],
  "cities/iron_desert_capital.webp": [
    "desert",
    362746,
    16864
  ],
  "cities/iron_desert_developed.webp": [
    "desert",
    379610,
    15244
  ],
  "cities/iron_desert_large.webp": [
    "desert",
    394854,
    15906
  ],
  "cities/iron_desert_metropolis.webp": [
    "desert",
    410760,
    16146
  ],
  "cities/iron_desert_small.webp": [
    "desert",
    426906,
    13868
  ],
  "cities/iron_mountain_capital.webp": [
    "mountain",
    349964,
    18206
  ],
  "cities/iron_mountain_developed.webp": [
    "mountain",
    368170,
    16296
  ],
  "cities/iron_mountain_large.webp": [
    "mountain",
    384466,
    17142
  ],
  "cities/iron_mountain_metropolis.webp": [
    "mountain",
    401608,
    16544
  ],
  "cities/iron_mountain_small.webp": [
    "mountain",
    418152,
    15582
  ],
  "cities/iron_plains_capital.webp": [
    "plains",
    324974,
    16428
  ],
  "cities/iron_plains_developed.webp": [
    "plains",
    341402,
    14524
  ],
  "cities/iron_plains_large.webp": [
    "plains",
    355926,
    14732
  ],
  "cities/iron_plains_metropolis.webp": [
    "plains",
    370658,
    16092
  ],
  "cities/iron_plains_small.webp": [
    "plains",
    386750,
    13122
  ],
  "cities/iron_woodland_capital.webp": [
    "woodland",
    341040,
    17028
  ],
  "cities/iron_woodland_developed.webp": [
    "woodland",
    358068,
    15906
  ],
  "cities/iron_woodland_large.webp": [
    "woodland",
    373974,
    16236
  ],
  "cities/iron_woodland_metropolis.webp": [
    "woodland",
    390210,
    17822
  ],
  "cities/iron_woodland_small.webp": [
    "woodland",
    408032,
    15076
  ],
  "cities/medieval_arctic_capital.webp": [
    "arctic",
    491158,
    20542
  ],
  "cities/medieval_arctic_developed.webp": [
    "arctic",
    511700,
    19344
  ],
  "cities/medieval_arctic_large.webp": [
    "arctic",
    531044,
    19606
  ],
  "cities/medieval_arctic_metropolis.webp": [
    "arctic",
    550650,
    19418
  ],
  "cities/medieval_arctic_small.webp": [
    "arctic",
    570068,
    18974
  ],
  "cities/medieval_coastal_capital.webp": [
    "coastal",
    452118,
    19682
  ],
  "cities/medieval_coastal_developed.webp": [
    "coastal",
    471800,
    17036
  ],
  "cities/medieval_coastal_large.webp": [
    "coastal",
    488836,
    17580
  ],
  "cities/medieval_coastal_metropolis.webp": [
    "coastal",
    506416,
    18678
  ],
  "cities/medieval_coastal_small.webp": [
    "coastal",
    525094,
    15808
  ],
  "cities/medieval_desert_capital.webp": [
    "desert",
    440774,
    20568
  ],
  "cities/medieval_desert_developed.webp": [
    "desert",
    461342,
    16334
  ],
  "cities/medieval_desert_large.webp": [
    "desert",
    477676,
    18774
  ],
  "cities/medieval_desert_metropolis.webp": [
    "desert",
    496450,
    18552
  ],
  "cities/medieval_desert_small.webp": [
    "desert",
    515002,
    17110
  ],
  "cities/medieval_mountain_capital.webp": [
    "mountain",
    433734,
    17788
  ],
  "cities/medieval_mountain_developed.webp": [
    "mountain",
    451522,
    15932
  ],
  "cities/medieval_mountain_large.webp": [
    "mountain",
    467454,
    16696
  ],
  "cities/medieval_mountain_metropolis.webp": [
    "mountain",
    484150,
    17796
  ],
  "cities/medieval_mountain_small.webp": [
    "mountain",
    501946,
    16202
  ],
  "cities/medieval_plains_capital.webp": [
    "plains",
    399872,
    16448
  ],
  "cities/medieval_plains_developed.webp": [
    "plains",
    416320,
    15292
  ],
  "cities/medieval_plains_large.webp": [
    "plains",
    431612,
    16328
  ],
  "cities/medieval_plains_metropolis.webp": [
    "plains",
    447940,
    16424
  ],
  "cities/medieval_plains_small.webp": [
    "plains",
    464364,
    15282
  ],
  "cities/medieval_woodland_capital.webp": [
    "woodland",
    423108,
    17394
  ],
  "cities/medieval_woodland_developed.webp": [
    "woodland",
    440502,
    16398
  ],
  "cities/medieval_woodland_large.webp": [
    "woodland",
    456900,
    16260
  ],
  "cities/medieval_woodland_metropolis.webp": [
    "woodland",
    473160,
    17694
  ],
  "cities/medieval_woodland_small.webp": [
    "woodland",
    490854,
    15628
  ],
  "cities/modern_arctic_capital.webp": [
    "arctic",
    589042,
    18740
  ],
  "cities/modern_arctic_developed.webp": [
    "arctic",
    607782,
    17216
  ],
  "cities/modern_arctic_large.webp": [
    "arctic",
    624998,
    17472
  ],
  "cities/modern_arctic_metropolis.webp": [
    "arctic",
    642470,
    17972
  ],
  "cities/modern_arctic_small.webp": [
    "arctic",
    660442,
    16564
  ],
  "cities/modern_coastal_capital.webp": [
    "coastal",
    540902,
    20842
  ],
  "cities/modern_coastal_developed.webp": [
    "coastal",
    561744,
    17848
  ],
  "cities/modern_coastal_large.webp": [
    "coastal",
    579592,
    19372
  ],
  "cities/modern_coastal_metropolis.webp": [
    "coastal",
    598964,
    19934
  ],
  "cities/modern_coastal_small.webp": [
    "coastal",
    618898,
    15968
  ],
  "cities/modern_desert_capital.webp": [
    "desert",
    532112,
    18362
  ],
  "cities/modern_desert_developed.webp": [
    "desert",
    550474,
    16882
  ],
  "cities/modern_desert_large.webp": [
    "desert",
    567356,
    17806
  ],
  "cities/modern_desert_metropolis.webp": [
    "desert",
    585162,
    18150
  ],
  "cities/modern_desert_small.webp": [
    "desert",
    603312,
    17894
  ],
  "cities/modern_mountain_capital.webp": [
    "mountain",
    518148,
    18386
  ],
  "cities/modern_mountain_developed.webp": [
    "mountain",
    536534,
    16596
  ],
  "cities/modern_mountain_large.webp": [
    "mountain",
    553130,
    17018
  ],
  "cities/modern_mountain_metropolis.webp": [
    "mountain",
    570148,
    17778
  ],
  "cities/modern_mountain_small.webp": [
    "mountain",
    587926,
    15976
  ],
  "cities/modern_plains_capital.webp": [
    "plains",
    479646,
    18540
  ],
  "cities/modern_plains_developed.webp": [
    "plains",
    498186,
    16000
  ],
  "cities/modern_plains_large.webp": [
    "plains",
    514186,
    17232
  ],
  "cities/modern_plains_metropolis.webp": [
    "plains",
    531418,
    17630
  ],
  "cities/modern_plains_small.webp": [
    "plains",
    549048,
    15248
  ],
  "cities/modern_woodland_capital.webp": [
    "woodland",
    506482,
    17650
  ],
  "cities/modern_woodland_developed.webp": [
    "woodland",
    524132,
    16256
  ],
  "cities/modern_woodland_large.webp": [
    "woodland",
    540388,
    16904
  ],
  "cities/modern_woodland_metropolis.webp": [
    "woodland",
    557292,
    17664
  ],
  "cities/modern_woodland_small.webp": [
    "woodland",
    574956,
    16732
  ],
  "cities/renaissance_arctic_capital.webp": [
    "arctic",
    677006,
    20106
  ],
  "cities/renaissance_arctic_developed.webp": [
    "arctic",
    697112,
    20328
  ],
  "cities/renaissance_arctic_large.webp": [
    "arctic",
    717440,
    19920
  ],
  "cities/renaissance_arctic_metropolis.webp": [
    "arctic",
    737360,
    20380
  ],
  "cities/renaissance_arctic_small.webp": [
    "arctic",
    757740,
    19930
  ],
  "cities/renaissance_coastal_capital.webp": [
    "coastal",
    634866,
    20808
  ],
  "cities/renaissance_coastal_developed.webp": [
    "coastal",
    655674,
    17972
  ],
  "cities/renaissance_coastal_large.webp": [
    "coastal",
    673646,
    18314
  ],
  "cities/renaissance_coastal_metropolis.webp": [
    "coastal",
    691960,
    19370
  ],
  "cities/renaissance_coastal_small.webp": [
    "coastal",
    711330,
    16884
  ],
  "cities/renaissance_desert_capital.webp": [
    "desert",
    621206,
    20724
  ],
  "cities/renaissance_desert_developed.webp": [
    "desert",
    641930,
    17774
  ],
  "cities/renaissance_desert_large.webp": [
    "desert",
    659704,
    19102
  ],
  "cities/renaissance_desert_metropolis.webp": [
    "desert",
    678806,
    18800
  ],
  "cities/renaissance_desert_small.webp": [
    "desert",
    697606,
    16778
  ],
  "cities/renaissance_mountain_capital.webp": [
    "mountain",
    603902,
    18568
  ],
  "cities/renaissance_mountain_developed.webp": [
    "mountain",
    622470,
    17832
  ],
  "cities/renaissance_mountain_large.webp": [
    "mountain",
    640302,
    18086
  ],
  "cities/renaissance_mountain_metropolis.webp": [
    "mountain",
    658388,
    19408
  ],
  "cities/renaissance_mountain_small.webp": [
    "mountain",
    677796,
    16976
  ],
  "cities/renaissance_plains_capital.webp": [
    "plains",
    564296,
    17362
  ],
  "cities/renaissance_plains_developed.webp": [
    "plains",
    581658,
    15944
  ],
  "cities/renaissance_plains_large.webp": [
    "plains",
    597602,
    16888
  ],
  "cities/renaissance_plains_metropolis.webp": [
    "plains",
    614490,
    16922
  ],
  "cities/renaissance_plains_small.webp": [
    "plains",
    631412,
    15056
  ],
  "cities/renaissance_woodland_capital.webp": [
    "woodland",
    591688,
    17012
  ],
  "cities/renaissance_woodland_developed.webp": [
    "woodland",
    608700,
    16686
  ],
  "cities/renaissance_woodland_large.webp": [
    "woodland",
    625386,
    17378
  ],
  "cities/renaissance_woodland_metropolis.webp": [
    "woodland",
    642764,
    17842
  ],
  "cities/renaissance_woodland_small.webp": [
    "woodland",
    660606,
    15382
  ],
  "structures/advanced_extractor.webp": [
    "structures",
    0,
    5542
  ],
  "structures/agricultural_complex.webp": [
    "structures",
    5542,
    4930
  ],
  "structures/airfield.webp": [
    "structures",
    10472,
    5230
  ],
  "structures/factory.webp": [
    "structures",
    15702,
    5804
  ],
  "structures/farm.webp": [
    "structures",
    21506,
    5470
  ],
  "structures/fishing_dock.webp": [
    "structures",
    26976,
    5108
  ],
  "structures/fort.webp": [
    "structures",
    32084,
    5382
  ],
  "structures/fortress.webp": [
    "structures",
    37466,
    5682
  ],
  "structures/fusion_energy_complex.webp": [
    "structures",
    43148,
    4954
  ],
  "structures/harbor.webp": [
    "structures",
    48102,
    5138
  ],
  "structures/industrial_mine.webp": [
    "structures",
    53240,
    6792
  ],
  "structures/lumber_camp.webp": [
    "structures",
    60032,
    6220
  ],
  "structures/maglev_station.webp": [
    "structures",
    66252,
    5604
  ],
  "structures/military_base.webp": [
    "structures",
    71856,
    5256
  ],
  "structures/naval_base.webp": [
    "structures",
    77112,
    5128
  ],
  "structures/nuclear_facility.webp": [
    "structures",
    82240,
    5184
  ],
  "structures/offshore_port.webp": [
    "structures",
    87424,
    5572
  ],
  "structures/oil_well.webp": [
    "structures",
    92996,
    5642
  ],
  "structures/orbital_fabrication_complex.webp": [
    "structures",
    98638,
    5958
  ],
  "structures/plantation.webp": [
    "structures",
    104596,
    5326
  ],
  "structures/power_plant.webp": [
    "structures",
    109922,
    6230
  ],
  "structures/primitive_mine.webp": [
    "structures",
    116152,
    5172
  ],
  "structures/quantum_logistics_matrix.webp": [
    "structures",
    121324,
    5822
  ],
  "structures/quarry.webp": [
    "structures",
    127146,
    5900
  ],
  "structures/railway_station.webp": [
    "structures",
    133046,
    5030
  ],
  "structures/refinery.webp": [
    "structures",
    138076,
    5964
  ],
  "structures/sawmill.webp": [
    "structures",
    144040,
    6114
  ],
  "structures/trading_post.webp": [
    "structures",
    150154,
    5188
  ],
  "structures/transport_hub.webp": [
    "structures",
    155342,
    4776
  ],
  "structures/underground_mine.webp": [
    "structures",
    160118,
    5768
  ],
  "structures/workshop.webp": [
    "structures",
    165886,
    5328
  ],
  "towns/ancient_arctic_a.webp": [
    "arctic",
    777670,
    5612
  ],
  "towns/ancient_arctic_b.webp": [
    "arctic",
    783282,
    5176
  ],
  "towns/ancient_arctic_c.webp": [
    "arctic",
    788458,
    5058
  ],
  "towns/ancient_coastal_a.webp": [
    "coastal",
    728214,
    5636
  ],
  "towns/ancient_coastal_b.webp": [
    "coastal",
    733850,
    5986
  ],
  "towns/ancient_coastal_c.webp": [
    "coastal",
    739836,
    5312
  ],
  "towns/ancient_desert_a.webp": [
    "desert",
    714384,
    7192
  ],
  "towns/ancient_desert_b.webp": [
    "desert",
    721576,
    6142
  ],
  "towns/ancient_desert_c.webp": [
    "desert",
    727718,
    7346
  ],
  "towns/ancient_mountain_a.webp": [
    "mountain",
    694772,
    5928
  ],
  "towns/ancient_mountain_b.webp": [
    "mountain",
    700700,
    6032
  ],
  "towns/ancient_mountain_c.webp": [
    "mountain",
    706732,
    7022
  ],
  "towns/ancient_plains_a.webp": [
    "plains",
    646468,
    5862
  ],
  "towns/ancient_plains_b.webp": [
    "plains",
    652330,
    5304
  ],
  "towns/ancient_plains_c.webp": [
    "plains",
    657634,
    5576
  ],
  "towns/ancient_woodland_a.webp": [
    "woodland",
    675988,
    6732
  ],
  "towns/ancient_woodland_b.webp": [
    "woodland",
    682720,
    6742
  ],
  "towns/ancient_woodland_c.webp": [
    "woodland",
    689462,
    7006
  ],
  "towns/bronze_arctic_a.webp": [
    "arctic",
    793516,
    5508
  ],
  "towns/bronze_arctic_b.webp": [
    "arctic",
    799024,
    5694
  ],
  "towns/bronze_arctic_c.webp": [
    "arctic",
    804718,
    4912
  ],
  "towns/bronze_coastal_a.webp": [
    "coastal",
    745148,
    5600
  ],
  "towns/bronze_coastal_b.webp": [
    "coastal",
    750748,
    5824
  ],
  "towns/bronze_coastal_c.webp": [
    "coastal",
    756572,
    5746
  ],
  "towns/bronze_desert_a.webp": [
    "desert",
    735064,
    6790
  ],
  "towns/bronze_desert_b.webp": [
    "desert",
    741854,
    6488
  ],
  "towns/bronze_desert_c.webp": [
    "desert",
    748342,
    6888
  ],
  "towns/bronze_mountain_a.webp": [
    "mountain",
    713754,
    5996
  ],
  "towns/bronze_mountain_b.webp": [
    "mountain",
    719750,
    6126
  ],
  "towns/bronze_mountain_c.webp": [
    "mountain",
    725876,
    6346
  ],
  "towns/bronze_plains_a.webp": [
    "plains",
    663210,
    5926
  ],
  "towns/bronze_plains_b.webp": [
    "plains",
    669136,
    5348
  ],
  "towns/bronze_plains_c.webp": [
    "plains",
    674484,
    5276
  ],
  "towns/bronze_woodland_a.webp": [
    "woodland",
    696468,
    6830
  ],
  "towns/bronze_woodland_b.webp": [
    "woodland",
    703298,
    6714
  ],
  "towns/bronze_woodland_c.webp": [
    "woodland",
    710012,
    6314
  ],
  "towns/future_arctic_a.webp": [
    "arctic",
    809630,
    5292
  ],
  "towns/future_arctic_b.webp": [
    "arctic",
    814922,
    5182
  ],
  "towns/future_arctic_c.webp": [
    "arctic",
    820104,
    5108
  ],
  "towns/future_coastal_a.webp": [
    "coastal",
    762318,
    5180
  ],
  "towns/future_coastal_b.webp": [
    "coastal",
    767498,
    5232
  ],
  "towns/future_coastal_c.webp": [
    "coastal",
    772730,
    5292
  ],
  "towns/future_desert_a.webp": [
    "desert",
    755230,
    5998
  ],
  "towns/future_desert_b.webp": [
    "desert",
    761228,
    5762
  ],
  "towns/future_desert_c.webp": [
    "desert",
    766990,
    6870
  ],
  "towns/future_mountain_a.webp": [
    "mountain",
    732222,
    5870
  ],
  "towns/future_mountain_b.webp": [
    "mountain",
    738092,
    5860
  ],
  "towns/future_mountain_c.webp": [
    "mountain",
    743952,
    6202
  ],
  "towns/future_plains_a.webp": [
    "plains",
    679760,
    5468
  ],
  "towns/future_plains_b.webp": [
    "plains",
    685228,
    5390
  ],
  "towns/future_plains_c.webp": [
    "plains",
    690618,
    5314
  ],
  "towns/future_woodland_a.webp": [
    "woodland",
    716326,
    5872
  ],
  "towns/future_woodland_b.webp": [
    "woodland",
    722198,
    5706
  ],
  "towns/future_woodland_c.webp": [
    "woodland",
    727904,
    6526
  ],
  "towns/industrial_arctic_a.webp": [
    "arctic",
    825212,
    6878
  ],
  "towns/industrial_arctic_b.webp": [
    "arctic",
    832090,
    5774
  ],
  "towns/industrial_arctic_c.webp": [
    "arctic",
    837864,
    5912
  ],
  "towns/industrial_coastal_a.webp": [
    "coastal",
    778022,
    6500
  ],
  "towns/industrial_coastal_b.webp": [
    "coastal",
    784522,
    5764
  ],
  "towns/industrial_coastal_c.webp": [
    "coastal",
    790286,
    6066
  ],
  "towns/industrial_desert_a.webp": [
    "desert",
    773860,
    6662
  ],
  "towns/industrial_desert_b.webp": [
    "desert",
    780522,
    6022
  ],
  "towns/industrial_desert_c.webp": [
    "desert",
    786544,
    7400
  ],
  "towns/industrial_mountain_a.webp": [
    "mountain",
    750154,
    6072
  ],
  "towns/industrial_mountain_b.webp": [
    "mountain",
    756226,
    6228
  ],
  "towns/industrial_mountain_c.webp": [
    "mountain",
    762454,
    7416
  ],
  "towns/industrial_plains_a.webp": [
    "plains",
    695932,
    6058
  ],
  "towns/industrial_plains_b.webp": [
    "plains",
    701990,
    6188
  ],
  "towns/industrial_plains_c.webp": [
    "plains",
    708178,
    6914
  ],
  "towns/industrial_woodland_a.webp": [
    "woodland",
    734430,
    7350
  ],
  "towns/industrial_woodland_b.webp": [
    "woodland",
    741780,
    7210
  ],
  "towns/industrial_woodland_c.webp": [
    "woodland",
    748990,
    7064
  ],
  "towns/iron_arctic_a.webp": [
    "arctic",
    843776,
    5864
  ],
  "towns/iron_arctic_b.webp": [
    "arctic",
    849640,
    5694
  ],
  "towns/iron_arctic_c.webp": [
    "arctic",
    855334,
    5068
  ],
  "towns/iron_coastal_a.webp": [
    "coastal",
    796352,
    5752
  ],
  "towns/iron_coastal_b.webp": [
    "coastal",
    802104,
    5596
  ],
  "towns/iron_coastal_c.webp": [
    "coastal",
    807700,
    5646
  ],
  "towns/iron_desert_a.webp": [
    "desert",
    793944,
    5938
  ],
  "towns/iron_desert_b.webp": [
    "desert",
    799882,
    6988
  ],
  "towns/iron_desert_c.webp": [
    "desert",
    806870,
    6996
  ],
  "towns/iron_mountain_a.webp": [
    "mountain",
    769870,
    5852
  ],
  "towns/iron_mountain_b.webp": [
    "mountain",
    775722,
    5868
  ],
  "towns/iron_mountain_c.webp": [
    "mountain",
    781590,
    6194
  ],
  "towns/iron_plains_a.webp": [
    "plains",
    715092,
    5906
  ],
  "towns/iron_plains_b.webp": [
    "plains",
    720998,
    5686
  ],
  "towns/iron_plains_c.webp": [
    "plains",
    726684,
    5448
  ],
  "towns/iron_woodland_a.webp": [
    "woodland",
    756054,
    6406
  ],
  "towns/iron_woodland_b.webp": [
    "woodland",
    762460,
    6906
  ],
  "towns/iron_woodland_c.webp": [
    "woodland",
    769366,
    6278
  ],
  "towns/medieval_arctic_a.webp": [
    "arctic",
    860402,
    6286
  ],
  "towns/medieval_arctic_b.webp": [
    "arctic",
    866688,
    6274
  ],
  "towns/medieval_arctic_c.webp": [
    "arctic",
    872962,
    5084
  ],
  "towns/medieval_coastal_a.webp": [
    "coastal",
    813346,
    6012
  ],
  "towns/medieval_coastal_b.webp": [
    "coastal",
    819358,
    5734
  ],
  "towns/medieval_coastal_c.webp": [
    "coastal",
    825092,
    5928
  ],
  "towns/medieval_desert_a.webp": [
    "desert",
    813866,
    7562
  ],
  "towns/medieval_desert_b.webp": [
    "desert",
    821428,
    6972
  ],
  "towns/medieval_desert_c.webp": [
    "desert",
    828400,
    6856
  ],
  "towns/medieval_mountain_a.webp": [
    "mountain",
    787784,
    6084
  ],
  "towns/medieval_mountain_b.webp": [
    "mountain",
    793868,
    5994
  ],
  "towns/medieval_mountain_c.webp": [
    "mountain",
    799862,
    6390
  ],
  "towns/medieval_plains_a.webp": [
    "plains",
    732132,
    6514
  ],
  "towns/medieval_plains_b.webp": [
    "plains",
    738646,
    5516
  ],
  "towns/medieval_plains_c.webp": [
    "plains",
    744162,
    5662
  ],
  "towns/medieval_woodland_a.webp": [
    "woodland",
    775644,
    6934
  ],
  "towns/medieval_woodland_b.webp": [
    "woodland",
    782578,
    6758
  ],
  "towns/medieval_woodland_c.webp": [
    "woodland",
    789336,
    6574
  ],
  "towns/modern_arctic_a.webp": [
    "arctic",
    878046,
    5620
  ],
  "towns/modern_arctic_b.webp": [
    "arctic",
    883666,
    5368
  ],
  "towns/modern_arctic_c.webp": [
    "arctic",
    889034,
    5226
  ],
  "towns/modern_coastal_a.webp": [
    "coastal",
    831020,
    5032
  ],
  "towns/modern_coastal_b.webp": [
    "coastal",
    836052,
    5458
  ],
  "towns/modern_coastal_c.webp": [
    "coastal",
    841510,
    5212
  ],
  "towns/modern_desert_a.webp": [
    "desert",
    835256,
    5688
  ],
  "towns/modern_desert_b.webp": [
    "desert",
    840944,
    5788
  ],
  "towns/modern_desert_c.webp": [
    "desert",
    846732,
    7476
  ],
  "towns/modern_mountain_a.webp": [
    "mountain",
    806252,
    5980
  ],
  "towns/modern_mountain_b.webp": [
    "mountain",
    812232,
    6046
  ],
  "towns/modern_mountain_c.webp": [
    "mountain",
    818278,
    6586
  ],
  "towns/modern_plains_a.webp": [
    "plains",
    749824,
    5774
  ],
  "towns/modern_plains_b.webp": [
    "plains",
    755598,
    5718
  ],
  "towns/modern_plains_c.webp": [
    "plains",
    761316,
    5616
  ],
  "towns/modern_woodland_a.webp": [
    "woodland",
    795910,
    6270
  ],
  "towns/modern_woodland_b.webp": [
    "woodland",
    802180,
    6614
  ],
  "towns/modern_woodland_c.webp": [
    "woodland",
    808794,
    6854
  ],
  "towns/renaissance_arctic_a.webp": [
    "arctic",
    894260,
    6006
  ],
  "towns/renaissance_arctic_b.webp": [
    "arctic",
    900266,
    5436
  ],
  "towns/renaissance_arctic_c.webp": [
    "arctic",
    905702,
    5068
  ],
  "towns/renaissance_coastal_a.webp": [
    "coastal",
    846722,
    5926
  ],
  "towns/renaissance_coastal_b.webp": [
    "coastal",
    852648,
    5570
  ],
  "towns/renaissance_coastal_c.webp": [
    "coastal",
    858218,
    5532
  ],
  "towns/renaissance_desert_a.webp": [
    "desert",
    854208,
    6962
  ],
  "towns/renaissance_desert_b.webp": [
    "desert",
    861170,
    6180
  ],
  "towns/renaissance_desert_c.webp": [
    "desert",
    867350,
    6996
  ],
  "towns/renaissance_mountain_a.webp": [
    "mountain",
    824864,
    6028
  ],
  "towns/renaissance_mountain_b.webp": [
    "mountain",
    830892,
    5768
  ],
  "towns/renaissance_mountain_c.webp": [
    "mountain",
    836660,
    6596
  ],
  "towns/renaissance_plains_a.webp": [
    "plains",
    766932,
    6812
  ],
  "towns/renaissance_plains_b.webp": [
    "plains",
    773744,
    6432
  ],
  "towns/renaissance_plains_c.webp": [
    "plains",
    780176,
    5760
  ],
  "towns/renaissance_woodland_a.webp": [
    "woodland",
    815648,
    7098
  ],
  "towns/renaissance_woodland_b.webp": [
    "woodland",
    822746,
    6604
  ],
  "towns/renaissance_woodland_c.webp": [
    "woodland",
    829350,
    6694
  ]
});
const buffers = new Map(), urls = new Map();
export function isPhase8PackPath(path) {
  return typeof path==='string' && path.startsWith(PHASE8_PACK_ROOT) && Object.hasOwn(PHASE8_PACK_INDEX,path.slice(PHASE8_PACK_ROOT.length));
}
export function phase8SpriteURL(path) {
  if (!isPhase8PackPath(path)) return Promise.resolve(null);
  if (urls.has(path)) return urls.get(path);
  const [pack,offset,length]=PHASE8_PACK_INDEX[path.slice(PHASE8_PACK_ROOT.length)];
  if (!buffers.has(pack)) buffers.set(pack,Promise.resolve().then(()=>fetch(PHASE8_PACK_ROOT+pack+'.bin')).then(r=>{
    if(!r.ok)throw Error('Phase 8 pack unavailable: '+pack);return r.arrayBuffer();
  }).then(bytes=>{
    if(bytes.byteLength!==PHASE8_PACKS[pack].bytes)throw Error('Phase 8 pack length mismatch: '+pack);return bytes;
  }));
  const pending=buffers.get(pack).then(bytes=>{
    const view=new Uint8Array(bytes,offset,length);
    if(view[0]!==82||view[1]!==73||view[2]!==70||view[3]!==70||view[8]!==87||view[9]!==69||view[10]!==66||view[11]!==80)throw Error('Invalid sprite payload');
    return URL.createObjectURL(new Blob([view],{type:'image/webp'}));
  }).catch(()=>null);
  urls.set(path,pending);return pending;
}
