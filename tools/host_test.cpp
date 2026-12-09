// PC test of the engine (from the repo root): g++ -O2 -I. tools/host_test.cpp doom.cpp -o host_test
// Runs autopilot games with different seeds and prints how they went.
#include <stdio.h>
#include <string.h>
#include "doom.h"

static char shade(uint8_t b) { return b == 0 ? '.' : b <= 3 ? ':' : b <= 6 ? '*' : '#'; }

static void dump(const DoomState &s, const char *tag) {
    printf("tick %4d hp=%3d lvl=%d kills=%d enemies=%d %s\n", (int)s.tick, (int)s.health, s.level,
           (int)s.kills, doom_enemies_left(&s), tag);
    for (int r = 0; r < 5; ++r) {
        printf("   ");
        for (int c = 0; c < 5; ++c) printf("%c ", shade(s.led[r][c]));
        printf("\n");
    }
}

// every open cell must be reachable from the start
static int unreachable(const DoomState &s) {
    uint8_t seen[DOOM_MAP_H][DOOM_MAP_W];
    memset(seen, 0, sizeof seen);
    int qx[256], qy[256], h = 0, t = 0;
    qx[t] = 1; qy[t++] = 1; seen[1][1] = 1;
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

int main() {
    static DoomState s;
    DoomInput none = {false, false, false, false};
    doom_init(&s, 0);
    printf("unreachable open cells: %d\n", unreachable(s));

    int shown = 0;
    for (int i = 0; i < 3000 && !s.dead; ++i) {
        doom_update(&s, &none);
        if (shown < 6 && (s.enemyFired || s.killed)) {
            dump(s, s.killed ? "[KILL]" : s.hurt ? "[ENEMY FIRED - HIT]" : "[ENEMY FIRED - MISS]");
            shown++;
        }
    }
    dump(s, s.dead ? "[DEAD]" : "[ALIVE]");

    printf("\nseed  ticks  level  kills  shots  died\n");
    for (int seed = 0; seed < 256; seed += 32) {
        doom_init(&s, (uint8_t)seed);
        int enemyShots = 0, hits = 0, t = 0;
        for (; t < 3000 && !s.dead; ++t) {
            doom_update(&s, &none);
            enemyShots += s.enemyFired;
            hits += s.hurt;
        }
        printf("%4d  %5d  %5d  %5d  %5d  %4s  (enemy shots %d, hits on player %d)\n", seed, t,
               s.level, (int)s.kills, (int)s.shots, s.dead ? "yes" : "no", enemyShots, hits);
    }
    return 0;
}
