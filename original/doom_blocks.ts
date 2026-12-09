// Custom MakeCode Extension Blocks & Core DoomGame Runtime Controller
// Exposes high-level MakeCode blocks for starting DOOM, configuring screens, spawning enemies, and custom levels

//% color="#B22222" weight=100 icon="\uf11b" block="MicroDOOM"
namespace microdoom {
    export class DoomGameController {
        public mode: GameScreenMode;
        public levelIndex: number;
        public levelName: string;
        public grid: number[][];
        public explored: boolean[][];
        public doors: DoorRecord[];
        public player: PlayerAvatar;
        public enemies: EnemyActor[];
        public projectiles: ProjectileActor[];
        public pickups: PickupActor[];
        public remoteMarine: RemoteMarine;

        public fb: Framebuffer;
        public oled: OledDisplay;
        public raycaster: RaycastRenderer;
        public hud: HudRenderer;
        public sfx: SfxSequencer;

        private lastFrameMs: number;
        private fpsCounter: number;
        private fpsTimerMs: number;
        private currentFps: number;
        private modeTimerSec: number;
        private radioSyncTimerSec: number;
        private prevCycleBtn: boolean;
        private prevAutomapBtn: boolean;

        constructor() {
            initMathTables();
            this.mode = GameScreenMode.Title;
            this.levelIndex = 0;
            this.levelName = "E1M1 HANGAR";
            this.grid = [];
            this.explored = [];
            this.doors = [];
            this.player = new PlayerAvatar();
            this.enemies = [];
            this.projectiles = [];
            this.pickups = [];
            this.remoteMarine = new RemoteMarine();

            for (let i = 0; i < MAX_ENEMIES; i++) this.enemies.push(new EnemyActor());
            for (let i = 0; i < MAX_PROJECTILES; i++) this.projectiles.push(new ProjectileActor());
            for (let i = 0; i < MAX_PICKUPS; i++) this.pickups.push(new PickupActor());

            this.fb = new Framebuffer();
            this.oled = new OledDisplay(activeConfig.oledAddress);
            this.raycaster = new RaycastRenderer();
            this.hud = new HudRenderer();
            this.sfx = new SfxSequencer();

            this.lastFrameMs = input.runningTime();
            this.fpsCounter = 0;
            this.fpsTimerMs = 0;
            this.currentFps = 30;
            this.modeTimerSec = 0;
            this.radioSyncTimerSec = 0;
            this.prevCycleBtn = false;
            this.prevAutomapBtn = false;

            this.loadBuiltinLevel(0);
            this.mode = GameScreenMode.Title;
        }

        public loadBuiltinLevel(index: number): void {
            this.levelIndex = clampInt(index, 0, NUM_LEVELS - 1);
            const spec = getBuiltinLevel(this.levelIndex);
            this.loadFromSpec(spec);
        }

