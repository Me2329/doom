// micro:bit DOOM raycaster - engine
// Enemy AI and random numbers adapted from id Software's linuxdoom-1.10 (GPL v2); see doom.h.
#include "doom.h"

#define FP_SHIFT 16
#define FP_ONE (1 << FP_SHIFT)

static inline int32_t fp_from_int(int32_t v) { return v << FP_SHIFT; }
static inline int32_t fp_to_int(int32_t v) { return v >> FP_SHIFT; }
static inline int32_t fp_mul(int32_t a, int32_t b) { return (int32_t)(((int64_t)a * b) >> FP_SHIFT); }
static inline int32_t fp_div(int32_t a, int32_t b) {
    if (b == 0) return a >= 0 ? 0x7FFFFFFF : -0x7FFFFFFF;
    return (int32_t)(((int64_t)a << FP_SHIFT) / b);
}
static inline int32_t iabs32(int32_t v) { return v < 0 ? -v : v; }

// ---------------------------------------------------------------- m_random.c
static const uint8_t rndtable[256] = {
    0,   8, 109, 220, 222, 241, 149, 107,  75, 248, 254, 140,  16,  66,
    74,  21, 211,  47,  80, 242, 154,  27, 205, 128, 161,  89,  77,  36,
    95, 110,  85,  48, 212, 140, 211, 249,  22,  79, 200,  50,  28, 188,
    52, 140, 202, 120,  68, 145,  62,  70, 184, 190,  91, 197, 152, 224,
    149, 104,  25, 178, 252, 182, 202, 182, 141, 197,   4,  81, 181, 242,
    145,  42,  39, 227, 156, 198, 225, 193, 219,  93, 122, 175, 249,   0,
    175, 143,  70, 239,  46, 246, 163,  53, 163, 109, 168, 135,   2, 235,
    25,  92,  20, 145, 138,  77,  69, 166,  78, 176, 173, 212, 166, 113,
    94, 161,  41,  50, 239,  49, 111, 164,  70,  60,   2,  37, 171,  75,
    136, 156,  11,  56,  42, 146, 138, 229,  73, 146,  77,  61,  98, 196,
    135, 106,  63, 197, 195,  86,  96, 203, 113, 101, 170, 247, 181, 113,
    80, 250, 108,   7, 255, 237, 129, 226,  79, 107, 112, 166, 103, 241,
    24, 223, 239, 120, 198,  58,  60,  82, 128,   3, 184,  66, 143, 224,
    145, 224,  81, 206, 163,  45,  63,  90, 168, 114,  59,  33, 159,  95,
    28, 139, 123,  98, 125, 196,  15,  70, 194, 253,  54,  14, 109, 226,
    71,  17, 161,  93, 186,  87, 244, 138,  20,  52, 123, 251,  26,  36,
    17,  46,  52, 231, 232,  76,  31, 221,  84,  37, 216, 165, 212, 106,
    197, 242,  98,  43,  39, 175, 254, 145, 190,  84, 118, 222, 187, 136,
    120, 163, 236, 249
};

static int P_Random(DoomState *s) {
    s->rnd = (uint8_t)(s->rnd + 1);
    return rndtable[s->rnd];
}

// ---------------------------------------------------------------- trig
// sin(k * pi/32) * 65536 for k = 0..16 (quarter wave of a 64-step circle)
static const int32_t QSIN[17] = {
    0, 6424, 12785, 19024, 25080, 30893, 36410, 41576, 46341,
    50660, 54491, 57798, 60547, 62714, 64277, 65220, 65536
};

static int32_t lut_sin(int32_t angle) {
    int32_t idx = angle & 63;
    int32_t pos = idx & 15;
    switch (idx >> 4) {
        case 0: return QSIN[pos];
        case 1: return QSIN[16 - pos];
        case 2: return -QSIN[pos];
        default: return -QSIN[16 - pos];
    }
}
static int32_t lut_cos(int32_t angle) { return lut_sin(angle + 16); }

