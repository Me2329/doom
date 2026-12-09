// micro:bit DOOM - lobby and game loop (needs a micro:bit V2 / CODAL runtime)
#pragma once

// Runs forever: lobby -> game -> lobby ...
// Lobby B powers the micro:bit off (reset button wakes it), so this never returns.
void doom_game_main();