        public loadFromSpec(spec: LevelSpec): void {
            this.levelName = spec.name;
            this.grid = [];
            this.explored = [];
            this.doors = [];

            for (let y = 0; y < MAP_H; y++) {
                const row: number[] = [];
                const expRow: boolean[] = [];
                for (let x = 0; x < MAP_W; x++) {
                    const tile = spec.grid[y][x];
                    row.push(tile);
                    expRow.push(false);
                    if (tile == TileKind.LockedDoorBlue || tile == TileKind.LockedDoorRed) {
                        this.doors.push(new DoorRecord(x, y));
                    }
                }
                this.grid.push(row);
                this.explored.push(expRow);
            }

            this.player.x = spec.spawnX;
            this.player.y = spec.spawnY;
            this.player.angleIdx = wrapAngleIdx(Math.round((spec.spawnAngleDeg / 360) * ANGLE_360));
            this.player.hasBlueKey = false;
            this.player.hasRedKey = false;
            this.player.recoilTicks = 0;
            this.player.cooldownSec = 0;

            for (let i = 0; i < MAX_ENEMIES; i++) {
                this.enemies[i].active = false;
            }
            const eCount = clampInt(spec.enemies.length, 0, MAX_ENEMIES);
            for (let i = 0; i < eCount; i++) {
                const es = spec.enemies[i];
                const actor = this.enemies[i];
                actor.active = true;
                actor.kind = es.kind;
                actor.state = EnemyAIState.Idle;
                actor.x = es.x;
                actor.y = es.y;
                actor.hp = es.hp;
                actor.maxHp = es.hp;
                actor.animFrame = 0;
                actor.animTimer = 0;
                actor.attackTimer = 0.9;
                actor.stateTimer = 0;
            }

            for (let i = 0; i < MAX_PROJECTILES; i++) {
                this.projectiles[i].active = false;
            }

            for (let i = 0; i < MAX_PICKUPS; i++) {
                this.pickups[i].active = false;
            }
            const pCount = clampInt(spec.pickups.length, 0, MAX_PICKUPS);
            for (let i = 0; i < pCount; i++) {
                const ps = spec.pickups[i];
                const pk = this.pickups[i];
                pk.active = true;
                pk.kind = ps.kind;
                pk.x = ps.x;
                pk.y = ps.y;
                pk.amount = ps.amount;
            }

            this.revealAroundPlayer();
        }

        public startNewGame(startLevel: number = 0): void {
            this.player.resetFull();
            this.loadBuiltinLevel(startLevel);
            this.mode = GameScreenMode.Playing;
            this.modeTimerSec = 0;
        }

        private revealAroundPlayer(): void {
            const px = Math.floor(this.player.x);
            const py = Math.floor(this.player.y);
            for (let dy = -2; dy <= 2; dy++) {
                for (let dx = -2; dx <= 2; dx++) {
                    const gx = px + dx;
                    const gy = py + dy;
                    if (gx >= 0 && gx < MAP_W && gy >= 0 && gy < MAP_H) {
                        this.explored[gy][gx] = true;
                    }
                }
            }
        }

        private isTileBlocking(gx: number, gy: number): boolean {
            if (gx < 0 || gx >= MAP_W || gy < 0 || gy >= MAP_H) return true;
            const tile = this.grid[gy][gx];
            if (tile == TileKind.Empty || tile == TileKind.ExitPortal) return false;
            if (tile == TileKind.LockedDoorBlue || tile == TileKind.LockedDoorRed) {
                for (let i = 0; i < this.doors.length; i++) {
                    if (this.doors[i].gx == gx && this.doors[i].gy == gy) {
                        return this.doors[i].openFraction < 0.85;
                    }
                }
            }
            return true;
        }

        private canWalkTo(wx: number, wy: number, radius: number): boolean {
            const corners: number[][] = [
                [-radius, -radius],
                [radius, -radius],
                [-radius, radius],
                [radius, radius]
            ];
            for (let i = 0; i < 4; i++) {
                const gx = Math.floor(wx + corners[i][0]);
                const gy = Math.floor(wy + corners[i][1]);
                if (this.isTileBlocking(gx, gy)) return false;
            }
            return true;
        }

        private hasLineOfSight(x0: number, y0: number, x1: number, y1: number): boolean {
            const dx = x1 - x0;
            const dy = y1 - y0;
            const d = Math.sqrt(dx * dx + dy * dy);
            const steps = Math.floor(d * 5) + 1;
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const gx = Math.floor(x0 + dx * t);
                const gy = Math.floor(y0 + dy * t);
                if (this.isTileBlocking(gx, gy)) return false;
            }
            return true;
        }

        private tryUnlockNearbyDoors(): void {
            const px = Math.floor(this.player.x);
            const py = Math.floor(this.player.y);
            for (let i = 0; i < this.doors.length; i++) {
                const d = this.doors[i];
                if (d.opening || d.openFraction >= 1.0) continue;
                if (Math.abs(d.gx - px) <= 1 && Math.abs(d.gy - py) <= 1) {
                    const tile = this.grid[d.gy][d.gx];
                    const canOpen = (tile == TileKind.LockedDoorBlue && this.player.hasBlueKey) ||
                                    (tile == TileKind.LockedDoorRed && this.player.hasRedKey);
                    if (canOpen) {
                        d.opening = true;
                        this.sfx.play(SoundCue.DoorOpen);
                    }
                }
            }
        }