// Screen columns are 3 angle steps (16.9 deg) wide, centred on offsets -6,-3,0,3,6.
// Column edges as tan() of +-1.5, +-4.5, +-7.5 steps, in 16.16.
static const int32_t COL_EDGE1 = 9719;   // tan(8.44 deg)
static const int32_t COL_EDGE2 = 30999;  // tan(25.31 deg)
static const int32_t COL_EDGE3 = 59396;  // tan(42.19 deg)
static const int8_t FOV[DOOM_VIEW] = {-6, -3, 0, 3, 6};

// ---------------------------------------------------------------- level
// 1 = wall, 0 = open. Enemies spawn on open cells away from the player.
static const uint8_t LEVEL[DOOM_MAP_H][DOOM_MAP_W] = {
    {1,1,1,1,1,1,1,1,1,1,1,1},
    {1,0,0,0,0,0,1,0,0,0,0,1},
    {1,0,1,1,0,0,1,0,0,1,0,1},
    {1,0,0,0,0,0,0,0,0,1,0,1},
    {1,1,1,0,1,1,1,1,0,0,0,1},
    {1,0,0,0,0,0,0,1,0,1,1,1},
    {1,0,1,1,1,0,0,1,0,0,0,1},
    {1,0,0,0,1,0,0,0,0,0,0,1},
    {1,1,0,0,1,0,1,1,1,1,0,1},
    {1,0,0,0,0,0,1,0,0,0,0,1},
    {1,0,0,1,0,0,0,0,1,0,0,1},
    {1,1,1,1,1,1,1,1,1,1,1,1},
};

static uint8_t is_solid(const DoomState *s, int32_t mx, int32_t my) {
    if (mx < 0 || mx >= DOOM_MAP_W || my < 0 || my >= DOOM_MAP_H) return 1;
    return s->map[my][mx] != 0;
}

static uint8_t can_move_to(const DoomState *s, int32_t nx, int32_t ny) {
    const int32_t pad = FP_ONE / 5;  // collision radius ~0.2 tile
    for (int32_t y = fp_to_int(ny - pad); y <= fp_to_int(ny + pad); ++y)
        for (int32_t x = fp_to_int(nx - pad); x <= fp_to_int(nx + pad); ++x)
            if (is_solid(s, x, y)) return 0;
    return 1;
}

// P_AproxDistance
static int32_t approx_dist(int32_t dx, int32_t dy) {
    dx = iabs32(dx);
    dy = iabs32(dy);
    return dx + dy - ((dx < dy ? dx : dy) >> 1);
}

// P_CheckSight, simplified: march the line and look for walls
static uint8_t line_of_sight(const DoomState *s, int32_t x0, int32_t y0, int32_t x1, int32_t y1) {
    int32_t dx = x1 - x0, dy = y1 - y0;
    int32_t d = approx_dist(dx, dy);
    int32_t steps = fp_to_int(d * 8) + 1;  // 1/8 tile per step
    if (steps > 160) return 0;
    for (int32_t i = 1; i < steps; ++i) {
        int32_t px = x0 + (int32_t)((int64_t)dx * i / steps);
        int32_t py = y0 + (int32_t)((int64_t)dy * i / steps);
        if (is_solid(s, fp_to_int(px), fp_to_int(py))) return 0;
    }
    return 1;
}

static void spawn_enemies(DoomState *s) {
    int want = 2 + s->level;
    if (want > DOOM_MAX_ENEMIES) want = DOOM_MAX_ENEMIES;
    int hp = 20 + 5 * (s->level - 1);  // zombieman = 20 hp in Doom; tougher each level
    if (hp > 40) hp = 40;

    int px = fp_to_int(s->x), py = fp_to_int(s->y);
    int placed = 0;
    for (int tries = 0; tries < 400 && placed < want; ++tries) {
        int mx = 1 + P_Random(s) % (DOOM_MAP_W - 2);
        int my = 1 + P_Random(s) % (DOOM_MAP_H - 2);
        if (s->map[my][mx]) continue;
        if (iabs32(mx - px) + iabs32(my - py) < 5) continue;  // not on top of the player
        bool taken = false;
        for (int i = 0; i < placed; ++i)
            if (fp_to_int(s->enemies[i].x) == mx && fp_to_int(s->enemies[i].y) == my) taken = true;
        if (taken) continue;
        DoomEnemy &e = s->enemies[placed++];
        e.x = fp_from_int(mx) + FP_ONE / 2;
        e.y = fp_from_int(my) + FP_ONE / 2;
        e.hp = (int16_t)hp;
        e.alive = 1;
        e.awake = 0;
        e.reaction = 0;
        e.cooldown = 0;
        e.windup = 0;
        e.pain = 0;
        e.flash = 0;
        e.dying = 0;
    }
    for (int i = placed; i < DOOM_MAX_ENEMIES; ++i) s->enemies[i].alive = 0;
}

