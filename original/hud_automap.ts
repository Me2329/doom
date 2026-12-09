// Classic DOOM Status Bar HUD, Weapon Viewmodels & Toggleable Top-Down Automap

namespace microdoom {
    export class HudRenderer {
        public renderWeapon(fb: Framebuffer, player: PlayerAvatar): void {
            const sheet = resolveWeaponSprite(player.weapon);
            const bobX = Math.round(Math.cos(player.bobPhase * 0.5) * 4.0);
            const bobY = Math.round(Math.abs(Math.sin(player.bobPhase * 0.5)) * 3.0);
            const recoilY = player.recoilTicks * 3;

            const drawW = sheet.width * 2;
            const drawH = sheet.height * 2;
            const baseX = Math.floor((SCREEN_W - drawW) / 2) + bobX;
            const baseY = VIEW_H - drawH + 6 + bobY + recoilY;

            // Muzzle flash burst
            if (player.recoilTicks >= 2) {
                const cx = 64 + bobX;
                const cy = baseY - 4;
                fb.drawLine(cx - 9, cy - 5, cx + 9, cy + 3, 3);
                fb.drawLine(cx + 9, cy - 5, cx - 9, cy + 3, 3);
                fb.drawLine(cx, cy - 9, cx, cy + 2, 3);
            }

            for (let py = 0; py < drawH; py++) {
                const sy = baseY + py;
                if (sy < 0 || sy >= VIEW_H) continue;
                const ty = Math.floor((py * sheet.height) / drawH);
                for (let px = 0; px < drawW; px++) {
                    const sx = baseX + px;
                    if (sx < 0 || sx >= SCREEN_W) continue;
                    const tx = Math.floor((px * sheet.width) / drawW);
                    if (sheet.data[ty * sheet.width + tx] != 0) {
                        fb.setPixel(sx, sy, 3);
                    }
                }
            }
        }

        public renderStatusBar(fb: Framebuffer, player: PlayerAvatar, fps: number): void {
            fb.fillRect(0, VIEW_H, SCREEN_W, SCREEN_H - VIEW_H, 0);
            fb.drawLine(0, VIEW_H, SCREEN_W - 1, VIEW_H, 3);

            // Health
            fb.drawText(2, VIEW_H + 2, "HP:", 3, 1);
            fb.drawInt(20, VIEW_H + 2, player.health, 3, 1);

            // Armor
            fb.drawText(44, VIEW_H + 2, "AR:", 3, 1);
            fb.drawInt(62, VIEW_H + 2, player.armor, 3, 1);

            // Ammo / Weapon indicator
            let ammo = 99;
            if (player.weapon == WeaponId.Shotgun) ammo = player.shells;
            else if (player.weapon == WeaponId.Plasma) ammo = player.cells;
            else if (player.weapon == WeaponId.Chainsaw) ammo = 0;

            fb.drawText(86, VIEW_H + 2, "AM:", 3, 1);
            fb.drawInt(104, VIEW_H + 2, ammo, 3, 1);

            // Keycard badges
            if (player.hasBlueKey) {
                fb.fillRect(122, VIEW_H + 2, 4, 3, 3);
            }
            if (player.hasRedKey) {
                fb.drawRect(122, VIEW_H + 6, 4, 3, 3);
            }

            // Damage screen border flash
            if (player.hurtFlashSec > 0) {
                fb.drawRect(0, 0, SCREEN_W, VIEW_H, 3);
                fb.drawRect(1, 1, SCREEN_W - 2, VIEW_H - 2, 2);
            }

            if (activeConfig.showFps) {
                fb.drawInt(2, 2, fps, 3, 1);
            }
        }

        public renderAutomap(
            fb: Framebuffer,
            grid: number[][],
            explored: boolean[][],
            player: PlayerAvatar,
            enemies: EnemyActor[],
            levelName: string
        ): void {
            fb.clear();
            const cell = 3;
            const offX = 8;
            const offY = 4;

            for (let y = 0; y < MAP_H; y++) {
                for (let x = 0; x < MAP_W; x++) {
                    if (!explored[y][x]) continue;
                    const t = grid[y][x];
                    const px = offX + x * cell;
                    const py = offY + y * cell;
                    if (t == TileKind.ExitPortal) {
                        fb.drawRect(px, py, cell, cell, 3);
                    } else if (t == TileKind.LockedDoorBlue || t == TileKind.LockedDoorRed) {
                        fb.fillRect(px, py, cell, cell, 2);
                    } else if (t != TileKind.Empty) {
                        fb.fillRect(px, py, cell, cell, 3);
                    }
                }
            }

            // Active enemies visible in explored sectors
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (!e.active || e.state == EnemyAIState.Dead) continue;
                const ex = Math.floor(e.x);
                const ey = Math.floor(e.y);
                if (ex >= 0 && ex < MAP_W && ey >= 0 && ey < MAP_H && explored[ey][ex]) {
                    fb.setPixel(offX + Math.floor(e.x * cell), offY + Math.floor(e.y * cell), 3);
                }
            }

            // Player position + heading line
            const plX = offX + Math.floor(player.x * cell);
            const plY = offY + Math.floor(player.y * cell);
            const lookX = plX + Math.round(fastCos(player.angleIdx) * 6);
            const lookY = plY + Math.round(fastSin(player.angleIdx) * 6);
            fb.drawLine(plX, plY, lookX, lookY, 3);

            // Side telemetry
            fb.drawText(62, 6, levelName, 3, 1);
            fb.drawText(62, 18, "KILLS:", 2, 1);
            fb.drawInt(98, 18, player.kills, 3, 1);
            fb.drawText(62, 28, "SCORE:", 2, 1);
            fb.drawInt(98, 28, player.score, 3, 1);
            fb.drawText(62, 40, "A+B:BACK", 2, 1);
        }

        public renderModal(fb: Framebuffer, mode: GameScreenMode, levelName: string, player: PlayerAvatar): void {
            fb.fillRect(10, 10, 108, 38, 0);
            fb.drawRect(10, 10, 108, 38, 3);

            if (mode == GameScreenMode.Title) {
                fb.drawText(22, 15, "MICRO DOOM", 3, 1);
                fb.drawText(26, 26, levelName, 2, 1);
                fb.drawText(20, 37, "PRESS A OR B", 3, 1);
            } else if (mode == GameScreenMode.Paused) {
                fb.drawText(38, 16, "PAUSED", 3, 1);
                fb.drawText(20, 30, "A+B TO RESUME", 2, 1);
            } else if (mode == GameScreenMode.LevelClear) {
                fb.drawText(18, 15, "SECTOR CLEAR", 3, 1);
                fb.drawText(20, 28, "SCORE:", 2, 1);
                fb.drawInt(58, 28, player.score, 3, 1);
            } else if (mode == GameScreenMode.GameOver) {
                fb.drawText(30, 15, "YOU DIED", 3, 1);
                fb.drawText(20, 28, "KILLS:", 2, 1);
                fb.drawInt(58, 28, player.kills, 3, 1);
            } else if (mode == GameScreenMode.Victory) {
                fb.drawText(26, 15, "VICTORY!", 3, 1);
                fb.drawText(20, 28, "SCORE:", 2, 1);
                fb.drawInt(58, 28, player.score, 3, 1);
            }
        }
    }
}
