// DDA 3D Raycasting Pipeline, Sliding Door Registry & Z-Buffered Sprite Projector

namespace microdoom {
    export class DoorRecord {
        public gx: number;
        public gy: number;
        public openFraction: number; // 0.0 = closed, 1.0 = fully open
        public opening: boolean;

        constructor(gx: number, gy: number) {
            this.gx = gx;
            this.gy = gy;
            this.openFraction = 0.0;
            this.opening = false;
        }
    }

    export class RaycastRenderer {
        public zBuffer: number[];

        constructor() {
            this.zBuffer = [];
            for (let i = 0; i < SCREEN_W; i++) {
                this.zBuffer.push(24.0);
            }
        }

        private findDoorOpenFraction(doors: DoorRecord[], gx: number, gy: number): number {
            for (let i = 0; i < doors.length; i++) {
                if (doors[i].gx == gx && doors[i].gy == gy) {
                    return doors[i].openFraction;
                }
            }
            return 0.0;
        }

        public renderScene(
            fb: Framebuffer,
            grid: number[][],
            doors: DoorRecord[],
            playerX: number,
            playerY: number,
            playerAngleIdx: number,
            bobPhase: number
        ): void {
            const dirX = fastCos(playerAngleIdx);
            const dirY = fastSin(playerAngleIdx);
            const fovScale = 0.57735 * activeConfig.fovMultiplier; // tan(30 deg)
            const planeX = -dirY * fovScale;
            const planeY = dirX * fovScale;
            const bobY = Math.round(Math.sin(bobPhase) * 1.8);

            for (let x = 0; x < SCREEN_W; x++) {
                const camX = (2.0 * x) / SCREEN_W - 1.0;
                const rayDirX = dirX + planeX * camX;
                const rayDirY = dirY + planeY * camX;

                let mapX = Math.floor(playerX);
                let mapY = Math.floor(playerY);

                const deltaDistX = Math.abs(rayDirX) < 0.00001 ? 1e10 : Math.abs(1.0 / rayDirX);
                const deltaDistY = Math.abs(rayDirY) < 0.00001 ? 1e10 : Math.abs(1.0 / rayDirY);

                let stepX = 0;
                let stepY = 0;
                let sideDistX = 0;
                let sideDistY = 0;

                if (rayDirX < 0) {
                    stepX = -1;
                    sideDistX = (playerX - mapX) * deltaDistX;
                } else {
                    stepX = 1;
                    sideDistX = (mapX + 1.0 - playerX) * deltaDistX;
                }

                if (rayDirY < 0) {
                    stepY = -1;
                    sideDistY = (playerY - mapY) * deltaDistY;
                } else {
                    stepY = 1;
                    sideDistY = (mapY + 1.0 - playerY) * deltaDistY;
                }

                let hitTile = 0;
                let side = 0;
                let doorFrac = 0;
                let steps = 0;

                while (hitTile == 0 && steps < 48) {
                    steps++;
                    if (sideDistX < sideDistY) {
                        sideDistX += deltaDistX;
                        mapX += stepX;
                        side = 0;
                    } else {
                        sideDistY += deltaDistY;
                        mapY += stepY;
                        side = 1;
                    }

                    if (mapX < 0 || mapX >= MAP_W || mapY < 0 || mapY >= MAP_H) {
                        hitTile = TileKind.StoneWall;
                        break;
                    }

                    const tile = grid[mapY][mapX];
                    if (tile != TileKind.Empty && tile != TileKind.ExitPortal) {
                        if (tile == TileKind.LockedDoorBlue || tile == TileKind.LockedDoorRed) {
                            const frac = this.findDoorOpenFraction(doors, mapX, mapY);
                            if (frac >= 0.92) {
                                continue; // Fully open door lets rays pass through
                            }
                            doorFrac = frac;
                        }
                        hitTile = tile;
                    }
                }

                let perpDist = 0;
                if (side == 0) {
                    const denom = Math.abs(rayDirX) < 0.00001 ? 0.00001 : rayDirX;
                    perpDist = (mapX - playerX + (1 - stepX) * 0.5) / denom;
                } else {
                    const denom = Math.abs(rayDirY) < 0.00001 ? 0.00001 : rayDirY;
                    perpDist = (mapY - playerY + (1 - stepY) * 0.5) / denom;
                }

                if (perpDist < 0.06) perpDist = 0.06;
                if (perpDist > 24.0) perpDist = 24.0;
                this.zBuffer[x] = perpDist;

                const lineH = Math.floor(VIEW_H / perpDist);
                const drawStart = -Math.floor(lineH / 2) + HALF_VIEW_H + bobY;
                const drawEnd = Math.floor(lineH / 2) + HALF_VIEW_H + bobY;

                // Subtle ceiling & floor perspective stippling
                for (let y = 0; y < drawStart && y < VIEW_H; y++) {
                    if (((y + x) & 7) == 0) fb.setPixel(x, y, 1);
                }
                for (let y = drawEnd + 1; y < VIEW_H; y++) {
                    if (((y * 3 + x) & 5) == 0) fb.setPixel(x, y, 1);
                }

                let wallX = side == 0 ? (playerY + perpDist * rayDirY) : (playerX + perpDist * rayDirX);
                wallX -= Math.floor(wallX);
                let texX = Math.floor(wallX * 16);
                if (side == 0 && rayDirX > 0) texX = 15 - texX;
                if (side == 1 && rayDirY < 0) texX = 15 - texX;

                let light = 1.0 - (perpDist / 13.5);
                if (side == 1) light *= 0.72;
                light = clampNum(light, 0.15, 1.0);

                fb.drawWallColumn(x, drawStart, drawEnd, hitTile, texX, light, doorFrac);
            }
        }

