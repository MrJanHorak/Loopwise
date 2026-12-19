import type { Project } from '../project/schema';
import { createMaster, loopSteps, scheduleStep } from './schedule';
import { stepDuration } from './timing';

/**
 * Live playback with a look-ahead scheduler: a timer wakes every 25 ms and books any steps
 * due in the next 120 ms on the audio clock, which keeps timing tight even if the UI is busy.
 */
export class Player {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private nextStep = 0;
  private nextTime = 0;
  private queue: { step: number; time: number }[] = [];
  private readonly getProject: () => Project;

  constructor(getProject: () => Project) {
    this.getProject = getProject;
  }

  get playing(): boolean {
    return this.timer !== null;
  }

  async start() {
    if (this.playing) return;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.master = createMaster(this.ctx).input;
    }
    await this.ctx.resume();
    this.nextStep = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.queue = [];
    this.timer = window.setInterval(() => this.tick(), 25);
    this.tick();
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.queue = [];
  }

  /** The step of the chord loop currently sounding, for the playheads; -1 when stopped. */
  currentStep(): number {
    if (!this.ctx || !this.playing) return -1;
    const now = this.ctx.currentTime;
    while (this.queue.length > 1 && this.queue[1].time <= now) this.queue.shift();
    const head = this.queue[0];
    return head && head.time <= now ? head.step : -1;
  }

  /** Play a single sound right away, e.g. when a learner clicks a step. */
  async audition(fn: (ctx: BaseAudioContext, out: AudioNode, time: number) => void) {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.master = createMaster(this.ctx).input;
    }
    await this.ctx.resume();
    fn(this.ctx, this.master!, this.ctx.currentTime + 0.01);
  }

  private tick() {
    const ctx = this.ctx!;
    const project = this.getProject();
    while (this.nextTime < ctx.currentTime + 0.12) {
      scheduleStep(ctx, this.master!, project, this.nextStep, this.nextTime);
      this.queue.push({ step: this.nextStep, time: this.nextTime });
      this.nextTime += stepDuration(project.bpm);
      // Count through the whole chord loop; the drums wrap every bar inside scheduleStep.
      this.nextStep = (this.nextStep + 1) % loopSteps(project);
    }
  }
}
