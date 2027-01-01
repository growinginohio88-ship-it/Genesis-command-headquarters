# Everyday-item supplement — reviewed pilot

User request: include everyday items in the mini non-plant classifier.

Real-photo intake run: 53076928022. Sources retain explicit CC0 or CC-BY 1.0/2.0/2.5/3.0/4.0 per-file license URLs and photographer attribution, including attributed original-source claims. No share-alike, noncommercial or unlicensed files are admitted by this intake. This records source metadata; release rights review remains separate.

Visual review: 62 candidates on six contact sheets; 30 accepted and 32 conservatively excluded. Accepted examples include a mouse control panel, phone keypads/broken phone, desk items, bottles, cutlery, scissors, screwdrivers, a tape measure, chairs, a bag, footwear, socks, door handles, brick/stone surfaces, gravel and a coin. Rejected examples include graphics/renders, botanical scenes/specimens, and animal/person-dominated or ambiguous subjects. Fine-grained source category labels remain intake strata; only binary non-plant content was reviewed.

The exact decisions are in training/everyday_item_visual_review.json. Photographers keep their assigned split, and all variants from a source stay grouped. Test photos are embedded but never fitted or used to set the threshold.

The supplement reuses the ongoing screen/plant feature job 53075244045, adds features for the accepted real photos, and trains a new mini candidate with capped weighting for small everyday-item strata. This avoids letting the larger animal corpus overwhelm the small real-object batch. It reports validation B botanical false rejection and non-plant rejection by source stratum.

This is a small pilot, with limited category and independent test coverage. No broad real-world accuracy claim, new APK, model installation or production approval is implied. Some requested intake categories still have no usable real examples. Existing synthetic keyboard/screen examples remain marked synthetic.
