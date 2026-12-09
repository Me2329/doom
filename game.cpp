// micro:bit DOOM - lobby and game loop
//
// Lobby:  skull + "DOOM  A:PLAY  B:ENDLESS  A+B:OFF" scroll.
//         A   = campaign: 10 levels, then victory
//         B   = endless: random levels, waves keep getting harder until you die
//         A+B = power the micro:bit off; it stays off until you press the reset button.
//
// In game: A = turn left, B = turn right.
//          Tap A+B         = fire
//          Hold A+B 1 sec  = back to the lobby (the top row fills up while you hold)
//          No buttons for 4 s -> autopilot plays by itself.
//          Zombies are bright PULSING columns (walls are dim and steady); a fast-BLINKING
//          zombie is aiming at you - shoot it or get behind a wall. A blinking top corner
//          means a zombie off-screen on that side can see you. The whole screen flashes when
//          you're hit. 0 HP = game over. Dead zombies slump to the floor.
//          Hold the logo = radar (up = where you face, you = centre, zombies blink).
//          Tap the logo for HP + score.
//
// Built two ways:
//   - MakeCode extension (microdoom.cpp); pxt.h and uBit come from the MakeCode runtime.
//     MakeCode also builds a micro:bit V1 image, where this file compiles to nothing.
//   - standalone CODAL program (codal/main.cpp defines uBit; there is no pxt.h)
#if __has_include("pxt.h")
#include "pxt.h"
#if MICROBIT_CODAL
#define DOOM_V2 1
#endif
#else
#include "MicroBit.h"
extern MicroBit uBit;
#define DOOM_V2 1
#endif

#if DOOM_V2
#include "doom.h"
#include "game.h"

static const uint8_t BRIGHT[10] = {0, 4, 10, 20, 35, 55, 85, 125, 180, 255};
static const uint32_t LOBBY_HOLD_MS = 1000;

static const char *SKULL_PIX =
    "0,255,255,255,0\n"
    "255,0,255,0,255\n"
    "255,255,255,255,255\n"
    "0,255,0,255,0\n"
    "0,255,255,255,0\n";

static uint32_t now() { return (uint32_t)uBit.systemTime(); }

static void beep(int freq, int ms) {
    uBit.audio.virtualOutputPin.setAnalogPeriodUs(1000000 / freq);
    uBit.audio.virtualOutputPin.setAnalogValue(512);
    uBit.sleep(ms);
    uBit.audio.virtualOutputPin.setAnalogValue(0);
}

static void waitForRelease() {
    while (uBit.buttonA.isPressed() || uBit.buttonB.isPressed() || uBit.logo.isPressed())
        uBit.sleep(20);
}

static const int LOBBY_OFF = 0;
static const int LOBBY_CAMPAIGN = 1;
static const int LOBBY_ENDLESS = 2;
static const char LOBBY_TEXT[] = "DOOM  A:PLAY  B:ENDLESS  A+B:OFF";

// Returns LOBBY_CAMPAIGN (A), LOBBY_ENDLESS (B) or LOBBY_OFF (A+B together).
static int lobby() {
    static MicroBitImage skull(SKULL_PIX);
    uBit.display.setDisplayMode(DISPLAY_MODE_BLACK_AND_WHITE);
    waitForRelease();

    for (int phase = 0;; phase ^= 1) {
        uint32_t duration;
        if (phase == 0) {
            uBit.display.print(skull);
            duration = 1500;
        } else {
            uBit.display.scrollAsync(LOBBY_TEXT, 70);
            duration = (sizeof(LOBBY_TEXT) - 1) * 6 * 70 + 600;  // 6 columns per letter
        }

        for (uint32_t t0 = now(); now() - t0 < duration;) {
            bool a = uBit.buttonA.isPressed(), b = uBit.buttonB.isPressed();
            if (a || b) {
                uBit.display.stopAnimation();
                // Nobody presses two buttons in the same millisecond: give the other thumb
                // a quarter second to join before deciding it was A or B alone.
                for (uint32_t t1 = now(); !(a && b) && now() - t1 < 250;) {
                    uBit.sleep(10);
                    bool na = uBit.buttonA.isPressed(), nb = uBit.buttonB.isPressed();
                    if (!na && !nb) break;  // released: it was a single tap
                    a = a || na;
                    b = b || nb;
                }
                if (a && b) return LOBBY_OFF;
                if (a) { beep(660, 60); beep(990, 90); return LOBBY_CAMPAIGN; }
                beep(330, 60); beep(250, 60); beep(990, 120);
                return LOBBY_ENDLESS;
            }
            uBit.sleep(20);
        }
        uBit.display.stopAnimation();
    }
}

static void blit(const DoomState &s) {
    for (int y = 0; y < DOOM_VIEW; ++y)
        for (int x = 0; x < DOOM_VIEW; ++x)
            uBit.display.image.setPixelValue(x, y, BRIGHT[s.led[y][x]]);
}

static void scrollText(ManagedString text) {
    uBit.display.setDisplayMode(DISPLAY_MODE_BLACK_AND_WHITE);
    uBit.display.scroll(text);
    uBit.display.setDisplayMode(DISPLAY_MODE_GREYSCALE);
}

