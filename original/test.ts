// Unit & Integration Smoke Tests for MicroDOOM Extension
microdoom.configureDisplay(microdoom.DisplayTarget.LedOnly, 0x3C)
microdoom.startDoom(0)
microdoom.equipWeapon(microdoom.WeaponId.Shotgun)
microdoom.spawnCustomEnemy(microdoom.EnemyKind.Baron, 6.5, 6.5, 100)
microdoom.stepDoomFrame()
