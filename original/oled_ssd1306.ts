// Hardware I2C Driver for 128x64 SSD1306 / SH1106 OLED Modules on micro:bit V2

namespace microdoom {
    export class OledDisplay {
        private i2cAddr: number;
        private initialized: boolean;
        private packetBuf: Buffer;

        constructor(addr: number = 0x3C) {
            this.i2cAddr = addr;
            this.initialized = false;
            this.packetBuf = pins.createBuffer(17);
            this.packetBuf.setUint8(0, 0x40); // Data stream control byte
        }

        private sendCmd(cmd: number): void {
            const buf = pins.createBuffer(2);
            buf.setUint8(0, 0x00);
            buf.setUint8(1, cmd);
            pins.i2cWriteBuffer(this.i2cAddr, buf, false);
        }

        public init(addr?: number): void {
            if (addr !== undefined) {
                this.i2cAddr = addr;
            }
            this.sendCmd(0xAE); // Display OFF
            this.sendCmd(0xD5); // Display clock divide
            this.sendCmd(0x80);
            this.sendCmd(0xA8); // Multiplex ratio 64
            this.sendCmd(0x3F);
            this.sendCmd(0xD3); // Display offset 0
            this.sendCmd(0x00);
            this.sendCmd(0x40); // Start line 0
            this.sendCmd(0x8D); // Enable charge pump
            this.sendCmd(0x14);
            this.sendCmd(0x20); // Horizontal addressing mode
            this.sendCmd(0x00);
            this.sendCmd(0xA1); // Segment remap
            this.sendCmd(0xC8); // COM output scan direction
            this.sendCmd(0xDA); // COM pins config
            this.sendCmd(0x12);
            this.sendCmd(0x81); // Contrast
            this.sendCmd(0xCF);
            this.sendCmd(0xD9); // Pre-charge
            this.sendCmd(0xF1);
            this.sendCmd(0xDB); // VCOMH deselect
            this.sendCmd(0x40);
            this.sendCmd(0xA4); // Resume RAM display
            this.sendCmd(0xA6); // Normal display
            this.sendCmd(0xAF); // Display ON
            this.initialized = true;
        }

        public present(fb: Framebuffer): void {
            if (!this.initialized) {
                this.init();
            }
            this.sendCmd(0x21); // Set column range 0..127
            this.sendCmd(0);
            this.sendCmd(127);
            this.sendCmd(0x22); // Set page range 0..7
            this.sendCmd(0);
            this.sendCmd(7);

            const src = fb.buffer;
            for (let offset = 0; offset < 1024; offset += 16) {
                for (let i = 0; i < 16; i++) {
                    this.packetBuf.setUint8(1 + i, src.getUint8(offset + i));
                }
                pins.i2cWriteBuffer(this.i2cAddr, this.packetBuf, false);
            }
        }
    }
}
