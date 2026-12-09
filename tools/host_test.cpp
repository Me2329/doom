// PC test of the engine (from the repo root): g++ -O2 -I. tools/host_test.cpp doom.cpp -o host_test
// Runs autopilot games with different seeds and prints how they went.
#include <stdio.h>
#include <string.h>
#include "doom.h"

static char shade(uint8_t b) { return b == 0 ? '.' : b <= 3 ? ':' : b <= 6 ? '*' : '#'; }

// every open cell must be reachable from the start
static int unreachable(const DoomState &s) {
    uint8_t seen[DOOM_MAP_H][DOOM_MAP_W];
    memset(seen, 0, sizeof seen);
    int qx[256], qy[256], h = 0, t = 0;
    qx[t] = s.x >> 16; qy[t++] = s.y >> 16; seen[s.y >> 16][s.x >> 16] = 1;
    while (h < t) {
        int x = qx[h], y = qy[h++];
        const int d[4][2] = {{1,0},{-1,0},{0,1},{0,-1}};
        for (auto &v : d) {
            int nx = x + v[0], ny = y + v[1];
            if (!s.map[ny][nx] && !seen[ny][nx]) { seen[ny][nx] = 1; qx[t] = nx; qy[t++] = ny; }
        }
    }
    int bad = 0;
    for (int y = 0; y < DOOM_MAP_H; ++y)
        for (int x = 0; x < DOOM_MAP_W; ++x) bad += !s.map[y][x] && !seen[y][x];
    return bad;
}

static int radar_checks(DoomState &s) {
    // Player at (1.5,1.5) facing east (angle 0): forward = +x, right = +y.
    doom_init(&s, 0, DOOM_MODE_CAMPAIGN);
    s.angle = 0;
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) s.enemies[i].alive = 0;
    const int32_t ONE = 65536;
    struct { int32_t x, y; int px, py; const char *what; } cases[] = {
        {ONE * 7 / 2, ONE * 3 / 2, 2, 1, "2 tiles ahead"},
        {ONE * 3 / 2, ONE * 9 / 2, 4, 2, "3 tiles right"},
        {ONE * 3 / 2, -ONE * 3 / 2, 0, 2, "3 tiles left"},
        {-ONE * 15 / 2, ONE * 3 / 2, 2, 4, "9 tiles behind (clamped to edge)"},
    };
    int fails = 0;
    uint8_t out[DOOM_VIEW][DOOM_VIEW];
    for (auto &c : cases) {
        DoomEnemy &e = s.enemies[0];
        e.alive = 1; e.windup = 0; e.x = c.x; e.y = c.y;
        doom_radar(&s, out, 2);  // frame 2: blink "on" phase
        bool ok = out[c.py][c.px] >= 4;
        printf("radar %-34s -> pixel (%d,%d) = %d %s\n", c.what, c.px, c.py, out[c.py][c.px], ok ? "ok" : "FAIL");
        fails += !ok;
    }
    printf("radar view (zombie 2 tiles ahead):\n");
    s.enemies[0].x = ONE * 7 / 2; s.enemies[0].y = ONE * 3 / 2;
    doom_radar(&s, out, 2);
    for (int r = 0; r < 5; ++r) {
        printf("   ");
        for (int c = 0; c < 5; ++c) printf("%c ", shade(out[r][c]));
        printf("\n");
    }
    return fails;
}

int main() {
    static DoomState s;
    DoomInput none = {false, false, false, false};
    int fails = radar_checks(s);
    doom_init(&s, 0, DOOM_MODE_CAMPAIGN);
    printf("unreachable open cells: %d\n", unreachable(s));

    // count off-screen warnings and death animations during one game
    int warnings = 0, dyingFrames = 0;
    {
        static DoomState t;
        doom_init(&t, 7, DOOM_MODE_CAMPAIGN);
        for (int i = 0; i < 3000 && !t.dead; ++i) {
            doom_update(&t, &none);
            warnings += (t.led[0][0] == 9 || t.led[0][4] == 9);
            for (int k = 0; k < DOOM_MAX_ENEMIES; ++k) dyingFrames += t.enemies[k].dying > 0;
        }
        printf("ticks with off-screen warning lit: %d, dying-animation ticks: %d\n", warnings, dyingFrames);
    }

    // Plays one autopilot game. god = player can't die (checks every level can be finished).
    // gap = longest stretch of ticks without a kill or a new level ("stuck" detector).
    struct Result { int ticks, level, kills, gap; bool won, dead; };
    auto play = [&](uint8_t seed, uint8_t mode, bool god, int maxTicks) {
        static DoomState g;
        doom_init(&g, seed, mode);
        Result r = {0, 0, 0, 0, false, false};
        int last = 0;
        for (r.ticks = 0; r.ticks < maxTicks && !g.dead && !g.won; ++r.ticks) {
            doom_update(&g, &none);
            if (god) g.health = 100;
            if (g.killed || g.levelUp) last = r.ticks;
            if (r.ticks - last > r.gap) r.gap = r.ticks - last;
        }
        r.level = g.level; r.kills = g.kills; r.won = g.won; r.dead = g.dead;
        return r;
    };

    int stuck = 0, notWon = 0, worstGap = 0;
    for (int seed = 0; seed < 256; seed += 8) {
        Result r = play((uint8_t)seed, DOOM_MODE_CAMPAIGN, true, 60000);
        if (r.gap > worstGap) worstGap = r.gap;
        if (r.gap > 3000) { stuck++; printf("  STUCK: campaign seed %d level %d gap %d\n", seed, r.level, r.gap); }
        if (!r.won) { notWon++; printf("  campaign seed %d did not finish (level %d)\n", seed, r.level); }
    }
    printf("campaign, can't-die autopilot, 32 seeds: finished all %d levels in %d, stuck %d, longest gap %d ticks\n",
           doom_num_levels(), 32 - notWon, stuck, worstGap);

    printf("\ncampaign, normal autopilot:\nseed  ticks  level  kills  result\n");
    for (int seed = 0; seed < 256; seed += 32) {
        Result r = play((uint8_t)seed, DOOM_MODE_CAMPAIGN, false, 60000);
        printf("%4d  %5d  %5d  %5d  %s\n", seed, r.ticks, r.level, r.kills, r.won ? "WON" : r.dead ? "died" : "timeout");
        if (r.gap > 3000) stuck++;
    }

    printf("\nendless, normal autopilot:\nseed  ticks  wave  kills  longest gap\n");
    for (int seed = 0; seed < 256; seed += 32) {
        Result r = play((uint8_t)seed, DOOM_MODE_ENDLESS, false, 60000);
        printf("%4d  %5d  %4d  %5d  %d\n", seed, r.ticks, r.level, r.kills, r.gap);
        if (r.gap > 3000) stuck++;
    }
    {
        Result r = play(5, DOOM_MODE_ENDLESS, true, 60000);
        printf("endless can't-die seed 5: reached wave %d in %d ticks, longest gap %d\n", r.level, r.ticks, r.gap);
        if (r.gap > 3000) stuck++;
    }
    fails += stuck + notWon;
    printf("\nradar checks failed: %d\n", fails);
    return fails ? 1 : 0;
}
