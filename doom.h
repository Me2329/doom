// micro:bit DOOM raycaster - engine interface
// Pure fixed-point C++ (no floats, no heap), shared by the micro:bit build and the PC host test.
//
// Enemy behaviour is adapted from id Software's linuxdoom-1.10 (GPL v2):
//   rndtable / P_Random   (m_random.c)
//   P_CheckMissileRange   (p_enemy.c)  - closer targets get shot at more often
//   A_PosAttack           (p_enemy.c)  - zombieman hitscan spread and damage
//   A_SPosAttack          (p_enemy.c)  - shotgun sergeant: 3 pellets
//   pain chance / MF_JUSTHIT          - wounded monsters flinch, then fire back
#pragma once
#include <stdint.h>

#define DOOM_MAP_W 16
#define DOOM_MAP_H 16
#define DOOM_VIEW 5
#define DOOM_MAX_ENEMIES 12

#define DOOM_MODE_CAMPAIGN 0  // 10 hand-made levels, then victory
#define DOOM_MODE_ENDLESS 1   // random levels, waves keep getting harder until you die

#define DOOM_ENEMY_ZOMBIE 0
#define DOOM_ENEMY_SERGEANT 1

// Player input for one tick. With manual == false the built-in autopilot plays.
struct DoomInput {
    bool turnLeft;
    bool turnRight;
    bool fire;
    bool manual;
};

struct DoomEnemy {
    int32_t x, y;      // 16.16 tiles
    int16_t hp;
    uint8_t type;      // DOOM_ENEMY_*
    uint8_t alive;
    uint8_t awake;     // has seen or heard the player
    uint8_t reaction;  // ticks before it may first attack
    uint8_t cooldown;  // ticks until it may attack again
    uint8_t windup;    // >0: aiming, fires when it reaches 0 (blinks on screen)
    uint8_t pain;      // >0: flinching, does nothing
    uint8_t flash;     // >0: muzzle flash
    uint8_t dying;     // >0 after death: body collapsing on screen
};

struct DoomState {
    int32_t x, y;      // 16.16 fixed point, in map tiles
    int32_t angle;     // 0..63 (64 steps per full turn)
    int32_t health;    // 0..100
    int32_t score, shots, kills, tick;
    uint8_t mode;      // DOOM_MODE_*
    uint8_t level;     // campaign: level 1..10, endless: wave number
    uint8_t mapIndex;  // which map is loaded
    uint8_t fireCooldown;
    uint8_t rnd;       // index into Doom's rndtable

    // events for the current tick (sound / effects); cleared every update
    uint8_t firing;     // player fired
    uint8_t hit;        // player hit an enemy
    uint8_t killed;     // player killed an enemy
    uint8_t enemyFired; // an enemy shot at the player
    uint8_t hurt;       // player took damage this tick
    uint8_t alert;      // an enemy spotted the player
    uint8_t levelUp;    // all enemies dead, next level / wave started
    uint8_t dead;       // player health reached 0 (sticky)
    uint8_t won;        // campaign finished (sticky)

    uint8_t hurtFlash;
    uint8_t map[DOOM_MAP_H][DOOM_MAP_W];
    uint8_t dist[DOOM_MAP_H][DOOM_MAP_W];  // path length from every cell to the player (255 = none)
    DoomEnemy enemies[DOOM_MAX_ENEMIES];
    uint8_t led[DOOM_VIEW][DOOM_VIEW];  // 0..9 brightness, row-major
};

void doom_init(DoomState *s, uint8_t seed, uint8_t mode);
void doom_update(DoomState *s, const DoomInput *in);
int doom_enemies_left(const DoomState *s);
int doom_num_levels();
const char *doom_level_name(const DoomState *s);

// Top-down radar, rotated so "up" is the way you're facing. One pixel = 1.5 tiles.
// You are the centre pixel, walls are dim, zombies blink (fast blink = aiming at you).
// Zombies out of range sit on the edge pixel in their direction, dimmer.
// frame: any counter that goes up every redraw (drives the blinking).
void doom_radar(const DoomState *s, uint8_t out[DOOM_VIEW][DOOM_VIEW], int frame);