        public drawProjectedSprite(
            fb: Framebuffer,
            sheet: SpriteSheet,
            worldX: number,
            worldY: number,
            playerX: number,
            playerY: number,
            playerAngleIdx: number,
            scaleDivisor: number = 1.0,
            verticalShiftRatio: number = 0.0
        ): void {
            const dx = worldX - playerX;
            const dy = worldY - playerY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 0.25 || dist > 18.0) return;

            const angIdx = radToAngleIdx(Math.atan2(dy, dx));
            const relAngleIdx = angleDiffIdx(angIdx, playerAngleIdx);
            const halfFov = Math.round(HALF_FOV * activeConfig.fovMultiplier);
            if (Math.abs(relAngleIdx) > halfFov + 45) return;

            const screenCenterX = ((relAngleIdx / halfFov) * 0.5 + 0.5) * SCREEN_W;
            const sprH = clampInt(Math.floor(VIEW_H / (dist * scaleDivisor)), 4, VIEW_H * 2);
            const sprW = sprH;

            const shiftPx = Math.floor(sprH * verticalShiftRatio);
            const drawStartY = HALF_VIEW_H - Math.floor(sprH / 2) + shiftPx;
            const drawEndY = drawStartY + sprH;
            const startX = Math.floor(screenCenterX - sprW / 2);

            const shade = dist > 8.5 ? 1 : (dist > 4.2 ? 2 : 3);

            for (let sx = startX; sx < startX + sprW; sx++) {
                if (sx < 0 || sx >= SCREEN_W) continue;
                if (dist >= this.zBuffer[sx]) continue;

                const tx = clampInt(Math.floor(((sx - startX) * sheet.width) / sprW), 0, sheet.width - 1);
                const y0 = clampInt(drawStartY, 0, VIEW_H - 1);
                const y1 = clampInt(drawEndY, 0, VIEW_H - 1);

                for (let sy = y0; sy <= y1; sy++) {
                    const ty = clampInt(Math.floor(((sy - drawStartY) * sheet.height) / sprH), 0, sheet.height - 1);
                    if (sheet.data[ty * sheet.width + tx] != 0) {
                        fb.setPixel(sx, sy, shade);
                    }
                }
            }
        }
    }
}
