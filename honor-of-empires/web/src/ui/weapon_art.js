/** Painted launch sites, missiles, drones and air defence for the map (ART-WO-031): assets/map_sprites/weapons and /defence. */
import { spriteFile } from './map_sprites.js';

/** The picture, or null while it loads (then the caller draws its simple stand-in). name: 'weapons/icbm', 'defence/flak_gun'… */
export const weaponArt = name => typeof Image === 'undefined' ? null : spriteFile(`./src/assets/map_sprites/${name}.webp`);
/** Ask for the pictures of flying weapons before the first shot needs them. */
export const warmWeapons = () => { for (const n of ['rocket', 'tactical', 'cruise', 'medium', 'icbm', 'drone_loitering', 'drone_armed', 'drone_swarm', 'drone_hunter']) weaponArt(`weapons/${n}`); };
