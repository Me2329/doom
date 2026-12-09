// MicroDOOM Entrypoint for BBC micro:bit V2
// Supports both SSD1306 128x64 I2C OLED (addr 0x3C) and the built-in 5x5 LED matrix

microdoom.configureDisplay(microdoom.DisplayTarget.Both, 0x3C)
microdoom.configureControls(microdoom.ControlScheme.TiltHybrid)

basic.forever(function () {
    microdoom.stepDoomFrame()
    basic.pause(20)
})
