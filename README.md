# DOOM for the micro:bit V2

A DOOM-style first-person shooter for the **BBC micro:bit V2**, written in native C++.
It's a fixed-point raycaster drawn on the 5×5 LED grid, with zombies that hunt you and shoot back.

> This is not the full original DOOM. That needs megabytes of RAM plus the WAD data; the
> micro:bit V2 has 128 KB of RAM and 512 KB of flash. The enemy behaviour, damage numbers and
> random numbers are taken from id Software's released DOOM source (see [Credits](#credits)).

## Flash it (quickest)

1. Download **[`hex/MICROBIT_DOOM.hex`](hex/MICROBIT_DOOM.hex)**, or get it from the latest
   [release](../../releases/latest).
2. Plug in the micro:bit and drag the file onto the **MICROBIT** drive.
3. Wait for the yellow light to stop flashing. You'll see the skull and `DOOM  A:PLAY  B:ENDLESS  A+B:OFF`.

Micro:bit **V2 only**. A V1 doesn't have the touch logo, speaker or power-off support it uses.

## Use it in MakeCode

1. Open <https://makecode.microbit.org> and create a new project.
2. Click **Extensions** (in the toolbox, or the ⚙️ menu), paste `https://github.com/Me2329/doom`
   into the search box and pick **microdoom**.
3. From the new red **DOOM** category, drag **play DOOM** into **on start**. Don't put
   anything after it, because the game never ends.
4. **Download** and flash it as usual.

The simulator in the editor can't run the C++ game. It only scrolls a hint, so try it on a real
micro:bit.

## Controls

**Lobby**

| Button | Action |
|---|---|
| A | **Campaign**: 10 levels, then victory |
| B | **Endless**: random levels, harder every wave, until you die |
| A+B together | Power off. The micro:bit stays off until you press the **reset button** on the back |

**In game**

| Input | Action |
|---|---|
| A / B | Turn left / right (you walk forward when you're not turning) |
| Tap A+B | Fire |
| Hold A+B for 1 s | Back to the lobby (the top row fills up while you hold) |
| **Hold** the logo | **Zombie radar** (the game pauses while you look) |
| Tap the logo | Show HP and score |
| Nothing for 4 s | Autopilot plays for you |

**Reading the screen**
- Walls are dim and steady; nearer walls are brighter and taller.
- **Zombies are bright, pulsing columns.** A zombie **blinking fast** is aiming at you and fires
  about 0.3 s later: shoot it or get behind a wall.
- **A blinking top corner** means a zombie off-screen on that side can see you. It goes solid when
  that zombie is about to shoot. Turn that way!
- Killed zombies slump to the floor.
- The whole screen flashes when you're hit. Under 30 HP you hear a heartbeat.
- Kill every enemy to clear the level (+25 HP, +250 points). When only two are left, they come
  looking for you.
- At 0 HP: `YOU DIED`, your score, and back to the lobby.

**Zombie radar** (hold the logo)
- A map seen from above, turned so **up is the way you're facing**. Each pixel is 1.5 tiles.
- You're the **centre** pixel, walls are dim, **zombies blink**. A fast blink means it's aiming at you.
- Zombies too far away sit dimly on the edge, in their direction.

**Enemies** (stats from DOOM)
- **Zombieman**: 20 HP, one bullet per shot.
- **Shotgun sergeant**: 30 HP, three pellets per shot. Get behind a wall when one blinks.

Monsters find their way to you around walls, so none of them get stuck out of reach.

**Campaign levels**

| # | Name | Enemies |
|---|---|---|
| 1 | HANGAR | 3 zombies |
| 2 | CORRIDORS | 4 zombies |
| 3 | PILLARS | 4 zombies, 1 sergeant |
| 4 | TWIN HALLS | 5 zombies, 2 sergeants |
| 5 | MAZE | 3 zombies, 2 sergeants |
| 6 | COURTYARD | 4 zombies, 2 sergeants |
| 7 | CROSSFIRE | 5 zombies, 3 sergeants |
| 8 | RINGS | 4 zombies, 3 sergeants |
| 9 | FORTRESS | 5 zombies, 5 sergeants |
| 10 | CITADEL | 6 zombies, 5 sergeants |

Beat CITADEL for `YOU WIN!` (+1000 points).

**Endless**: each wave drops you into a random one of the 10 maps. Every wave brings more
enemies, more sergeants and tougher monsters. It shows `WAVE n` instead of `LVL n`.

## Build it yourself

You need the [Arm GNU Toolchain](https://developer.arm.com/downloads/-/gnu-rm) (`arm-none-eabi-gcc`),
CMake, Ninja, Python 3 and Git. Then, in PowerShell:

```powershell
.\build.ps1 -ArmGcc "C:\path\to\gcc-arm-none-eabi\bin"
```

The first run clones [microbit-v2-samples](https://github.com/lancaster-university/microbit-v2-samples)
next to this folder, and its build downloads the micro:bit runtime (CODAL). The result goes to
`hex/MICROBIT_DOOM.hex`. Add `-Flash D:\` to copy it straight onto the micro:bit.

Test the engine on a PC with any C++ compiler:

```
g++ -O2 -I. tools/host_test.cpp doom.cpp -o host_test
./host_test
```

## What's where

| Path | What it is |
|---|---|
| `doom.h`, `doom.cpp` | The engine: raycaster, player, enemy AI, pathfinding. Plain fixed-point C++, no floats, no heap |
| `levels.h` | The 10 maps, generated from `tools/levels.py` |
| `tools/levels.py` | Edit the maps here (`#` wall, `.` floor, `P` start, `Z` zombie, `S` sergeant), then run `python tools/levels.py`. It checks every map is fully reachable |
| `game.h`, `game.cpp` | Lobby, game loop, buttons, sound, display (micro:bit runtime) |
| `codal/main.cpp` | Entry point for the standalone build |
| `microdoom.cpp`, `microdoom.ts`, `pxt.json` | MakeCode extension wrapper |
| `build.ps1` | Standalone build script |
| `hex/MICROBIT_DOOM.hex` | Prebuilt firmware |
| `tools/host_test.cpp` | PC simulation of autopilot games |
| `original/` | The project as it was before this restructure (MakeCode TypeScript version, first C++ version in `original/cpp`, and the linuxdoom-1.10 reference source) |

## Credits

- Enemy AI, damage, pain chance and the random number table are adapted from id Software's
  **linuxdoom-1.10** source (`m_random.c`, `p_enemy.c`), released under the GNU GPL v2.
  The reference source is in `original/linuxdoom-1.10`.
- Built on the micro:bit **CODAL** runtime by Lancaster University.

## License

GNU General Public License v2. See [LICENSE](LICENSE).