        public spawnProjectile(fromPlayer: boolean, x: number, y: number, angleIdx: number, speed: number, damage: number): void {
            for (let i = 0; i < MAX_PROJECTILES; i++) {
                const p = this.projectiles[i];
                if (!p.active) {
                    p.active = true;
                    p.fromPlayer = fromPlayer;
                    p.x = x + fastCos(angleIdx) * 0.25;
                    p.y = y + fastSin(angleIdx) * 0.25;
                    p.vx = fastCos(angleIdx) * speed;
                    p.vy = fastSin(angleIdx) * speed;
                    p.damage = damage;
                    p.lifeSec = 1.6;
                    return;
                }
            }
        }

        public fireCurrentWeapon(): void {
            if (this.player.cooldownSec > 0) return;

            if (this.player.weapon == WeaponId.Pistol) {
                this.player.cooldownSec = 0.28;
                this.player.recoilTicks = 3;
                this.sfx.play(SoundCue.Pistol);
                this.spawnProjectile(true, this.player.x, this.player.y, this.player.angleIdx, 15.0, 16);
            } else if (this.player.weapon == WeaponId.Shotgun) {
                if (this.player.shells > 0) {
                    this.player.shells--;
                    this.player.cooldownSec = 0.62;
                    this.player.recoilTicks = 4;
                    this.sfx.play(SoundCue.Shotgun);
                    const spreads = [-22, -11, 0, 11, 22];
                    for (let i = 0; i < 5; i++) {
                        this.spawnProjectile(true, this.player.x, this.player.y, this.player.angleIdx + spreads[i], 14.5, 11);
                    }
                } else {
                    this.player.weapon = WeaponId.Pistol;
                }
            } else if (this.player.weapon == WeaponId.Plasma) {
                if (this.player.cells > 0) {
                    this.player.cells--;
                    this.player.cooldownSec = 0.14;
                    this.player.recoilTicks = 2;
                    this.sfx.play(SoundCue.Plasma);
                    this.spawnProjectile(true, this.player.x, this.player.y, this.player.angleIdx, 19.0, 14);
                } else {
                    this.player.weapon = WeaponId.Pistol;
                }
            } else if (this.player.weapon == WeaponId.Chainsaw) {
                this.player.cooldownSec = 0.12;
                this.player.recoilTicks = 2;
                this.sfx.play(SoundCue.Chainsaw);
                this.spawnProjectile(true, this.player.x, this.player.y, this.player.angleIdx, 7.0, 18);
            }
        }

        public cycleWeapon(): void {
            let next = (this.player.weapon + 1) % 4;
            if (next == WeaponId.Shotgun && this.player.shells <= 0) next = WeaponId.Plasma;
            if (next == WeaponId.Plasma && this.player.cells <= 0) next = WeaponId.Chainsaw;
            this.player.weapon = next;
        }

