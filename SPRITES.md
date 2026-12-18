# Replacing the character sprites

The player character is fully data-driven. Everything lives in one folder:

```
public/assets/sprites/player/
  player.png    the spritesheet (equal-sized frames in a grid)
  player.json   frame size, anchor point, scale and animation definitions
```

You don't need to change any code.

The second hero, the Cursed King, works the same way in `public/assets/sprites/king/`
(`king.png` + `king.json`, `"key": "king"`). He uses the same animation names: `cast_red` is
Cleave, `cast_blue` is Slice and `cast_purple` is Demon Shrine. His skill effects are separate images:
`sprites/fx/slash_arc.png`, `slice.png`, `cut.png`, `shrine.png` and the icons `ui/icon_cleave.png`,
`icon_slice.png`, `icon_shrine.png`.

## 1. Draw your sheet
- All frames must be the **same size**. The default is 24×24 px, but any size works.
- Put the frames in a grid. Frames are numbered **row by row, left to right, starting at 0**.
  For example, with 8 columns, frame 9 is the second frame of the second row.
- Use a transparent background (PNG with alpha).
- Pixel art is rendered with nearest-neighbour scaling, so it stays crisp.
- Draw the character facing **down** for the casts, hurt, death and victory animations, which the game shows whatever way the player is facing. Walk and idle animations need all four directions.

## 2. Edit `player.json`
```json
{
  "custom": true,
  "key": "player",
  "image": "player.png",
  "frameWidth": 24,
  "frameHeight": 24,
  "origin": [0.5, 0.72],
  "scale": 1,
  "animations": {
    "idle_down":   { "frames": [0, 1, 2, 3], "frameRate": 5,  "repeat": -1 },
    "walk_left":   { "frames": [24, 25, 26, 27], "frameRate": 10, "repeat": -1 },
    "cast_purple": { "frames": [36, 37, 38, 39], "frameRate": 6.5, "repeat": 0 }
  }
}
```

| Field | Meaning |
|---|---|
| `custom` | **Set this to `true`.** `npm run assets` then never overwrites your files. |
| `frameWidth` / `frameHeight` | Size of one frame in pixels. |
| `origin` | Anchor point as a fraction of the frame: `[0.5, 0.72]` = horizontal centre, a little below the middle. The anchor sits on the corridor centre line, so put it roughly at the character's waist or feet. |
| `scale` | Display scale. The maze corridors are 16 px wide, so a character about 16–24 px tall looks right. For a 48×48 sheet, use `0.5`. |
| `animations` | Name → `frames` (frame indices), `frameRate` (frames per second), `repeat` (`-1` = loop, `0` = play once). |

### Required animation names
| Name | Used when | Loop |
|---|---|---|
| `idle_down`, `idle_up`, `idle_left`, `idle_right` | standing still | yes |
| `walk_down`, `walk_up`, `walk_left`, `walk_right` | moving | yes |
| `cast_red` | casting RED (locked for about 0.22 s) | no |
| `cast_blue` | casting BLUE (about 0.25 s) | no |
| `cast_purple` | PURPLE charge (0.7 s; about 4 frames at 6.5 fps fits) | no |
| `hurt` | taking damage | no |
| `death` | losing the last life | no |
| `victory` | level clear and the victory screen | yes |

Every name must exist. A name can reuse another animation's frames: for example, if you don't want a separate up-idle, set `idle_up` to the first frame of `walk_up`.

## 3. Check it
```bash
npm run dev
```
Your character shows up in the menu, in the game and on the result screens.
Then run `npm run build` to ship it, and `npx cap sync android` if you use the Android app.

## Other sprites
Curses, items, effects and UI are listed in `public/assets/manifest.json`, with the same `frameWidth/frameHeight/anims` format.
You can replace those PNGs the same way.
Note that `npm run assets` regenerates everything **except** a player sheet marked `"custom": true`, so back up any other sprites you change, or stop running the generator.

The original art comes from `tools/generate-assets.mjs`. Each sprite is drawn in code there (look for `sorcerer()`, `lesser()`, `boss()`…), so you can also tweak the palettes or shapes and regenerate.
