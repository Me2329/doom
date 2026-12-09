// MakeCode glue: exposes the C++ game to blocks / JavaScript.
#include "pxt.h"
#include "game.h"

namespace microdoom {

/**
 * Start DOOM: lobby (A = campaign, B = endless, A+B = power off) then the game. This block never
 * finishes, so put it in "on start" with nothing after it. Needs a micro:bit V2;
 * the simulator can't run it.
 */
//% blockId=microdoom_play block="play DOOM"
void play() {
#if MICROBIT_CODAL
    doom_game_main();
#else
    while (true) uBit.display.scroll("DOOM NEEDS MICRO:BIT V2");
#endif
}

}  // namespace microdoom