        public stepFrame(): void {
            const nowMs = input.runningTime();
            let dtMs = nowMs - this.lastFrameMs;
            if (dtMs <= 0) dtMs = 1;
            this.lastFrameMs = nowMs;

            this.fpsCounter++;
            this.fpsTimerMs += dtMs;
            if (this.fpsTimerMs >= 1000) {
                this.currentFps = this.fpsCounter;
                this.fpsCounter = 0;
                this.fpsTimerMs = 0;
            }

            let dt = dtMs / 1000.0;
            if (dt > 0.1) dt = 0.1;

            this.modeTimerSec += dt;
            this.sfx.update(dtMs);

            const aDown = input.buttonIsPressed(Button.A);
            const bDown = input.buttonIsPressed(Button.B);
            const abDown = aDown && bDown;
            const p0Down = input.pinIsPressed(TouchPin.P0);
            const p1Down = input.pinIsPressed(TouchPin.P1);
            const p2Down = input.pinIsPressed(TouchPin.P2);

            const cycleEdge = p1Down && !this.prevCycleBtn;
            this.prevCycleBtn = p1Down;

            const automapEdge = (p0Down && p2Down) && !this.prevAutomapBtn;
            this.prevAutomapBtn = (p0Down && p2Down);

            if (this.mode == GameScreenMode.Title) {
                this.player.angleIdx = wrapAngleIdx(this.player.angleIdx + Math.round(dt * 80));
                if ((aDown || bDown) && this.modeTimerSec > 0.35) {
                    this.startNewGame(0);
                }
            } else if (this.mode == GameScreenMode.Automap) {
                if (automapEdge || abDown) {
                    this.mode = GameScreenMode.Playing;
                }
            } else if (this.mode == GameScreenMode.Playing) {
                if (automapEdge) {
                    this.mode = GameScreenMode.Automap;
                } else {
                    this.updatePlaying(dt, aDown, bDown, abDown, p0Down, p2Down, cycleEdge);
                }
            } else if (this.mode == GameScreenMode.LevelClear) {
                if (this.modeTimerSec > 2.8 || ((aDown || bDown) && this.modeTimerSec > 0.5)) {
                    if (this.levelIndex + 1 < NUM_LEVELS) {
                        this.loadBuiltinLevel(this.levelIndex + 1);
                        this.mode = GameScreenMode.Playing;
                        this.modeTimerSec = 0;
                    } else {
                        this.mode = GameScreenMode.Victory;
                        this.modeTimerSec = 0;
                    }
                }
            } else if (this.mode == GameScreenMode.GameOver || this.mode == GameScreenMode.Victory) {
                if ((aDown || bDown) && this.modeTimerSec > 0.6) {
                    this.startNewGame(0);
                }
            }

            this.renderAll();
        }