static void deathScreen(const DoomState &s) {
    for (int i = 0; i < 3; ++i) {  // screen bleeds out
        for (int y = 0; y < DOOM_VIEW; ++y)
            for (int x = 0; x < DOOM_VIEW; ++x)
                uBit.display.image.setPixelValue(x, y, (i & 1) ? 0 : 255);
        beep(160 - i * 40, 120);
    }
    beep(70, 400);
    scrollText(ManagedString("YOU DIED  SCORE ") + ManagedString((int)s.score) +
               ManagedString(s.mode == DOOM_MODE_ENDLESS ? "  WAVE " : "  LVL ") +
               ManagedString((int)s.level));
}

static void victoryScreen(const DoomState &s) {
    static const int TUNE[] = {523, 659, 784, 1047, 784, 1047};
    for (int i = 0; i < 6; ++i) {  // fireworks
        for (int y = 0; y < DOOM_VIEW; ++y)
            for (int x = 0; x < DOOM_VIEW; ++x)
                uBit.display.image.setPixelValue(x, y, ((x + y + i) & 1) ? 255 : 0);
        beep(TUNE[i], i == 5 ? 400 : 140);
    }
    scrollText(ManagedString("YOU WIN!  SCORE ") + ManagedString((int)s.score) +
               ManagedString("  KILLS ") + ManagedString((int)s.kills));
}

// "LVL 3 PILLARS" or "WAVE 7 MAZE"
static void showLevelTitle(const DoomState &s) {
    scrollText(ManagedString(s.mode == DOOM_MODE_ENDLESS ? "WAVE " : "LVL ") +
               ManagedString((int)s.level) + ManagedString(" ") +
               ManagedString(doom_level_name(&s)));
}

// Runs one game; returns when the player dies, wins, or holds A+B to go back to the lobby.
static void playGame(uint8_t mode) {
    static DoomState s;
    doom_init(&s, (uint8_t)(uBit.systemTime() & 0xFF), mode);
    waitForRelease();  // the press that started the game must not turn the player
    showLevelTitle(s);
    uBit.display.setDisplayMode(DISPLAY_MODE_GREYSCALE);

    uint32_t lastInput = 0;
    uint32_t abSince = 0;  // when the current A+B press started (0 = not held)

    while (true) {
        bool a = uBit.buttonA.isPressed();
        bool b = uBit.buttonB.isPressed();
        bool ab = a && b;
        if (a || b) lastInput = now();

        DoomInput in;
        in.manual = lastInput != 0 && now() - lastInput < 4000;
        in.fire = ab && abSince == 0;  // tap A+B = one shot per press
        in.turnLeft = a && !b;
        in.turnRight = b && !a;
        if (ab && abSince == 0) abSince = now() | 1;
        if (!ab) abSince = 0;

        doom_update(&s, &in);
        blit(s);

        if (s.firing) beep(880, 12);
        if (s.killed) { beep(300, 40); beep(120, 90); }
        else if (s.hit) beep(240, 35);
        if (s.enemyFired) beep(1400, 10);
        if (s.hurt) beep(90, 70);
        if (s.alert) { beep(500, 30); beep(750, 30); }
        if (s.health > 0 && s.health < 30 && (s.tick % 12) == 0) beep(60, 40);  // heartbeat

        if (s.dead) {
            deathScreen(s);
            return;
        }
        if (s.won) {
            victoryScreen(s);
            return;
        }
        if (s.levelUp) {
            beep(523, 70); beep(659, 70); beep(784, 120);
            showLevelTitle(s);
            abSince = 0;  // a hold that started before the title scroll doesn't count
        }

        // Hold A+B: the top row fills up, at 1 s we leave for the lobby.
        if (abSince) {
            uint32_t held = now() - abSince;
            if (held >= LOBBY_HOLD_MS) {
                beep(440, 80);
                beep(220, 120);
                return;
            }
            int lit = (int)(held * 6 / LOBBY_HOLD_MS);  // 0..5
            for (int x = 0; x < DOOM_VIEW; ++x)
                uBit.display.image.setPixelValue(x, 0, x < lit ? 255 : 0);
        }

        // Logo: hold = radar (game paused while you look), quick tap = HP + score.
        if (uBit.logo.isPressed()) {
            static uint8_t radar[DOOM_VIEW][DOOM_VIEW];
            uint32_t t0 = now();
            int frame = 0;
            beep(1200, 8);
            while (uBit.logo.isPressed()) {
                doom_radar(&s, radar, frame++);
                for (int y = 0; y < DOOM_VIEW; ++y)
                    for (int x = 0; x < DOOM_VIEW; ++x)
                        uBit.display.image.setPixelValue(x, y, BRIGHT[radar[y][x]]);
                uBit.sleep(80);
            }
            if (now() - t0 < 350)
                scrollText(ManagedString("HP ") + ManagedString((int)s.health) +
                           ManagedString(" SC ") + ManagedString((int)s.score));
        }

        uBit.sleep(in.manual ? 90 : 140);
    }
}

static void powerOff() {
    uBit.display.setDisplayMode(DISPLAY_MODE_BLACK_AND_WHITE);
    beep(440, 80);
    beep(330, 80);
    beep(220, 160);
    uBit.display.scroll("BYE");
    uBit.display.clear();
    uBit.sleep(100);
    uBit.power.off();  // STANDBY: only the reset button brings it back (restarts the program)
    while (true) uBit.sleep(1000);
}

void doom_game_main() {
    while (true) {
        int choice = lobby();
        if (choice == LOBBY_OFF) powerOff();
        playGame(choice == LOBBY_ENDLESS ? DOOM_MODE_ENDLESS : DOOM_MODE_CAMPAIGN);
    }
}
#endif  // DOOM_V2
