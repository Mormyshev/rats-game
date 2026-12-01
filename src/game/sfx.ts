let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
    try {
        if (!ctx) ctx = new AudioContext();
        if (ctx.state === 'suspended') void ctx.resume();
        return ctx;
    } catch {
        return null;
    }
}

export function tone(freq: number, dur = 0.08, type: OscillatorType = 'triangle', gain = 0.03) {
    const context = ac();
    if (!context) return;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + dur);
    osc.connect(amp);
    amp.connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + dur);
}

export function chime(notes: number[]) {
    notes.forEach((freq, index) => {
        window.setTimeout(() => tone(freq, 0.14, 'triangle', 0.035), index * 90);
    });
}