int doom_enemies_left(const DoomState *s) {
    int n = 0;
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) n += s->enemies[i].alive;
    return n;
}

// ---------------------------------------------------------------- rays & projection
// Returns perpendicular (fisheye-corrected) wall distance for a screen column.
static int32_t wall_dist(const DoomState *s, int col) {
    int32_t ray = (s->angle + FOV[col]) & 63;
    int32_t dx = lut_cos(ray), dy = lut_sin(ray);
    const int32_t step = FP_ONE / 16;
    int32_t dist = 0;
    for (int i = 0; i < 256; ++i) {  // up to 16 tiles
        dist += step;
        int32_t mx = fp_to_int(s->x + fp_mul(dx, dist));
        int32_t my = fp_to_int(s->y + fp_mul(dy, dist));
        if (is_solid(s, mx, my)) break;
    }
    dist = fp_mul(dist, lut_cos(FOV[col] & 63));
    return dist < FP_ONE / 8 ? FP_ONE / 8 : dist;
}

// Project a point into view space. Returns screen column 0..4, or -1 if off-screen.
static int project(const DoomState *s, int32_t wx, int32_t wy, int32_t *forward_out, int32_t *side_out) {
    int32_t dx = wx - s->x, dy = wy - s->y;
    int32_t c = lut_cos(s->angle), sn = lut_sin(s->angle);
    int32_t forward = fp_mul(dx, c) + fp_mul(dy, sn);
    int32_t side = fp_mul(dy, c) - fp_mul(dx, sn);  // + = towards higher angle = right
    if (forward_out) *forward_out = forward;
    if (side_out) *side_out = side;
    if (forward < FP_ONE / 4) return -1;
    int32_t r = fp_div(side, forward);
    if (r < -COL_EDGE3 || r > COL_EDGE3) return -1;
    if (r < -COL_EDGE2) return 0;
    if (r < -COL_EDGE1) return 1;
    if (r <= COL_EDGE1) return 2;
    if (r <= COL_EDGE2) return 3;
    return 4;
}

// ---------------------------------------------------------------- player
static void player_fire(DoomState *s) {
    if (s->fireCooldown) return;
    s->fireCooldown = 2;
    s->firing = 1;
    s->shots += 1;

    // P_NoiseAlert: gunfire wakes monsters within earshot (5 tiles)
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
        DoomEnemy &e = s->enemies[i];
        if (e.alive && !e.awake && approx_dist(e.x - s->x, e.y - s->y) < fp_from_int(5)) {
            e.awake = 1;
            e.reaction = 4;
            s->alert = 1;
        }
    }

    // Hitscan: nearest living enemy in front of us, roughly on the crosshair, not behind a wall.
    int best = -1;
    int32_t bestF = 0x7FFFFFFF;
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
        DoomEnemy &e = s->enemies[i];
        if (!e.alive) continue;
        int32_t f, sd;
        project(s, e.x, e.y, &f, &sd);
        if (f < FP_ONE / 4 || f >= bestF) continue;
        // aim cone: the centre column plus the enemy's body width (~0.3 tile)
        if (iabs32(sd) > fp_mul(f, COL_EDGE1) + FP_ONE * 3 / 10) continue;
        if (!line_of_sight(s, s->x, s->y, e.x, e.y)) continue;
        bestF = f;
        best = i;
    }
    if (best < 0) return;

    DoomEnemy &e = s->enemies[best];
    int dmg = 5 * ((P_Random(s) % 3) + 1);  // Doom pistol: 5, 10 or 15
    e.hp -= dmg;
    e.awake = 1;
    s->hit = 1;
    if (e.hp <= 0) {
        e.alive = 0;
        e.dying = 4;
        s->killed = 1;
        s->kills += 1;
        s->score += 100;
        return;
    }
    if (P_Random(s) < 200) {  // zombieman painchance = 200
        e.pain = 2;
        e.windup = 0;  // a flinch cancels its aim
    }
    // MF_JUSTHIT: fight back right away
    e.reaction = 0;
    e.cooldown = 0;
}

