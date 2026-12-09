// Precomputed Trigonometric Lookup Tables & Geometry Helpers
// Uses 1024-step circle scaled to fixed-point integers (-256..+256)

namespace microdoom {
    let sinTable: number[] = [];
    let cosTable: number[] = [];
    let tablesReady = false;

    export function initMathTables(): void {
        if (tablesReady) return;
        sinTable = [];
        cosTable = [];
        const twoPi = 6.283185307179586;
        for (let i = 0; i < ANGLE_360; i++) {
            const rad = (i * twoPi) / ANGLE_360;
            sinTable.push(Math.round(Math.sin(rad) * FP_ONE));
            cosTable.push(Math.round(Math.cos(rad) * FP_ONE));
        }
        tablesReady = true;
    }

    export function wrapAngleIdx(a: number): number {
        let v = Math.round(a) & ANGLE_MASK;
        if (v < 0) v += ANGLE_360;
        return v;
    }

    export function fastSinFP(angleIdx: number): number {
        if (!tablesReady) initMathTables();
        return sinTable[wrapAngleIdx(angleIdx)];
    }

    export function fastCosFP(angleIdx: number): number {
        if (!tablesReady) initMathTables();
        return cosTable[wrapAngleIdx(angleIdx)];
    }

    export function fastSin(angleIdx: number): number {
        return fastSinFP(angleIdx) / FP_ONE;
    }

    export function fastCos(angleIdx: number): number {
        return fastCosFP(angleIdx) / FP_ONE;
    }

    export function radToAngleIdx(rad: number): number {
        const twoPi = 6.283185307179586;
        let norm = rad % twoPi;
        if (norm < 0) norm += twoPi;
        return wrapAngleIdx(Math.round((norm / twoPi) * ANGLE_360));
    }

    export function angleDiffIdx(targetIdx: number, sourceIdx: number): number {
        let diff = wrapAngleIdx(targetIdx) - wrapAngleIdx(sourceIdx);
        if (diff > ANGLE_180) diff -= ANGLE_360;
        if (diff < -ANGLE_180) diff += ANGLE_360;
        return diff;
    }

    export function clampNum(val: number, minVal: number, maxVal: number): number {
        if (val < minVal) return minVal;
        if (val > maxVal) return maxVal;
        return val;
    }

    export function clampInt(val: number, minVal: number, maxVal: number): number {
        const iv = Math.floor(val);
        if (iv < minVal) return minVal;
        if (iv > maxVal) return maxVal;
        return iv;
    }

    export function distSq(x0: number, y0: number, x1: number, y1: number): number {
        const dx = x1 - x0;
        const dy = y1 - y0;
        return dx * dx + dy * dy;
    }
}
