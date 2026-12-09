// 128x64 Monochrome Page-Aligned Framebuffer with Bayer Ordered Dithering
// Directly matches SSD1306 GDDRAM layout (8 pages x 128 bytes = 1024 bytes)

namespace microdoom {
    const BAYER4: number[][] = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5]
    ];

    const GLYPHS_5X7: { [ch: string]: number[] } = {
        " ": [0, 0, 0, 0, 0, 0, 0],
        ":": [0, 2, 2, 0, 2, 2, 0],
        "-": [0, 0, 0, 14, 0, 0, 0],
        "+": [0, 4, 4, 31, 4, 4, 0],
        "!": [2, 2, 2, 2, 2, 0, 2],
        "/": [1, 1, 2, 4, 8, 16, 0],
        "%": [25, 25, 2, 4, 8, 19, 19],
        ".": [0, 0, 0, 0, 0, 6, 6],
        "0": [14, 17, 19, 21, 25, 17, 14],
        "1": [4, 12, 4, 4, 4, 4, 14],
        "2": [14, 17, 1, 6, 8, 16, 31],
        "3": [30, 1, 1, 14, 1, 1, 30],
        "4": [2, 6, 10, 18, 31, 2, 2],
        "5": [31, 16, 30, 1, 1, 17, 14],
        "6": [14, 16, 30, 17, 17, 17, 14],
        "7": [31, 1, 2, 4, 8, 8, 8],
        "8": [14, 17, 17, 14, 17, 17, 14],
        "9": [14, 17, 17, 15, 1, 2, 12],
        "A": [14, 17, 17, 31, 17, 17, 17],
        "B": [30, 17, 17, 30, 17, 17, 30],
        "C": [14, 17, 16, 16, 16, 17, 14],
        "D": [28, 18, 17, 17, 17, 18, 28],
        "E": [31, 16, 16, 30, 16, 16, 31],
        "F": [31, 16, 16, 30, 16, 16, 16],
        "G": [14, 17, 16, 23, 17, 17, 15],
        "H": [17, 17, 17, 31, 17, 17, 17],
        "I": [14, 4, 4, 4, 4, 4, 14],
        "J": [7, 2, 2, 2, 18, 18, 12],
        "K": [17, 18, 20, 24, 20, 18, 17],
        "L": [16, 16, 16, 16, 16, 16, 31],
        "M": [17, 27, 21, 21, 17, 17, 17],
        "N": [17, 25, 21, 19, 17, 17, 17],
        "O": [14, 17, 17, 17, 17, 17, 14],
        "P": [30, 17, 17, 30, 16, 16, 16],
        "Q": [14, 17, 17, 17, 21, 18, 13],
        "R": [30, 17, 17, 30, 20, 18, 17],
        "S": [15, 16, 16, 14, 1, 1, 30],
        "T": [31, 4, 4, 4, 4, 4, 4],
        "U": [17, 17, 17, 17, 17, 17, 14],
        "V": [17, 17, 17, 17, 17, 10, 4],
        "W": [17, 17, 17, 21, 21, 27, 17],
        "X": [17, 17, 10, 4, 10, 17, 17],
        "Y": [17, 17, 10, 4, 4, 4, 4],
        "Z": [31, 1, 2, 4, 8, 16, 31]
    };

    export class Framebuffer {
        public buffer: Buffer;

        constructor() {
            this.buffer = pins.createBuffer(1024);
            this.clear();
        }

        public clear(): void {
            this.buffer.fill(0);
        }

        private shouldLight(x: number, y: number, shade: number): boolean {
            if (shade <= 0) return false;
            if (shade >= 3) return true;
            const threshold = shade == 1 ? 4 : 11;
            return BAYER4[y & 3][x & 3] < threshold;
        }

        public setBit(x: number, y: number, on: boolean): void {
            if (x < 0 || x >= SCREEN_W || y < 0 || y >= SCREEN_H) return;
            const idx = ((y >> 3) << 7) + x;
            const mask = 1 << (y & 7);
            const cur = this.buffer.getUint8(idx);
            if (on) {
                this.buffer.setUint8(idx, cur | mask);
            } else {
                this.buffer.setUint8(idx, cur & ~mask);
            }
        }

        public getBit(x: number, y: number): boolean {
            if (x < 0 || x >= SCREEN_W || y < 0 || y >= SCREEN_H) return false;
            const idx = ((y >> 3) << 7) + x;
            const mask = 1 << (y & 7);
            return (this.buffer.getUint8(idx) & mask) != 0;
        }

        public setPixel(x: number, y: number, shade: number = 3): void {
            if (x < 0 || x >= SCREEN_W || y < 0 || y >= SCREEN_H) return;
            this.setBit(x, y, this.shouldLight(x, y, shade));
        }

        public drawLine(x0: number, y0: number, x1: number, y1: number, shade: number = 3): void {
            let cx = Math.floor(x0);
            let cy = Math.floor(y0);
            const tx = Math.floor(x1);
            const ty = Math.floor(y1);
            const dx = Math.abs(tx - cx);
            const dy = Math.abs(ty - cy);
            const sx = cx < tx ? 1 : -1;
            const sy = cy < ty ? 1 : -1;
            let err = dx - dy;

            while (true) {
                this.setPixel(cx, cy, shade);
                if (cx == tx && cy == ty) break;
                const e2 = err << 1;
                if (e2 > -dy) {
                    err -= dy;
                    cx += sx;
                }
                if (e2 < dx) {
                    err += dx;
                    cy += sy;
                }
            }
        }

        public drawRect(x: number, y: number, w: number, h: number, shade: number = 3): void {
            if (w <= 0 || h <= 0) return;
            this.drawLine(x, y, x + w - 1, y, shade);
            this.drawLine(x, y + h - 1, x + w - 1, y + h - 1, shade);
            this.drawLine(x, y, x, y + h - 1, shade);
            this.drawLine(x + w - 1, y, x + w - 1, y + h - 1, shade);
        }

        public fillRect(x: number, y: number, w: number, h: number, shade: number = 3): void {
            const x0 = clampInt(x, 0, SCREEN_W - 1);
            const y0 = clampInt(y, 0, SCREEN_H - 1);
            const x1 = clampInt(x + w - 1, 0, SCREEN_W - 1);
            const y1 = clampInt(y + h - 1, 0, SCREEN_H - 1);
            for (let py = y0; py <= y1; py++) {
                for (let px = x0; px <= x1; px++) {
                    this.setPixel(px, py, shade);
                }
            }
        }

        public drawChar(x: number, y: number, ch: string, shade: number = 3, scale: number = 1): void {
            const upper = ch.toUpperCase();
            const glyph = GLYPHS_5X7[upper] || GLYPHS_5X7[" "];
            const s = scale < 1 ? 1 : scale;
            for (let r = 0; r < 7; r++) {
                const rowBits = glyph[r];
                for (let c = 0; c < 5; c++) {
                    if ((rowBits & (1 << (4 - c))) != 0) {
                        if (s == 1) {
                            this.setPixel(x + c, y + r, shade);
                        } else {
                            this.fillRect(x + c * s, y + r * s, s, s, shade);
                        }
                    }
                }
            }
        }

        public drawText(x: number, y: number, text: string, shade: number = 3, scale: number = 1): void {
            const s = scale < 1 ? 1 : scale;
            const step = 6 * s;
            let cx = x;
            for (let i = 0; i < text.length; i++) {
                this.drawChar(cx, y, text.charAt(i), shade, s);
                cx += step;
            }
        }

        public drawInt(x: number, y: number, value: number, shade: number = 3, scale: number = 1): void {
            this.drawText(x, y, Math.floor(value).toString(), shade, scale);
        }

        public drawWallColumn(
            col: number,
            drawStart: number,
            drawEnd: number,
            tileId: number,
            texX: number,
            light: number,
            doorOpenFraction: number
        ): void {
            if (col < 0 || col >= SCREEN_W) return;
            const y0 = clampInt(drawStart, 0, VIEW_H - 1);
            const y1 = clampInt(drawEnd, 0, VIEW_H - 1);
            const tx = clampInt(texX, 0, 15);

            // Sliding door offset check
            if ((tileId == TileKind.LockedDoorBlue || tileId == TileKind.LockedDoorRed) && doorOpenFraction > 0) {
                const openCols = Math.floor(doorOpenFraction * 16);
                if (tx < openCols) return;
            }

            let shade = 3;
            if (light < 0.28) shade = 1;
            else if (light < 0.65) shade = 2;

            const span = (drawEnd - drawStart) > 0 ? (drawEnd - drawStart) : 1;
            for (let y = y0; y <= y1; y++) {
                const ty = clampInt(Math.floor(((y - drawStart) * 16) / span), 0, 15);
                let lit = false;

                if (tileId == TileKind.StoneWall) {
                    const rowBlock = ty >> 2;
                    const offX = (rowBlock & 1) == 0 ? tx : ((tx + 8) & 15);
                    lit = (ty & 3) == 0 || (offX & 7) == 0;
                } else if (tileId == TileKind.TechPanel) {
                    lit = (tx == 0 || tx == 15 || ty == 0 || ty == 15) ||
                          ((tx >= 4 && tx <= 11) && (ty % 3 == 1));
                } else if (tileId == TileKind.BloodBrick) {
                    const wave = (tx * 3 + ty * 5) & 15;
                    lit = wave < 5 || tx == 7;
                } else if (tileId == TileKind.LockedDoorBlue || tileId == TileKind.LockedDoorRed) {
                    lit = (tx & 3) == 0 || ty == 3 || ty == 12 || (tx == 7 && ty >= 6 && ty <= 9);
                } else if (tileId == TileKind.SecretWall) {
                    lit = ((tx + ty) & 3) == 0;
                } else {
                    lit = ((tx + ty) & 1) == 0;
                }

                this.setPixel(col, y, lit ? shade : 0);
            }
        }

        public presentToLedMatrix(): void {
            const cellW = 25;
            const cellH = 12;
            for (let gy = 0; gy < 5; gy++) {
                for (let gx = 0; gx < 5; gx++) {
                    let active = 0;
                    let total = 0;
                    const xStart = gx * cellW;
                    const yStart = gy * cellH;
                    for (let y = yStart; y < yStart + cellH; y += 2) {
                        for (let x = xStart; x < xStart + cellW; x += 2) {
                            total++;
                            if (this.getBit(x, y)) active++;
                        }
                    }
                    const brightness = total > 0 ? clampInt((active * 255) / total, 0, 255) : 0;
                    led.plotBrightness(gx, gy, brightness);
                }
            }
        }
    }
}