static void move_player(DoomState *s, int32_t speed) {
    int32_t nx = s->x + fp_mul(lut_cos(s->angle), speed);
    int32_t ny = s->y + fp_mul(lut_sin(s->angle), speed);
    if (can_move_to(s, nx, ny)) { s->x = nx; s->y = ny; }
    else if (can_move_to(s, nx, s->y)) s->x = nx;
    else if (can_move_to(s, s->x, ny)) s->y = ny;
    else s->angle = (s->angle + 8) & 63;
}

// Nearest enemy we can see and that is worth fighting (for the autopilot).
static int nearest_visible_enemy(const DoomState *s) {
    int best = -1;
    int32_t bestD = fp_from_int(7);
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
        const DoomEnemy &e = s->enemies[i];
        if (!e.alive) continue;
        int32_t d = approx_dist(e.x - s->x, e.y - s->y);
        if (d < bestD && line_of_sight(s, s->x, s->y, e.x, e.y)) { bestD = d; best = i; }
    }
    return best;
}

static void autoplay_step(DoomState *s) {
    int target = nearest_visible_enemy(s);
    if (target >= 0) {
        const DoomEnemy &e = s->enemies[target];
        int32_t f, sd;
        project(s, e.x, e.y, &f, &sd);
        if (f > 0 && iabs32(sd) <= fp_mul(f, COL_EDGE1)) {
            player_fire(s);
        } else {
            int turn = (f > 0 && iabs32(sd) < f) ? 1 : 3;  // fine aim when roughly ahead
            s->angle = (s->angle + (sd > 0 ? turn : -turn)) & 63;
        }
        return;  // stand and fight
    }

    int32_t center = wall_dist(s, 2);
    int32_t left = wall_dist(s, 0);
    int32_t right = wall_dist(s, 4);
    const int32_t clearance = FP_ONE * 7 / 10;
    if (center < clearance) {
        if (left > right) s->angle = (s->angle - 4) & 63;
        else if (right > left) s->angle = (s->angle + 4) & 63;
        else s->angle = (s->angle + (((s->tick & 16) == 0) ? 6 : -6)) & 63;
    } else {
        int32_t delta = right - left;
        if (iabs32(delta) > FP_ONE / 2) s->angle = (s->angle + (delta > 0 ? 1 : -1)) & 63;
        if ((s->tick % 37) == 0) s->angle = (s->angle + ((s->tick & 64) ? 3 : -3)) & 63;
        // hunt: drift towards the nearest living enemy when the way ahead is open
        if (center > FP_ONE && (s->tick & 3) == 0) {
            int best = -1;
            int32_t bestD = 0x7FFFFFFF;
            for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
                if (!s->enemies[i].alive) continue;
                int32_t d = approx_dist(s->enemies[i].x - s->x, s->enemies[i].y - s->y);
                if (d < bestD) { bestD = d; best = i; }
            }
            if (best >= 0) {
                int32_t f, sd;
                project(s, s->enemies[best].x, s->enemies[best].y, &f, &sd);
                if (iabs32(sd) > FP_ONE / 4 || f < 0) s->angle = (s->angle + (sd > 0 ? 1 : -1)) & 63;
            }
        }
    }
    if (center > FP_ONE / 3) move_player(s, FP_ONE / 6);
}

