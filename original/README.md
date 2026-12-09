# MicroDOOM — MakeCode Extension & 3D Raycasting Engine for BBC micro:bit V2

> Open this page at [https://me2329.github.io/doom/](https://me2329.github.io/doom/)

A complete **3D DDA Raycasting DOOM Engine** built specifically as a **MakeCode (`pxt-microbit`) extension** for the **BBC micro:bit V2**.

## Features
* **128x64 Monochrome Framebuffer (`framebuffer.ts`)**: 1024-byte page-aligned buffer with 4x4 Bayer ordered dithering, Bresenham line/rect primitives, 5x7 bitmap font renderer, and automatic 5x5 LED matrix brightness downsampling.
* **Built-in SSD1306 I2C OLED Driver (`oled_ssd1306.ts`)**: Zero-dependency hardware I2C driver (`0x3C`) alongside automatic 5x5 LED matrix fallback.
* **DDA 3D Raycaster & Z-Buffered Sprites (`raycaster.ts`)**: Precomputed 1024-step fixed-point trig tables (`math_lut.ts`), textured wall slices, sliding keycard doors, floor/ceiling stippling, and depth-sorted sprite projection.
* **4 Weapons & 4 Enemy Archetypes (`entities.ts`, `sprites.ts`)**: Pistol, Combat Shotgun (5-pellet spread), Plasma Rifle, and Chainsaw against Imps, Pinky Demons, Cacodemons, and Barons of Hell.
* **3 Multi-Room Levels + Toggleable Automap (`levels.ts`, `hud_automap.ts`)**: `E1M1 Hangar`, `E1M2 Reactor`, and `E1M3 Citadel` with fog-of-war automap and classic status bar.
* **Custom MakeCode Blocks (`doom_blocks.ts`)**: Exposes the `MicroDOOM` toolbox category in MakeCode Blocks and JavaScript/TypeScript.

## Controls (Default `TiltHybrid` Mode)
* **Tilt Left / Right**: Steer camera
* **Hold Button A**: Move forward
* **Hold Button B**: Move backward
* **Press A + B together**: Fire active weapon / Start / Confirm
* **Touch Pin P0 / P2**: Strafe left / right (touch **P0 + P2** together to toggle the Automap)
* **Touch Pin P1**: Cycle weapon (`Pistol` -> `Shotgun` -> `Plasma` -> `Chainsaw`)

## Use as a MakeCode Extension
1. Open [https://makecode.microbit.org/](https://makecode.microbit.org/)
2. Create a **New Project** (or import this repository via **Import** -> **Import File / URL**)
3. To add as an extension in another project: open **Extensions** under the gearwheel menu and import **`https://github.com/me2329/doom`**

#### Metadata (used for search, rendering)
* for PXT/microbit
<script src="https://makecode.com/gh-pages-embed.js"></script><script>makeCodeRender("{{ site.makecode.home_url }}", "{{ site.github.owner_name }}/{{ site.github.repository_name }}");</script>
