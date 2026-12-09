// Standalone CODAL entry point (used by build.ps1, not by MakeCode).
#include "MicroBit.h"
#include "game.h"

MicroBit uBit;

int main() {
    uBit.init();
    doom_game_main();
}
