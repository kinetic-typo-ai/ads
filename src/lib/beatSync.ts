/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  SCROLLA BEAT SYNC ENGINE                                    ║
 * ║  Extracts BPM + beat timestamps from audio buffer           ║
 * ║  Maps beats to scene boundaries for perfect sync            ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

export interface BeatMap {
    bpm: number;
    beatTimestamps: number[];   // ms timestamps of every beat
    strongBeats: number[];      // ms timestamps of strong (downbeat) hits
    halfBeats: number[];        // ms timestamps of every half-beat
    totalDurationMs: number;
    energy: number[];           // RMS energy per 100ms window (0-1)
    peakEnergyMs: number[];     // ms timestamps of energy peaks (for highlight words)
    tempo: "slow" | "medium" | "fast" | "very_fast";
    mood: "energetic" | "emotional" | "neutral" | "dramatic";
}

/**
 * Parse Whisper verbose_json segments into beat-like timestamps.
 * Used as fallback when no audio is uploaded — creates synthetic beat map.
 */
export function buildBeatMapFromWhisper(
    whisperSegments: Array<{ start: number; end: number; text: string }>,
    estimatedBpm = 120,
    totalDurationMs = 20000
): BeatMap {
    const beatIntervalMs = (60 / estimatedBpm) * 1000;
    const beatTimestamps: number[] = [];
    const strongBeats: number[] = [];
    const halfBeats: number[] = [];

    let t = 0;
    let beatIndex = 0;
    while (t < totalDurationMs) {
        beatTimestamps.push(Math.round(t));
        if (beatIndex % 4 === 0) strongBeats.push(Math.round(t));
        if (beatIndex % 2 === 0) halfBeats.push(Math.round(t));
        t += beatIntervalMs;
        beatIndex++;
    }

    // Build energy from segment word density
    const windowMs = 100;
    const windowCount = Math.ceil(totalDurationMs / windowMs);
    const energy = new Array(windowCount).fill(0.3);
    for (const seg of whisperSegments) {
        const words = seg.text.trim().split(/\s+/).length;
        const windowIdx = Math.floor((seg.start * 1000) / windowMs);
        for (let i = windowIdx; i < Math.min(windowIdx + 4, windowCount); i++) {
            energy[i] = Math.min(1.0, energy[i] + words * 0.08);
        }
    }

    const peakEnergyMs = findPeaks(energy, windowMs, 0.6);

    return {
        bpm: estimatedBpm,
        beatTimestamps,
        strongBeats,
        halfBeats,
        totalDurationMs,
        energy,
        peakEnergyMs,
        tempo: bpmToTempo(estimatedBpm),
        mood: "neutral",
    };
}

/**
 * Full beat map from raw PCM float32 samples.
 * Called server-side after Whisper decodes audio.
 */