static void manual_step(DoomState *s, const DoomInput *in) {
    if (in->fire) { player_fire(s); return; }
    if (in->turnLeft) s->angle = (s->angle - 2) & 63;
    if (in->turnRight) s->angle = (s->angle + 2) & 63;
    if (!in->turnLeft && !in->turnRight) move_player(s, FP_ONE / 6);
}

// ---------------------------------------------------------------- enemies
// P_CheckMissileRange: the closer the player, the likelier the monster shoots.
static bool check_missile_range(DoomState *s, int32_t dist) {
    int32_t d = ((dist * 64) >> FP_SHIFT) - 64;  // tiles -> Doom map units (64 per tile)
    d -= 128;                                    // no melee attack, so fire more
    if (d < 0) d = 0;
    if (d > 200) d = 200;
    return P_Random(s) >= d;
}

// A_PosAttack: hitscan with random spread; damage ((P_Random()%5)+1)*3.
static void enemy_shoot(DoomState *s, DoomEnemy &e) {
    s->enemyFired = 1;
    e.flash = 1;
    int32_t dist = approx_dist(s->x - e.x, s->y - e.y);
    if (!line_of_sight(s, e.x, e.y, s->x, s->y)) return;  // player ducked behind a wall
    // Doom spread is (P_Random()-P_Random())<<20 BAM = up to ~22 deg either way.
    int32_t spread = P_Random(s) - P_Random(s);       // -255..255
    int32_t miss = fp_mul(dist, spread * 105);        // ~ dist * tan(spread angle) in tiles
    if (iabs32(miss) > FP_ONE * 35 / 100) return;     // passed beside the player
    int dmg = ((P_Random(s) % 5) + 1) * 3;
    dmg = (dmg + 1) >> 1;  // "I'm too young to die": half damage on this tiny screen
    s->health -= dmg;
    s->hurt = 1;
    s->hurtFlash = 2;
    if (s->health <= 0) {
        s->health = 0;
        s->dead = 1;
    }
}

static void enemy_chase(DoomState *s, DoomEnemy &e, int32_t dist) {
    if (dist < FP_ONE * 3 / 2) return;  // close enough, just shoot
    // P_NewChaseDir, simplified: try the 8 directions in order of how well they head for the player
    int32_t dx = s->x - e.x, dy = s->y - e.y;
    int32_t score[8];
    for (int d = 0; d < 8; ++d) score[d] = fp_mul(dx, lut_cos(d * 8)) + fp_mul(dy, lut_sin(d * 8));
    const int32_t speed = FP_ONE / 10;
    for (int attempt = 0; attempt < 4; ++attempt) {
        int best = -1;
        for (int d = 0; d < 8; ++d)
            if (score[d] != (int32_t)0x80000000 && (best < 0 || score[d] > score[best])) best = d;
        if (best < 0) return;
        int32_t nx = e.x + fp_mul(lut_cos(best * 8), speed);
        int32_t ny = e.y + fp_mul(lut_sin(best * 8), speed);
        bool blocked = !can_move_to(s, nx, ny);
        for (int i = 0; i < DOOM_MAX_ENEMIES && !blocked; ++i) {
            DoomEnemy &o = s->enemies[i];
            if (&o == &e || !o.alive) continue;
            if (approx_dist(o.x - nx, o.y - ny) < FP_ONE / 2 &&
                approx_dist(o.x - nx, o.y - ny) < approx_dist(o.x - e.x, o.y - e.y))
                blocked = true;
        }
        if (!blocked) { e.x = nx; e.y = ny; return; }
        score[best] = (int32_t)0x80000000;
    }
}

static void enemies_think(DoomState *s) {
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
        DoomEnemy &e = s->enemies[i];
        if (!e.alive) {
            if (e.dying) e.dying--;
            continue;
        }
        if (e.flash) e.flash--;

        int32_t dist = approx_dist(s->x - e.x, s->y - e.y);
        bool sees = line_of_sight(s, e.x, e.y, s->x, s->y);

        if (!e.awake) {  // A_Look
            if (sees && dist < fp_from_int(7)) {
                e.awake = 1;
                e.reaction = 4;  // a moment before the first shot
                s->alert = 1;
            }
            continue;
        }
        if (e.pain) { e.pain--; continue; }
        if (e.windup) {
            if (--e.windup == 0) {
                enemy_shoot(s, e);
                e.cooldown = (uint8_t)(10 + P_Random(s) % 10);
            }
            continue;
        }
        if (e.reaction) e.reaction--;
        if (e.cooldown) e.cooldown--;

        if (sees && !e.reaction && !e.cooldown && check_missile_range(s, dist)) {
            e.windup = 3;  // aims for 3 ticks (blinks), then fires
            continue;
        }
        enemy_chase(s, e, dist);
    }
}

