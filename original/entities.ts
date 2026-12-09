// Player State, Enemy State Machines, Projectiles, Pickups & Radio Multiplayer Sync

namespace microdoom {
    export class PlayerAvatar {
        public x: number;
        public y: number;
        public angleIdx: number;
        public health: number;
        public armor: number;
        public shells: number;
        public cells: number;
        public hasBlueKey: boolean;
        public hasRedKey: boolean;
        public weapon: WeaponId;
        public recoilTicks: number;
        public cooldownSec: number;
        public bobPhase: number;
        public kills: number;
        public score: number;
        public hurtFlashSec: number;

        constructor() {
            this.x = 2.5;
            this.y = 2.5;
            this.angleIdx = 0;
            this.health = START_HEALTH;
            this.armor = START_ARMOR;
            this.shells = START_SHELLS;
            this.cells = START_CELLS;
            this.hasBlueKey = false;
            this.hasRedKey = false;
            this.weapon = WeaponId.Pistol;
            this.recoilTicks = 0;
            this.cooldownSec = 0;
            this.bobPhase = 0;
            this.kills = 0;
            this.score = 0;
            this.hurtFlashSec = 0;
        }

        public resetFull(): void {
            this.health = START_HEALTH;
            this.armor = START_ARMOR;
            this.shells = START_SHELLS;
            this.cells = START_CELLS;
            this.hasBlueKey = false;
            this.hasRedKey = false;
            this.weapon = WeaponId.Pistol;
            this.recoilTicks = 0;
            this.cooldownSec = 0;
            this.bobPhase = 0;
            this.kills = 0;
            this.score = 0;
            this.hurtFlashSec = 0;
        }

        public applyDamage(rawDamage: number): void {
            let dmg = rawDamage;
            if (this.armor > 0) {
                let absorbed = Math.floor(dmg / 2);
                if (absorbed > this.armor) absorbed = this.armor;
                this.armor -= absorbed;
                dmg -= absorbed;
            }
            this.health -= dmg;
            if (this.health < 0) this.health = 0;
            this.hurtFlashSec = 0.22;
        }
    }

    export class EnemyActor {
        public active: boolean;
        public kind: EnemyKind;
        public state: EnemyAIState;
        public x: number;
        public y: number;
        public hp: number;
        public maxHp: number;
        public animFrame: number;
        public animTimer: number;
        public attackTimer: number;
        public stateTimer: number;
        public distCache: number;

        constructor() {
            this.active = false;
            this.kind = EnemyKind.Imp;
            this.state = EnemyAIState.Idle;
            this.x = 0;
            this.y = 0;
            this.hp = 30;
            this.maxHp = 30;
            this.animFrame = 0;
            this.animTimer = 0;
            this.attackTimer = 0.8;
            this.stateTimer = 0;
            this.distCache = 0;
        }
    }

    export class ProjectileActor {
        public active: boolean;
        public fromPlayer: boolean;
        public x: number;
        public y: number;
        public vx: number;
        public vy: number;
        public damage: number;
        public lifeSec: number;

        constructor() {
            this.active = false;
            this.fromPlayer = true;
            this.x = 0;
            this.y = 0;
            this.vx = 0;
            this.vy = 0;
            this.damage = 10;
            this.lifeSec = 0;
        }
    }

    export class PickupActor {
        public active: boolean;
        public kind: PickupKind;
        public x: number;
        public y: number;
        public amount: number;

        constructor() {
            this.active = false;
            this.kind = PickupKind.Medkit;
            this.x = 0;
            this.y = 0;
            this.amount = 25;
        }
    }

    export class RemoteMarine {
        public active: boolean;
        public x: number;
        public y: number;
        public health: number;
        public lastSeenMs: number;

        constructor() {
            this.active = false;
            this.x = 0;
            this.y = 0;
            this.health = 100;
            this.lastSeenMs = 0;
        }
    }
}
