// micro:bit V2 DOOM - CODAL entry point
//
// Lobby:  skull + "DOOM  A:PLAY  B:EXIT" scroll.
//         A = start a new game
//         B = power the micro:bit off; it stays off until you press the reset button on the back.
//
// In game: A = turn left, B = turn right, A+B = fire.
//          No buttons for 4 s -> autopilot plays by itself.
//          Enemies are the brightest columns; a BLINKING enemy is aiming at you - shoot it or
//          get behind a wall. The whole screen flashes when you're hit. 0 HP = game over.
//          Tap the logo for HP + score, hold it 1.5 s to go back to the lobby.
#include "MicroBit.h"
#include "doom.h"

MicroBit uBit;

static const uint8_t BRIGHT[10] = {0, 4, 10, 20, 35, 55, 85, 125, 180, 255};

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

enum LobbyChoice { LOBBY_PLAY, LOBBY_EXIT };

static LobbyChoice lobby() {
    static MicroBitImage skull(SKULL_PIX);
    uBit.display.setDisplayMode(DISPLAY_MODE_BLACK_AND_WHITE);
    waitForRelease();

    for (int phase = 0;; phase ^= 1) {
        uint32_t duration;
        if (phase == 0) {
            uBit.display.print(skull);
            duration = 1500;
        } else {
            uBit.display.scrollAsync("DOOM  A:PLAY  B:EXIT", 70);
            duration = 9000;  // ~20 chars * 6 columns * 70 ms, plus margin
        }

        for (uint32_t t0 = now(); now() - t0 < duration;) {
            if (uBit.buttonA.isPressed()) {
                uBit.display.stopAnimation();
                beep(660, 60);
                beep(990, 90);
                return LOBBY_PLAY;
            }
            if (uBit.buttonB.isPressed()) {
                uBit.display.stopAnimation();
                return LOBBY_EXIT;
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
               ManagedString("  LVL ") + ManagedString((int)s.level));
}

// Runs one game; returns when the player dies or holds the logo to go back to the lobby.
static void playGame() {
    static DoomState s;
    doom_init(&s, (uint8_t)(uBit.systemTime() & 0xFF));
    waitForRelease();  // the A press that started the game must not turn the player
    uBit.display.setDisplayMode(DISPLAY_MODE_GREYSCALE);

    uint32_t lastInput = 0;
    bool firedLast = false;

    while (true) {
        bool a = uBit.buttonA.isPressed();
        bool b = uBit.buttonB.isPressed();
        if (a || b) lastInput = now();

        DoomInput in;
        in.manual = lastInput != 0 && now() - lastInput < 4000;
        in.fire = a && b && !firedLast;  // one shot per A+B press
        in.turnLeft = a && !b;
        in.turnRight = b && !a;
        firedLast = a && b;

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
        if (s.levelUp) {
            beep(523, 70); beep(659, 70); beep(784, 120);
            scrollText(ManagedString("LVL ") + ManagedString((int)s.level));
        }

        if (uBit.logo.isPressed()) {
            uint32_t t0 = now();
            while (uBit.logo.isPressed() && now() - t0 < 1500) uBit.sleep(20);
            if (now() - t0 >= 1500) {
                beep(440, 80);
                beep(220, 120);
                return;  // back to lobby
            }
            scrollText(ManagedString("HP ") + ManagedString((int)s.health) + ManagedString(" SC ") +
                       ManagedString((int)s.score));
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
    uBit.power.off();  // STANDBY: only the reset button brings it back (restarts at main())
    while (true) uBit.sleep(1000);
}

int main() {
    uBit.init();
    while (true) {
        if (lobby() == LOBBY_EXIT) powerOff();
        playGame();
    }
}