export function buildBeatMapFromPCM(
    samples: Float32Array,
    sampleRate: number,
    totalDurationMs: number
): BeatMap {
    // ── RMS energy per 50ms window ────────────────────────────────
    const windowSamples = Math.floor((sampleRate * 50) / 1000);
    const windowCount = Math.floor(samples.length / windowSamples);
    const energy: number[] = [];
    let maxRms = 0;

    for (let i = 0; i < windowCount; i++) {
        let sum = 0;
        const offset = i * windowSamples;
        for (let j = 0; j < windowSamples; j++) {
            const s = samples[offset + j] || 0;
            sum += s * s;
        }
        const rms = Math.sqrt(sum / windowSamples);
        energy.push(rms);
        if (rms > maxRms) maxRms = rms;
    }

    // Normalize energy 0-1
    const normEnergy = maxRms > 0 ? energy.map(e => e / maxRms) : energy;

    // ── BPM detection via autocorrelation ────────────────────────
    const bpm = detectBpm(normEnergy, sampleRate, windowSamples);
    const beatIntervalMs = (60 / bpm) * 1000;

    // ── Beat tracking via onset detection ────────────────────────
    const onsets = detectOnsets(normEnergy, 50); // 50ms per window
    const beatTimestamps: number[] = [];
    const strongBeats: number[] = [];
    const halfBeats: number[] = [];

    // Snap onsets to nearest beat grid
    let expectedBeat = onsets[0] || 0;
    let beatIndex = 0;

    while (expectedBeat < totalDurationMs) {
        // Find nearest onset within ±40ms
        const nearest = onsets.find(o => Math.abs(o - expectedBeat) < 40);
        const beatMs = nearest ?? Math.round(expectedBeat);

        beatTimestamps.push(beatMs);
        if (beatIndex % 4 === 0) strongBeats.push(beatMs);
        if (beatIndex % 2 === 0) halfBeats.push(beatMs);

        expectedBeat += beatIntervalMs;
        beatIndex++;
    }

    const peakEnergyMs = findPeaks(normEnergy, 50, 0.7);

    return {
        bpm,
        beatTimestamps,
        strongBeats,
        halfBeats,
        totalDurationMs,
        energy: normEnergy,
        peakEnergyMs,
        tempo: bpmToTempo(bpm),
        mood: classifyMood(normEnergy, bpm),
    };
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function detectBpm(energy: number[], sampleRate: number, windowSamples: number): number {
    const minBpm = 60, maxBpm = 180;
    const windowMs = (windowSamples / sampleRate) * 1000;
    let bestBpm = 120, bestScore = -Infinity;

    for (let bpm = minBpm; bpm <= maxBpm; bpm += 0.5) {
        const periodWindows = Math.round((60 / bpm) * 1000 / windowMs);
        let score = 0;
        for (let i = 0; i < energy.length - periodWindows; i++) {
            score += energy[i] * energy[i + periodWindows];
        }
        if (score > bestScore) { bestScore = score; bestBpm = bpm; }
    }

    // Round to nearest 0.5 BPM
    return Math.round(bestBpm * 2) / 2;
}

function detectOnsets(energy: number[], windowMs: number): number[] {
    const onsets: number[] = [];
    const threshold = 0.35;
    const minGapMs = 200; // minimum 200ms between onsets
    let lastOnset = -minGapMs;

    for (let i = 2; i < energy.length - 1; i++) {
        const delta = energy[i] - energy[i - 2];
        const ms = i * windowMs;
        if (delta > threshold && energy[i] > 0.4 && ms - lastOnset >= minGapMs) {
            onsets.push(ms);
            lastOnset = ms;
        }
    }

    return onsets;
}

function findPeaks(energy: number[], windowMs: number, threshold: number): number[] {
    const peaks: number[] = [];
    for (let i = 1; i < energy.length - 1; i++) {
        if (energy[i] > energy[i - 1] && energy[i] > energy[i + 1] && energy[i] > threshold) {
            peaks.push(Math.round(i * windowMs));
        }
    }
    return peaks;
}

function bpmToTempo(bpm: number): BeatMap["tempo"] {
    if (bpm < 75) return "slow";
    if (bpm < 110) return "medium";
    if (bpm < 145) return "fast";
    return "very_fast";
}

function classifyMood(energy: number[], bpm: number): BeatMap["mood"] {
    const avgEnergy = energy.reduce((a, b) => a + b, 0) / energy.length;
    if (bpm > 130 && avgEnergy > 0.6) return "energetic";
    if (bpm < 90 && avgEnergy < 0.4) return "emotional";
    if (avgEnergy > 0.7) return "dramatic";
    return "neutral";
}

/**
 * Given a BeatMap and list of words with their importance scores,
 * returns the optimal scene duration for each word so it lands on a beat.
 */
export function snapScenesToBeats(
    words: Array<{ text: string; importance: 1 | 2 | 3; baseDurationMs: number }>,
    beatMap: BeatMap
): number[] {
    const beatMs = (60 / beatMap.bpm) * 1000;
    const halfBeat = beatMs / 2;
    const durations: number[] = [];
    let elapsed = 0;

    for (const word of words) {
        const base = word.baseDurationMs;
        // Tier 1 words snap to full beat, Tier 2 to half beat, Tier 3 free
        if (word.importance === 1) {
            const beats = Math.max(1, Math.round(base / beatMs));
            const snapped = beats * beatMs;
            durations.push(Math.round(snapped));
            elapsed += snapped;
        } else if (word.importance === 2) {
            const halfBeats = Math.max(1, Math.round(base / halfBeat));
            const snapped = halfBeats * halfBeat;
            durations.push(Math.round(snapped));
            elapsed += snapped;
        } else {
            durations.push(base);
            elapsed += base;
        }
    }

    return durations;
}

/**
 * Returns true if the given sceneStartMs falls within ±30ms of a beat.
 * Used to add beat-flash effects on the frame.
 */
export function isOnBeat(sceneStartMs: number, beatMap: BeatMap, toleranceMs = 35): boolean {
    return beatMap.beatTimestamps.some(b => Math.abs(b - sceneStartMs) <= toleranceMs);
}

export function isOnStrongBeat(sceneStartMs: number, beatMap: BeatMap, toleranceMs = 40): boolean {
    return beatMap.strongBeats.some(b => Math.abs(b - sceneStartMs) <= toleranceMs);
}

/**
 * Converts Whisper verbose JSON segments to BeatMap.
 * The main function called from route.ts.
 */
export function buildBeatMapFromWhisperVerbose(
    whisperResult: {
        text: string;
        duration?: number;
        segments?: Array<{ start: number; end: number; text: string }>;
    },
    totalDurationMs = 20000
): BeatMap {
    const segments = whisperResult.segments || [];
    // Estimate BPM from segment density
    const avgWordDurationMs = segments.length > 1
        ? (totalDurationMs / segments.length)
        : 500;
    const estimatedBpm = Math.round(Math.min(180, Math.max(60, 60000 / avgWordDurationMs / 2)));
    return buildBeatMapFromWhisper(segments, estimatedBpm, totalDurationMs);
}
