// Campaign-start infrastructure and defensive forces. Existing Ancient charter is unchanged.
export const ERA_START_PROFILES = Object.freeze({
  bronze: { capitalLevel:3, regionalLevel:2, capital:['granary','market','smithy','workshop','harbor'], regional:['granary','market'], roads:1, garrison:'spearmen', stocks:{bronze:8} },
  iron: { capitalLevel:4, regionalLevel:3, capital:['granary','market','armory','stone_walls','library','harbor'], regional:['granary','market','palisade'], roads:1, garrison:'swordsmen', stocks:{bronze:6,iron:12} },
  medieval: { capitalLevel:4, regionalLevel:3, capital:['mill','guild_hall','castle','monastery','proving_grounds','harbor'], regional:['mill','market','stone_walls'], roads:1, garrison:'men_at_arms', stocks:{bronze:4,iron:12,horses:8} },
  renaissance: { capitalLevel:5, regionalLevel:3, capital:['mill','guild_hall','star_fort','university','printing_house','armory','harbor'], regional:['mill','market','stone_walls'], roads:1, garrison:'musketeers', stocks:{iron:12,horses:8,saltpetre:12} },
  industrial: { capitalLevel:5, regionalLevel:4, capital:['factory','market','war_foundry','war_college','fortified_line','hospital','harbor'], regional:['granary','market','factory'], roads:2, garrison:'rifle_division', techs:['telegraph'], stocks:{iron:20,coal:20,oil:20,saltpetre:6,horses:5} },
  modern: { capitalLevel:5, regionalLevel:4, capital:['factory','research_lab','power_grid','radar_station','stock_exchange','hospital','harbor'], regional:['granary','market','factory','power_grid'], roads:2, garrison:'motorised_infantry', stocks:{iron:25,coal:24,oil:30,uranium:8} },
  future: { capitalLevel:5, regionalLevel:4, capital:['nanoforge','fusion_reactor','research_lab','quantum_vault','gene_clinic','radar_station','harbor','launch_complex'], regional:['granary','market','factory','power_grid'], roads:2, garrison:'powered_armour', stocks:{iron:25,coal:24,oil:25,uranium:8,helium3:20} },
});