        private updatePlaying(
            dt: number,
            aDown: boolean,
            bDown: boolean,
            abDown: boolean,
            p0Down: boolean,
            p2Down: boolean,
            cycleEdge: boolean
        ): void {
            if (this.player.hurtFlashSec > 0) {
                this.player.hurtFlashSec -= dt;
                if (this.player.hurtFlashSec < 0) this.player.hurtFlashSec = 0;
            }
            if (this.player.cooldownSec > 0) {
                this.player.cooldownSec -= dt;
                if (this.player.cooldownSec < 0) this.player.cooldownSec = 0;
            }
            if (this.player.recoilTicks > 0 && this.player.cooldownSec <= 0) {
                this.player.recoilTicks--;
            }

            if (cycleEdge) {
                this.cycleWeapon();
            }

            // Turning & Movement depending on selected control scheme
            let moveFwd = 0;
            let moveStrafe = 0;
            let turnRad = 0;
            let wantsFire = false;

            if (activeConfig.controlScheme == ControlScheme.ButtonsCompact) {
                if (aDown && !bDown) turnRad -= TURN_SPEED * dt;
                if (bDown && !aDown) moveFwd += 1.0;
                if (abDown) wantsFire = true;
            } else {
                const ax = input.acceleration(Dimension.X);
                if (Math.abs(ax) > TILT_DEADZONE) {
                    const sign = ax > 0 ? 1 : -1;
                    const mag = clampNum((Math.abs(ax) - TILT_DEADZONE) / (TILT_MAX - TILT_DEADZONE), 0, 1);
                    turnRad += sign * mag * TURN_SPEED * dt;
                }
                if (aDown && !bDown) moveFwd += 1.0;
                if (bDown && !aDown) moveFwd -= 1.0;
                if (p0Down) moveStrafe -= 1.0;
                if (p2Down) moveStrafe += 1.0;
                if (abDown) wantsFire = true;
            }

            const deltaAngleIdx = Math.round((turnRad / 6.2831853) * ANGLE_360);
            this.player.angleIdx = wrapAngleIdx(this.player.angleIdx + deltaAngleIdx);

            const dirX = fastCos(this.player.angleIdx);
            const dirY = fastSin(this.player.angleIdx);
            const rightX = -dirY;
            const rightY = dirX;

            const vx = (dirX * moveFwd * MOVE_SPEED + rightX * moveStrafe * STRAFE_SPEED) * dt;
            const vy = (dirY * moveFwd * MOVE_SPEED + rightY * moveStrafe * STRAFE_SPEED) * dt;

            if (Math.abs(vx) > 0.0001 || Math.abs(vy) > 0.0001) {
                this.player.bobPhase += dt * 11.0;
                if (this.canWalkTo(this.player.x + vx, this.player.y, PLAYER_RADIUS)) {
                    this.player.x += vx;
                }
                if (this.canWalkTo(this.player.x, this.player.y + vy, PLAYER_RADIUS)) {
                    this.player.y += vy;
                }
                this.revealAroundPlayer();
                this.tryUnlockNearbyDoors();
            }

            if (wantsFire) {
                this.fireCurrentWeapon();
            }

            // Animate sliding doors
            for (let i = 0; i < this.doors.length; i++) {
                const d = this.doors[i];
                if (d.opening && d.openFraction < 1.0) {
                    d.openFraction += dt * 1.4;
                    if (d.openFraction > 1.0) d.openFraction = 1.0;
                }
            }

            this.updateProjectiles(dt);
            this.updateEnemies(dt);
            this.updatePickups();

            // Check Exit Portal
            const pgx = Math.floor(this.player.x);
            const pgy = Math.floor(this.player.y);
            if (pgx >= 0 && pgx < MAP_W && pgy >= 0 && pgy < MAP_H) {
                if (this.grid[pgy][pgx] == TileKind.ExitPortal) {
                    this.player.score += 250 * (this.levelIndex + 1);
                    this.sfx.play(SoundCue.LevelClear);
                    this.mode = GameScreenMode.LevelClear;
                    this.modeTimerSec = 0;
                }
            }

            if (this.player.health <= 0) {
                this.mode = GameScreenMode.GameOver;
                this.modeTimerSec = 0;
            }

            // Optional Radio Co-op Telemetry Broadcast
            if (activeConfig.radioMultiplayer) {
                this.radioSyncTimerSec += dt;
                if (this.radioSyncTimerSec >= 0.15) {
                    this.radioSyncTimerSec = 0;
                    const px10 = Math.round(this.player.x * 10);
                    const py10 = Math.round(this.player.y * 10);
                    radio.sendValue("px", px10);
                    radio.sendValue("py", py10);
                }
            }
        }

        private updateProjectiles(dt: number): void {
            for (let i = 0; i < MAX_PROJECTILES; i++) {
                const p = this.projectiles[i];
                if (!p.active) continue;

                p.lifeSec -= dt;
                if (p.lifeSec <= 0) {
                    p.active = false;
                    continue;
                }

                const nx = p.x + p.vx * dt;
                const ny = p.y + p.vy * dt;
                const gx = Math.floor(nx);
                const gy = Math.floor(ny);

                if (this.isTileBlocking(gx, gy)) {
                    p.active = false;
                    continue;
                }

                p.x = nx;
                p.y = ny;

                if (p.fromPlayer) {
                    for (let e = 0; e < MAX_ENEMIES; e++) {
                        const enemy = this.enemies[e];
                        if (!enemy.active || enemy.state == EnemyAIState.Dead) continue;
                        if (distSq(enemy.x, enemy.y, p.x, p.y) < 0.18) {
                            p.active = false;
                            enemy.hp -= p.damage;
                            if (enemy.hp <= 0) {
                                enemy.hp = 0;
                                enemy.state = EnemyAIState.Dead;
                                this.player.kills++;
                                this.player.score += enemy.kind == EnemyKind.Baron ? 250 : 100;
                                this.sfx.play(SoundCue.EnemyDie);
                            } else {
                                enemy.state = EnemyAIState.Pain;
                                enemy.stateTimer = 0.16;
                                this.sfx.play(SoundCue.EnemyHit);
                            }
                            break;
                        }
                    }
                } else {
                    if (distSq(this.player.x, this.player.y, p.x, p.y) < 0.11) {
                        p.active = false;
                        this.player.applyDamage(p.damage);
                        this.sfx.play(SoundCue.PlayerHurt);
                    }
                }
            }
        }

