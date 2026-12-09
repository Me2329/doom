// MicroDOOM Configuration, Constants & Core Enums
// Compatible with Static TypeScript (MakeCode micro:bit PXT)

namespace microdoom {
    export const ENGINE_VERSION = "1.0.0";

    // Display Resolution (128x64 I2C SSD1306 OLED + 5x5 LED Fallback)
    export const SCREEN_W = 128;
    export const SCREEN_H = 64;
    export const VIEW_H = 54;       // Top 54px = 3D viewport, bottom 10px = HUD status bar
    export const HALF_VIEW_H = 27;

    // Map & Level Constants
    export const MAP_W = 16;
    export const MAP_H = 16;
    export const NUM_LEVELS = 3;

    // Angle System: 1024 units = full circle (360 degrees)
    // Fixed-point lookup tables eliminate costly runtime trig calls on nRF52833
    export const ANGLE_360 = 1024;
    export const ANGLE_180 = 512;
    export const ANGLE_90 = 256;
    export const ANGLE_60 = 170;    // ~60 deg FOV
    export const HALF_FOV = 85;     // ~30 deg half FOV
    export const ANGLE_MASK = 1023;

    // Fixed-Point Scale (Q8.8 / 256 scale)
    export const FP_SHIFT = 8;
    export const FP_ONE = 256;

    // Gameplay Limits
    export const MAX_ENEMIES = 12;
    export const MAX_PROJECTILES = 16;
    export const MAX_PICKUPS = 12;
    export const MAX_DOORS = 8;

    // Player Tuning
    export const PLAYER_RADIUS = 0.24;
    export const MOVE_SPEED = 3.5;
    export const STRAFE_SPEED = 2.9;
    export const TURN_SPEED = 2.7;
    export const TILT_DEADZONE = 210;
    export const TILT_MAX = 920;

    export const START_HEALTH = 100;
    export const START_ARMOR = 25;
    export const START_SHELLS = 16;
    export const START_CELLS = 40;
    export const MAX_HEALTH = 100;
    export const MAX_ARMOR = 100;
    export const MAX_SHELLS = 50;
    export const MAX_CELLS = 100;

    export enum DisplayTarget {
        //% block="OLED 128x64 + 5x5 LEDs"
        Both = 0,
        //% block="OLED 128x64 Only"
        OledOnly = 1,
        //% block="5x5 LED Matrix Only"
        LedOnly = 2
    }

    export enum WeaponId {
        //% block="Pistol"
        Pistol = 0,
        //% block="Combat Shotgun"
        Shotgun = 1,
        //% block="Plasma Rifle"
        Plasma = 2,
        //% block="Chainsaw"
        Chainsaw = 3
    }

    export enum EnemyKind {
        //% block="Imp"
        Imp = 0,
        //% block="Pinky Demon"
        Demon = 1,
        //% block="Baron of Hell"
        Baron = 2,
        //% block="Cacodemon"
        Caco = 3
    }

    export enum EnemyAIState {
        Idle = 0,
        Chase = 1,
        Attack = 2,
        Pain = 3,
        Dead = 4
    }

    export enum PickupKind {
        //% block="Medkit (+25 HP)"
        Medkit = 0,
        //% block="Green Armor (+25)"
        Armor = 1,
        //% block="Shotgun Shells (+8)"
        Shells = 2,
        //% block="Energy Cells (+20)"
        Cells = 3,
        //% block="Blue Keycard"
        BlueKey = 4,
        //% block="Red Keycard"
        RedKey = 5
    }

    export enum TileKind {
        Empty = 0,
        StoneWall = 1,
        TechPanel = 2,
        BloodBrick = 3,
        LockedDoorBlue = 4,
        ExitPortal = 5,
        LockedDoorRed = 6,
        SecretWall = 7
    }

    export enum GameScreenMode {
        Title = 0,
        Playing = 1,
        Paused = 2,
        Automap = 3,
        LevelClear = 4,
        GameOver = 5,
        Victory = 6
    }

    export enum ControlScheme {
        //% block="Tilt Steer + A/B Move + A+B Fire"
        TiltHybrid = 0,
        //% block="Buttons Only (A=Turn/Move, B=Fire)"
        ButtonsCompact = 1,
        //% block="Pins P0/P1/P2 + A/B Full"
        TouchPins = 2
    }

    export class EngineConfig {
        public displayTarget: DisplayTarget;
        public controlScheme: ControlScheme;
        public oledAddress: number;
        public soundEnabled: boolean;
        public radioMultiplayer: boolean;
        public radioGroup: number;
        public fovMultiplier: number;
        public showFps: boolean;

        constructor() {
            this.displayTarget = DisplayTarget.Both;
            this.controlScheme = ControlScheme.TiltHybrid;
            this.oledAddress = 0x3C;
            this.soundEnabled = true;
            this.radioMultiplayer = false;
            this.radioGroup = 66;
            this.fovMultiplier = 1.0;
            this.showFps = false;
        }
    }

    export let activeConfig = new EngineConfig();
}
