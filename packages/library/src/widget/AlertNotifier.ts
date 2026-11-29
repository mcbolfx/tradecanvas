export interface AlertNotifyOptions {
  /** Play a repeating built-in alert tone, or play the supplied audio URL. Default false. */
  sound?: boolean | string;
  /** Show a desktop notification (requests permission on first use). Default false. */
  desktop?: boolean;
  /** Title for desktop notifications. Default 'Price alert'. */
  title?: string;
}

export function canRequestNotifications(): boolean {
  return typeof Notification !== 'undefined' && Notification.permission !== 'denied';
}

/** Plays a 10-second repeating alert tone with an always-available stop control. */
export class AlertNotifier {
  private options: AlertNotifyOptions;
  private audioCtx: AudioContext | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private permissionAsked = false;
  private ringInterval: ReturnType<typeof setInterval> | null = null;
  private ringTimeout: ReturnType<typeof setTimeout> | null = null;
  private stopButton: HTMLButtonElement | null = null;
  private unlockHandler: (() => void) | null = null;
  private ringing = false;

  constructor(options: AlertNotifyOptions = {}) {
    this.options = options;
    if (typeof options.sound === 'string') {
      try {
        this.audioEl = new Audio(options.sound);
        this.audioEl.preload = 'auto';
      } catch {
        this.audioEl = null;
      }
    }
    if (options.desktop) this.ensurePermission();
    if (typeof window !== 'undefined') {
      this.unlockHandler = () => {
        void this.getAudioContext()?.resume().catch(() => {});
        window.removeEventListener('pointerdown', this.unlockHandler!);
        window.removeEventListener('keydown', this.unlockHandler!);
        this.unlockHandler = null;
      };
      window.addEventListener('pointerdown', this.unlockHandler, { once: true });
      window.addEventListener('keydown', this.unlockHandler, { once: true });
    }
  }

  setOptions(options: AlertNotifyOptions): void {
    this.options = { ...this.options, ...options };
  }

  notify(message: string): void {
    if (this.options.sound) this.playSound();
    if (this.options.desktop) this.showDesktop(message);
  }

  /** Stop the current alert before its automatic 10-second timeout. */
  stopSound(): void {
    this.ringing = false;
    if (this.ringInterval) clearInterval(this.ringInterval);
    if (this.ringTimeout) clearTimeout(this.ringTimeout);
    this.ringInterval = null;
    this.ringTimeout = null;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    this.stopButton?.remove();
    this.stopButton = null;
  }

  private playSound(): void {
    this.stopSound();
    this.ringing = true;
    if (this.audioEl) {
      this.audioEl.loop = true;
      void this.audioEl.play().catch(() => {});
    } else {
      this.beep();
      this.ringInterval = setInterval(() => {
        if (this.ringing) this.beep();
      }, 650);
    }
    this.showStopControl();
    this.ringTimeout = setTimeout(() => this.stopSound(), 10_000);
  }

  private getAudioContext(): AudioContext | null {
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private beep(): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      gain.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1320, now + 0.18);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.43);
    } catch {
      // Audio unavailable or blocked by browser policy.
    }
  }

  private showStopControl(): void {
    if (typeof document === 'undefined') return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tcw-alert-sound-stop';
    button.textContent = 'Stop alert sound';
    button.setAttribute('aria-label', 'Stop alert sound');
    Object.assign(button.style, {
      position: 'fixed', right: '18px', bottom: '22px', zIndex: '2147483647',
      padding: '11px 16px', border: '0', borderRadius: '999px',
      background: '#d92d20', color: '#fff', font: '600 13px system-ui,sans-serif',
      boxShadow: '0 5px 20px #0004', cursor: 'pointer'
    });
    button.addEventListener('click', () => this.stopSound());
    document.body.appendChild(button);
    this.stopButton = button;
  }

  private ensurePermission(): void {
    if (this.permissionAsked) return;
    this.permissionAsked = true;
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'default') void Notification.requestPermission().catch(() => {});
  }

  private showDesktop(message: string): void {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') {
      this.ensurePermission();
      return;
    }
    try {
      new Notification(this.options.title ?? 'Price alert', { body: message });
    } catch {
      // Some browsers throw if not invoked from a user gesture.
    }
  }

  destroy(): void {
    this.stopSound();
    if (this.unlockHandler && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.unlockHandler);
      window.removeEventListener('keydown', this.unlockHandler);
    }
    try { void this.audioCtx?.close(); } catch { /* ignore */ }
    this.audioCtx = null;
    this.audioEl = null;
  }
}
