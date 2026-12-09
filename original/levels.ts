// Multi-Level WAD Definitions (E1M1 Hangar, E1M2 Reactor, E1M3 Citadel + Custom Slot)

namespace microdoom {
    export interface EnemySpawnDef {
        kind: EnemyKind;
        x: number;
        y: number;
        hp: number;
    }

    export interface PickupSpawnDef {
        kind: PickupKind;
        x: number;
        y: number;
        amount: number;
    }

    export interface LevelSpec {
        name: string;
        spawnX: number;
        spawnY: number;
        spawnAngleDeg: number;
        grid: number[][];
        enemies: EnemySpawnDef[];
        pickups: PickupSpawnDef[];
    }

    const BUILTIN_LEVELS: LevelSpec[] = [
        {
            name: "E1M1 HANGAR",
            spawnX: 2.5,
            spawnY: 2.5,
            spawnAngleDeg: 0,
            grid: [
                [1,1,1,1,1,1,1,1,2,2,2,2,2,2,2,2],
                [1,0,0,0,0,0,0,1,2,0,0,0,0,0,0,2],
                [1,0,0,0,0,0,0,1,2,0,1,1,0,1,0,2],
                [1,0,0,1,1,0,0,0,0,0,1,0,0,0,0,2],
                [1,0,0,1,0,0,0,1,2,0,0,0,0,1,0,2],
                [1,0,0,0,0,0,0,1,2,2,4,2,2,2,0,2],
                [1,1,1,0,1,1,1,1,2,0,0,0,0,0,0,2],
                [3,0,0,0,0,0,0,0,0,0,3,3,0,3,0,2],
                [3,0,3,3,0,3,0,3,2,0,3,0,0,0,0,2],
                [3,0,3,0,0,3,0,3,2,0,0,0,3,3,0,2],
                [3,0,0,0,0,0,0,0,6,0,3,0,0,0,0,2],
                [3,3,0,3,3,3,0,3,2,0,3,3,0,3,0,2],
                [3,0,0,0,0,0,0,3,2,0,0,0,0,0,0,2],
                [3,0,3,0,3,3,0,0,0,0,3,0,3,5,0,2],
                [3,0,0,0,0,0,0,3,2,0,0,0,0,0,0,2],
                [3,3,3,3,3,3,3,3,2,2,2,2,2,2,2,2]
            ],
            enemies: [
                { kind: EnemyKind.Imp, x: 5.5, y: 2.5, hp: 30 },
                { kind: EnemyKind.Imp, x: 10.5, y: 2.5, hp: 30 },
                { kind: EnemyKind.Demon, x: 13.5, y: 4.5, hp: 55 },
                { kind: EnemyKind.Imp, x: 4.5, y: 9.5, hp: 30 },
                { kind: EnemyKind.Demon, x: 10.5, y: 8.5, hp: 55 },
                { kind: EnemyKind.Caco, x: 12.5, y: 12.5, hp: 70 }
            ],
            pickups: [
                { kind: PickupKind.Medkit, x: 6.5, y: 4.5, amount: 25 },
                { kind: PickupKind.Shells, x: 9.5, y: 1.5, amount: 8 },
                { kind: PickupKind.BlueKey, x: 14.5, y: 1.5, amount: 1 },
                { kind: PickupKind.Armor, x: 1.5, y: 12.5, amount: 25 },
                { kind: PickupKind.RedKey, x: 1.5, y: 14.5, amount: 1 },
                { kind: PickupKind.Cells, x: 9.5, y: 12.5, amount: 25 }
            ]
        },
        {
            name: "E1M2 REACTOR",
            spawnX: 2.0,
            spawnY: 2.0,
            spawnAngleDeg: 25,
            grid: [
                [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
                [2,0,0,0,0,2,0,0,0,0,2,0,0,0,0,2],
                [2,0,1,1,0,2,0,3,3,0,2,0,1,1,0,2],
                [2,0,1,0,0,0,0,3,0,0,0,0,0,1,0,2],
                [2,0,0,0,2,2,0,0,0,2,2,0,0,0,0,2],
                [2,2,0,2,2,0,0,3,0,0,2,2,0,2,2,2],
                [2,0,0,0,0,0,3,3,3,0,0,0,0,0,0,2],
                [2,0,3,0,0,0,3,0,3,0,0,0,0,3,0,2],
                [2,0,3,0,2,0,0,0,0,0,2,0,0,3,0,2],
                [2,0,0,0,2,2,0,3,0,2,2,0,0,0,0,2],
                [2,2,0,0,0,0,0,3,0,0,0,0,2,2,0,2],
                [2,0,0,1,1,2,0,0,0,2,1,1,0,0,0,2],
                [2,0,1,1,0,2,0,3,0,2,0,1,1,0,0,2],
                [2,0,0,0,0,0,0,3,0,0,0,0,0,0,5,2],
                [2,0,0,0,0,2,0,0,0,2,0,0,0,0,0,2],
                [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2]
            ],
            enemies: [
                { kind: EnemyKind.Imp, x: 6.5, y: 2.5, hp: 30 },
                { kind: EnemyKind.Demon, x: 8.5, y: 4.5, hp: 55 },
                { kind: EnemyKind.Caco, x: 12.5, y: 3.5, hp: 70 },
                { kind: EnemyKind.Demon, x: 3.5, y: 8.5, hp: 55 },
                { kind: EnemyKind.Imp, x: 7.5, y: 8.5, hp: 30 },
                { kind: EnemyKind.Demon, x: 11.5, y: 8.5, hp: 55 },
                { kind: EnemyKind.Imp, x: 6.5, y: 13.5, hp: 30 },
                { kind: EnemyKind.Baron, x: 12.5, y: 13.5, hp: 110 }
            ],
            pickups: [
                { kind: PickupKind.Shells, x: 4.5, y: 1.5, amount: 10 },
                { kind: PickupKind.Medkit, x: 13.5, y: 1.5, amount: 25 },
                { kind: PickupKind.Armor, x: 1.5, y: 7.5, amount: 35 },
                { kind: PickupKind.Cells, x: 7.5, y: 7.5, amount: 30 },
                { kind: PickupKind.Medkit, x: 1.5, y: 13.5, amount: 25 },
                { kind: PickupKind.Shells, x: 10.5, y: 13.5, amount: 10 }
            ]
        },
        {
            name: "E1M3 CITADEL",
            spawnX: 2.0,
            spawnY: 13.5,
            spawnAngleDeg: -30,
            grid: [
                [3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3],
                [3,0,0,0,1,0,0,0,0,0,0,1,0,0,5,3],
                [3,0,1,0,1,0,2,2,2,2,0,1,0,1,0,3],
                [3,0,1,0,0,0,2,0,0,2,0,0,0,1,0,3],
                [3,0,0,0,1,1,2,0,0,2,1,1,0,0,0,3],
                [3,1,1,0,0,0,0,0,0,0,0,0,0,1,1,3],
                [3,0,0,0,2,0,3,3,3,3,0,2,0,0,0,3],
                [3,0,2,0,2,0,3,0,0,3,0,2,0,2,0,3],
                [3,0,2,0,0,0,0,0,0,0,0,0,0,2,0,3],
                [3,0,0,0,2,2,3,0,0,3,2,2,0,0,0,3],
                [3,1,1,0,0,0,3,3,3,3,0,0,0,1,1,3],
                [3,0,0,0,1,0,0,0,0,0,0,1,0,0,0,3],
                [3,0,1,1,1,0,2,2,2,2,0,1,1,1,0,3],
                [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
                [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
                [3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3]
            ],
            enemies: [
                { kind: EnemyKind.Demon, x: 4.5, y: 12.5, hp: 55 },
                { kind: EnemyKind.Imp, x: 11.5, y: 12.5, hp: 30 },
                { kind: EnemyKind.Demon, x: 3.5, y: 7.5, hp: 55 },
                { kind: EnemyKind.Caco, x: 12.5, y: 7.5, hp: 70 },
                { kind: EnemyKind.Baron, x: 7.5, y: 7.5, hp: 110 },
                { kind: EnemyKind.Imp, x: 5.5, y: 3.5, hp: 30 },
                { kind: EnemyKind.Demon, x: 10.5, y: 3.5, hp: 55 },
                { kind: EnemyKind.Baron, x: 12.5, y: 1.5, hp: 120 }
            ],
            pickups: [
                { kind: PickupKind.Medkit, x: 7.5, y: 13.5, amount: 35 },
                { kind: PickupKind.Shells, x: 1.5, y: 9.5, amount: 12 },
                { kind: PickupKind.Armor, x: 7.5, y: 8.5, amount: 50 },
                { kind: PickupKind.Cells, x: 8.5, y: 8.5, amount: 40 },
                { kind: PickupKind.Medkit, x: 7.5, y: 3.5, amount: 35 },
                { kind: PickupKind.Cells, x: 12.5, y: 3.5, amount: 30 }
            ]
        }
    ];

    export function getBuiltinLevel(index: number): LevelSpec {
        const idx = clampInt(index, 0, BUILTIN_LEVELS.length - 1);
        return BUILTIN_LEVELS[idx];
    }
}