        private updateEnemies(dt: number): void {
            for (let i = 0; i < MAX_ENEMIES; i++) {
                const e = this.enemies[i];
                if (!e.active) continue;

                const dx = this.player.x - e.x;
                const dy = this.player.y - e.y;
                const d = Math.sqrt(dx * dx + dy * dy);
                e.distCache = d;

                e.animTimer += dt;
                if (e.animTimer >= 0.28) {
                    e.animTimer = 0;
                    e.animFrame = (e.animFrame + 1) & 1;
                }

                if (e.attackTimer > 0) e.attackTimer -= dt;
                if (e.state == EnemyAIState.Dead) continue;

                if (e.state == EnemyAIState.Pain) {
                    e.stateTimer -= dt;
                    if (e.stateTimer <= 0) e.state = EnemyAIState.Chase;
                    continue;
                }

                const visible = d < 11.5 && this.hasLineOfSight(e.x, e.y, this.player.x, this.player.y);
                if (e.state == EnemyAIState.Idle && visible) {
                    e.state = EnemyAIState.Chase;
                }

                if (e.state == EnemyAIState.Chase) {
                    if (!visible) {
                        if (d > 14.5) e.state = EnemyAIState.Idle;
                        continue;
                    }

                    let spd = 1.5;
                    if (e.kind == EnemyKind.Demon) spd = 2.2;
                    else if (e.kind == EnemyKind.Baron) spd = 1.25;
                    else if (e.kind == EnemyKind.Caco) spd = 1.65;

                    const stopDist = e.kind == EnemyKind.Demon ? 0.85 : 3.2;
                    if (d > stopDist && d > 0.001) {
                        const sx = (dx / d) * spd * dt;
                        const sy = (dy / d) * spd * dt;
                        if (this.canWalkTo(e.x + sx, e.y, 0.24)) e.x += sx;
                        if (this.canWalkTo(e.x, e.y + sy, 0.24)) e.y += sy;
                    }

                    if (e.attackTimer <= 0 && d < 8.5) {
                        if (e.kind == EnemyKind.Demon && d < 1.25) {
                            e.attackTimer = 1.05;
                            this.player.applyDamage(12);
                            this.sfx.play(SoundCue.PlayerHurt);
                        } else if (e.kind != EnemyKind.Demon) {
                            e.attackTimer = e.kind == EnemyKind.Baron ? 1.25 : 1.65;
                            const aimIdx = radToAngleIdx(Math.atan2(dy, dx));
                            const dmg = e.kind == EnemyKind.Baron ? 16 : 9;
                            this.spawnProjectile(false, e.x, e.y, aimIdx, 7.2, dmg);
                        }
                    }
                }
            }
        }

