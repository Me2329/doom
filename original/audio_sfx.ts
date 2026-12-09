// Non-Blocking Piezo & Built-in V2 Speaker Sound Effects Sequencer

namespace microdoom {
    export enum SoundCue {
        None = 0,
        Pistol = 1,
        Shotgun = 2,
        Plasma = 3,
        Chainsaw = 4,
        EnemyHit = 5,
        EnemyDie = 6,
        PlayerHurt = 7,
        Pickup = 8,
        DoorOpen = 9,
        LevelClear = 10
    }

    interface ToneNode {
        hz: number;
        ms: number;
    }

    const PATTERNS: { [cue: number]: ToneNode[] } = {
        [SoundCue.Pistol]: [{ hz: 440, ms: 25 }, { hz: 150, ms: 40 }],
        [SoundCue.Shotgun]: [{ hz: 220, ms: 25 }, { hz: 130, ms: 35 }, { hz: 82, ms: 65 }],
        [SoundCue.Plasma]: [{ hz: 920, ms: 18 }, { hz: 640, ms: 18 }, { hz: 1050, ms: 22 }],
        [SoundCue.Chainsaw]: [{ hz: 110, ms: 22 }, { hz: 145, ms: 22 }],
        [SoundCue.EnemyHit]: [{ hz: 310, ms: 22 }, { hz: 520, ms: 22 }],
        [SoundCue.EnemyDie]: [{ hz: 260, ms: 35 }, { hz: 175, ms: 45 }, { hz: 105, ms: 75 }],
        [SoundCue.PlayerHurt]: [{ hz: 155, ms: 40 }, { hz: 92, ms: 80 }],
        [SoundCue.Pickup]: [{ hz: 523, ms: 30 }, { hz: 659, ms: 30 }, { hz: 784, ms: 45 }],
        [SoundCue.DoorOpen]: [{ hz: 140, ms: 50 }, { hz: 190, ms: 70 }],
        [SoundCue.LevelClear]: [{ hz: 523, ms: 65 }, { hz: 659, ms: 65 }, { hz: 784, ms: 65 }, { hz: 1046, ms: 130 }]
    };

    export class SfxSequencer {
        private activeSeq: ToneNode[];
        private stepIdx: number;
        private stepTimerMs: number;
        private playing: boolean;

        constructor() {
            this.activeSeq = [];
            this.stepIdx = 0;
            this.stepTimerMs = 0;
            this.playing = false;
        }

        public play(cue: SoundCue): void {
            if (!activeConfig.soundEnabled) return;
            const seq = PATTERNS[cue];
            if (!seq || seq.length == 0) return;
            this.activeSeq = seq;
            this.stepIdx = 0;
            this.stepTimerMs = 0;
            this.playing = true;
            music.ringTone(seq[0].hz);
        }

        public update(dtMs: number): void {
            if (!this.playing) return;
            this.stepTimerMs += dtMs;
            while (this.playing && this.stepIdx < this.activeSeq.length) {
                const node = this.activeSeq[this.stepIdx];
                if (this.stepTimerMs < node.ms) {
                    return;
                }
                this.stepTimerMs -= node.ms;
                this.stepIdx++;
                if (this.stepIdx >= this.activeSeq.length) {
                    this.stop();
                    return;
                }
                music.ringTone(this.activeSeq[this.stepIdx].hz);
            }
        }

        public stop(): void {
            this.playing = false;
            this.activeSeq = [];
            music.stopAllSounds();
        }
    }
}