// ---------------------------------------------------------------- render
static void render(DoomState *s) {
    int32_t zbuf[DOOM_VIEW];
    for (int y = 0; y < DOOM_VIEW; ++y)
        for (int x = 0; x < DOOM_VIEW; ++x)
            s->led[y][x] = 0;

    // walls: dimmer with distance, capped at 6 so enemies (7..9) stand out
    for (int col = 0; col < DOOM_VIEW; ++col) {
        int32_t dist = wall_dist(s, col);
        zbuf[col] = dist;
        int32_t h = fp_to_int(fp_div(fp_from_int(3), dist) + FP_ONE / 2);
        if (h < 1) h = 1;
        if (h > 5) h = 5;
        int32_t top = (5 - h) / 2;
        int32_t bright = 5 - fp_to_int(fp_mul(dist, FP_ONE * 3 / 2));
        if (bright < 1) bright = 1;
        for (int row = top; row < top + h; ++row) s->led[row][col] = (uint8_t)bright;
    }

    // enemies: nearest one per column wins, drawn over walls they're in front of
    int32_t ez[DOOM_VIEW];
    int ei[DOOM_VIEW];
    for (int c = 0; c < DOOM_VIEW; ++c) { ez[c] = zbuf[c]; ei[c] = -1; }
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
        if (!s->enemies[i].alive && !s->enemies[i].dying) continue;
        int32_t f;
        int col = project(s, s->enemies[i].x, s->enemies[i].y, &f, 0);
        if (col >= 0 && f < ez[col]) { ez[col] = f; ei[col] = i; }
    }
    for (int col = 0; col < DOOM_VIEW; ++col) {
        if (ei[col] < 0) continue;
        const DoomEnemy &e = s->enemies[ei[col]];
        int32_t h = fp_to_int(fp_div(fp_from_int(3), ez[col]) + FP_ONE / 2);
        if (h < 1) h = 1;
        if (h > 5) h = 5;
        int32_t top = (5 - h) / 2;
        if (!e.alive) {  // dead: the body slumps to the floor over a few ticks
            int32_t left = h * e.dying / 4;
            if (left < 1) left = 1;
            for (int row = top + h - left; row < top + h; ++row) s->led[row][col] = 4;
            continue;
        }
        // walking zombies pulse (walls never do); each zombie has its own step timing
        uint8_t b = ((s->tick + ei[col]) & 2) ? 9 : 7;
        if (e.flash) b = 9;
        else if (e.windup) b = (s->tick & 1) ? 9 : 0;  // blinking = about to shoot you!
        else if (e.pain) b = 3;
        for (int row = top; row < top + h; ++row) s->led[row][col] = b;
        if (e.flash)  // enemy muzzle flash lights the whole column
            for (int row = 0; row < DOOM_VIEW; ++row) s->led[row][col] = 9;
    }

    // Off-screen warning: a zombie that can see you but isn't on screen lights the top
    // corner on its side. Blinks normally, stays solid while it's aiming at you.
    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
        const DoomEnemy &e = s->enemies[i];
        if (!e.alive || !e.awake) continue;
        int32_t f, sd;
        if (project(s, e.x, e.y, &f, &sd) >= 0) continue;
        if (approx_dist(e.x - s->x, e.y - s->y) > fp_from_int(6)) continue;
        if (!line_of_sight(s, e.x, e.y, s->x, s->y)) continue;
        int corner = sd < 0 ? 0 : DOOM_VIEW - 1;
        if (e.windup || (s->tick & 2)) s->led[0][corner] = 9;
    }

    if (s->firing) s->led[4][2] = 9;  // player muzzle flash

    if (s->hurtFlash) {  // damage flash
        for (int y = 0; y < DOOM_VIEW; ++y)
            for (int x = 0; x < DOOM_VIEW; ++x)
                if (s->led[y][x] < 5) s->led[y][x] = 5;
        s->hurtFlash--;
    }
}