        private updatePickups(): void {
            for (let i = 0; i < MAX_PICKUPS; i++) {
                const pk = this.pickups[i];
                if (!pk.active) continue;
                if (distSq(this.player.x, this.player.y, pk.x, pk.y) < 0.22) {
                    let took = false;
                    if (pk.kind == PickupKind.Medkit && this.player.health < MAX_HEALTH) {
                        this.player.health = clampInt(this.player.health + pk.amount, 0, MAX_HEALTH);
                        took = true;
                    } else if (pk.kind == PickupKind.Armor && this.player.armor < MAX_ARMOR) {
                        this.player.armor = clampInt(this.player.armor + pk.amount, 0, MAX_ARMOR);
                        took = true;
                    } else if (pk.kind == PickupKind.Shells && this.player.shells < MAX_SHELLS) {
                        this.player.shells = clampInt(this.player.shells + pk.amount, 0, MAX_SHELLS);
                        took = true;
                    } else if (pk.kind == PickupKind.Cells && this.player.cells < MAX_CELLS) {
                        this.player.cells = clampInt(this.player.cells + pk.amount, 0, MAX_CELLS);
                        took = true;
                    } else if (pk.kind == PickupKind.BlueKey) {
                        this.player.hasBlueKey = true;
                        took = true;
                    } else if (pk.kind == PickupKind.RedKey) {
                        this.player.hasRedKey = true;
                        took = true;
                    }

                    if (took) {
                        pk.active = false;
                        this.player.score += 50;
                        this.sfx.play(SoundCue.Pickup);
                    }
                }
            }
        }

