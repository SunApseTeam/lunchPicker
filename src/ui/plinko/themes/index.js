// The map themes a viewer can pick from. They change how the scene looks, and most bring gimmicks of
// their own to the board (see domain/gimmicks.js); otherwise the balls move the same on all.
//
// A theme is { id, name, icon } plus:
//   glow, pegShadow, dropLine, poke   colours for knocks, peg shadows, the drop line, click puffs
//   wood { fill, ink }                the slot floor rail, dividers and lids
//   wall { dark, base, light, outline, shadow }   the side walls
//   tile(ctx, rnd, wrapped, size)     paints one seamless tile of ground
//   weather(ctx, env)                 what moves over the ground (see ground.js)
//   peg / bumper / wallTexture / wallBump   how those are drawn
//   features                          optional: the gimmicks this map has beside the ones all have
import { beach } from './beach.js';
import { canyon } from './canyon.js';
import { factory } from './factory.js';
import { kitchen } from './kitchen.js';
import { meadow } from './meadow.js';
import { night } from './night.js';
import { park } from './park.js';
import { snowfield } from './snow.js';

export const THEMES = [meadow, beach, snowfield, night, canyon, kitchen, park, factory];

export const themeById = (id) => THEMES.find((t) => t.id === id) ?? meadow;

// Every map has the mushroom that makes two members trade places.
export const featuresOf = (id) => ['swap', ...(themeById(id).features ?? [])];