// ---------------------------------------------------------------- radar
static int32_t round_div(int32_t v, int32_t d) { return (v + (v >= 0 ? d / 2 : -d / 2)) / d; }

void doom_radar(const DoomState *s, uint8_t out[DOOM_VIEW][DOOM_VIEW], int frame) {
    const int32_t SCALE = FP_ONE * 3 / 2;  // tiles per pixel
    int32_t c = lut_cos(s->angle), sn = lut_sin(s->angle);

    // walls, rotated so up = forward; right vector is (-sin, cos)
    for (int ry = 0; ry < DOOM_VIEW; ++ry)
        for (int rx = 0; rx < DOOM_VIEW; ++rx) {
            int32_t fwd = (2 - ry) * SCALE, rt = (rx - 2) * SCALE;
            int32_t wx = s->x + fp_mul(fwd, c) - fp_mul(rt, sn);
            int32_t wy = s->y + fp_mul(fwd, sn) + fp_mul(rt, c);
            out[ry][rx] = is_solid(s, fp_to_int(wx), fp_to_int(wy)) ? 2 : 0;
        }
    out[2][2] = 6;  // you

    for (int i = 0; i < DOOM_MAX_ENEMIES; ++i) {
        const DoomEnemy &e = s->enemies[i];
        if (!e.alive) continue;
        int32_t f, sd;
        project(s, e.x, e.y, &f, &sd);
        int px = 2 + round_div(sd, SCALE), py = 2 - round_div(f, SCALE);
        bool outside = px < 0 || px > 4 || py < 0 || py > 4;
        if (outside) {  // push it onto the edge, keeping its direction
            int32_t ax = iabs32(px - 2), ay = iabs32(py - 2), m = ax > ay ? ax : ay;
            px = 2 + (px - 2) * 2 / m;
            py = 2 + (py - 2) * 2 / m;
        }
        if (px == 2 && py == 2) continue;
        uint8_t b;
        if (outside) b = (frame & 2) ? 4 : 0;
        else if (e.windup) b = (frame & 1) ? 9 : 0;
        else b = (frame & 2) ? 9 : 4;
        if (b > out[py][px]) out[py][px] = b;
    }
}

// ---------------------------------------------------------------- api
void doom_init(DoomState *s, uint8_t seed) {
    s->x = fp_from_int(1) + FP_ONE / 2;
    s->y = fp_from_int(1) + FP_ONE / 2;
    s->angle = 0;
    s->health = 100;
    s->score = s->shots = s->kills = s->tick = 0;
    s->level = 1;
    s->fireCooldown = 0;
    s->rnd = seed;
    s->firing = s->hit = s->killed = s->enemyFired = s->hurt = s->alert = s->levelUp = 0;
    s->dead = 0;
    s->hurtFlash = 0;
    for (int y = 0; y < DOOM_MAP_H; ++y)
        for (int x = 0; x < DOOM_MAP_W; ++x)
            s->map[y][x] = LEVEL[y][x];
    spawn_enemies(s);
    render(s);
}

void doom_update(DoomState *s, const DoomInput *in) {
    s->firing = s->hit = s->killed = s->enemyFired = s->hurt = s->alert = s->levelUp = 0;
    if (s->dead) { render(s); return; }
    if (s->fireCooldown) s->fireCooldown--;

    if (in && in->manual) manual_step(s, in);
    else autoplay_step(s);

    enemies_think(s);

    if (!s->dead && doom_enemies_left(s) == 0) {
        s->level += 1;
        s->levelUp = 1;
        s->score += 250;
        s->health += 25;
        if (s->health > 100) s->health = 100;
        spawn_enemies(s);
    }
    s->tick += 1;
    render(s);
}