        private renderAll(): void {
            if (this.mode == GameScreenMode.Automap) {
                this.hud.renderAutomap(this.fb, this.grid, this.explored, this.player, this.enemies, this.levelName);
            } else {
                this.fb.clear();
                this.raycaster.renderScene(
                    this.fb,
                    this.grid,
                    this.doors,
                    this.player.x,
                    this.player.y,
                    this.player.angleIdx,
                    this.player.bobPhase
                );

                // Sort & render enemies back-to-front
                const drawn: boolean[] = [];
                for (let i = 0; i < MAX_ENEMIES; i++) drawn.push(false);
                for (let pass = 0; pass < MAX_ENEMIES; pass++) {
                    let bestIdx = -1;
                    let bestDist = -1;
                    for (let i = 0; i < MAX_ENEMIES; i++) {
                        if (!this.enemies[i].active || drawn[i]) continue;
                        if (this.enemies[i].distCache > bestDist) {
                            bestDist = this.enemies[i].distCache;
                            bestIdx = i;
                        }
                    }
                    if (bestIdx < 0) break;
                    drawn[bestIdx] = true;

                    const e = this.enemies[bestIdx];
                    const spr = resolveEnemySprite(e.kind, e.state, e.animFrame);
                    const shiftY = e.state == EnemyAIState.Dead ? 0.32 : 0.0;
                    this.raycaster.drawProjectedSprite(
                        this.fb,
                        spr,
                        e.x,
                        e.y,
                        this.player.x,
                        this.player.y,
                        this.player.angleIdx,
                        1.0,
                        shiftY
                    );
                }

                // Render active pickups
                for (let i = 0; i < MAX_PICKUPS; i++) {
                    const pk = this.pickups[i];
                    if (!pk.active) continue;
                    const spr = resolvePickupSprite(pk.kind);
                    this.raycaster.drawProjectedSprite(
                        this.fb,
                        spr,
                        pk.x,
                        pk.y,
                        this.player.x,
                        this.player.y,
                        this.player.angleIdx,
                        2.1,
                        0.28
                    );
                }

                // Render active fireballs/projectiles
                const fbSpr = resolveProjectileSprite();
                for (let i = 0; i < MAX_PROJECTILES; i++) {
                    const pr = this.projectiles[i];
                    if (!pr.active) continue;
                    this.raycaster.drawProjectedSprite(
                        this.fb,
                        fbSpr,
                        pr.x,
                        pr.y,
                        this.player.x,
                        this.player.y,
                        this.player.angleIdx,
                        3.0,
                        0.0
                    );
                }

                if (this.mode == GameScreenMode.Playing || this.mode == GameScreenMode.Paused) {
                    this.hud.renderWeapon(this.fb, this.player);
                    this.hud.renderStatusBar(this.fb, this.player, this.currentFps);
                }
                if (this.mode != GameScreenMode.Playing) {
                    this.hud.renderModal(this.fb, this.mode, this.levelName, this.player);
                }
            }

            if (activeConfig.displayTarget == DisplayTarget.Both || activeConfig.displayTarget == DisplayTarget.OledOnly) {
                this.oled.present(this.fb);
            }
            if (activeConfig.displayTarget == DisplayTarget.Both || activeConfig.displayTarget == DisplayTarget.LedOnly) {
                this.fb.presentToLedMatrix();
            }
        }
    }

    let singletonEngine: DoomGameController = null;

    function getEngine(): DoomGameController {
        if (!singletonEngine) {
            singletonEngine = new DoomGameController();
        }
        return singletonEngine;
    }

    //% blockId="microdoom_run_step"
    //% block="step DOOM engine frame"
    //% weight=100
    export function stepDoomFrame(): void {
        getEngine().stepFrame();
    }

    //% blockId="microdoom_start_game"
    //% block="start DOOM at level %levelIndex"
    //% levelIndex.min=0 levelIndex.max=2 levelIndex.defl=0
    //% weight=95
    export function startDoom(levelIndex: number): void {
        getEngine().startNewGame(levelIndex);
    }

    //% blockId="microdoom_set_display"
    //% block="set DOOM display output to %target | I2C address %addr"
    //% target.defl=DisplayTarget.Both
    //% addr.defl=60
    //% weight=90
    export function configureDisplay(target: DisplayTarget, addr: number = 0x3C): void {
        activeConfig.displayTarget = target;
        activeConfig.oledAddress = addr;
        if (target != DisplayTarget.LedOnly) {
            getEngine().oled.init(addr);
        }
    }

    //% blockId="microdoom_set_controls"
    //% block="set DOOM controls to %scheme"
    //% scheme.defl=ControlScheme.TiltHybrid
    //% weight=85
    export function configureControls(scheme: ControlScheme): void {
        activeConfig.controlScheme = scheme;
    }

    //% blockId="microdoom_equip_weapon"
    //% block="equip DOOM weapon %weapon"
    //% weapon.defl=WeaponId.Shotgun
    //% weight=80
    export function equipWeapon(weapon: WeaponId): void {
        getEngine().player.weapon = weapon;
    }

    //% blockId="microdoom_spawn_enemy"
    //% block="spawn %kind at x %x y %y with HP %hp"
    //% x.defl=5 y.defl=5 hp.defl=40
    //% weight=75
    export function spawnCustomEnemy(kind: EnemyKind, x: number, y: number, hp: number): void {
        const eng = getEngine();
        for (let i = 0; i < MAX_ENEMIES; i++) {
            const e = eng.enemies[i];
            if (!e.active) {
                e.active = true;
                e.kind = kind;
                e.state = EnemyAIState.Idle;
                e.x = x;
                e.y = y;
                e.hp = hp;
                e.maxHp = hp;
                return;
            }
        }
    }

    //% blockId="microdoom_toggle_automap"
    //% block="toggle DOOM automap"
    //% weight=70
    export function toggleAutomap(): void {
        const eng = getEngine();
        if (eng.mode == GameScreenMode.Playing) eng.mode = GameScreenMode.Automap;
        else if (eng.mode == GameScreenMode.Automap) eng.mode = GameScreenMode.Playing;
    }

    //% blockId="microdoom_enable_radio"
    //% block="enable DOOM radio telemetry on group %group"
    //% group.min=0 group.max=255 group.defl=66
    //% weight=65
    export function enableRadioLink(group: number): void {
        activeConfig.radioMultiplayer = true;
        activeConfig.radioGroup = clampInt(group, 0, 255);
        radio.setGroup(activeConfig.radioGroup);
    }

    //% blockId="microdoom_get_health"
    //% block="DOOM player health"
    //% weight=60
    export function playerHealth(): number {
        return getEngine().player.health;
    }

    //% blockId="microdoom_get_kills"
    //% block="DOOM player kills"
    //% weight=55
    export function playerKills(): number {
        return getEngine().player.kills;
    }
}
