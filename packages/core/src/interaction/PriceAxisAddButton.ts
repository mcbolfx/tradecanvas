import type { Point, Theme, ViewportState } from '@tradecanvas/commons';

/** Side of the button (px), and its gap from the price axis. */
const SIZE = 16;
const GAP = 3;

/** The strip the button takes at the plot's right edge: what the trading tags keep clear of. */
export const PRICE_AXIS_ADD_STRIP = SIZE + GAP;

/**
 * A "+" at the right edge of the price pane, level with the crosshair: a
 * click on it offers what to do at that price (an alert, an order, a line).
 * It follows the pointer up and down, so a click anywhere in its narrow strip
 * is on it.
 */
export class PriceAxisAddButton {
  private enabled = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Whether `pos` is on the button: in the price pane, in the strip by the axis. */
  hit(pos: Point, viewport: ViewportState): boolean {
    if (!this.enabled) return false;
    const { x, y, width, height } = viewport.chartRect;
    const left = x + width - SIZE - GAP;
    return pos.x >= left && pos.x <= x + width && pos.y >= y && pos.y <= y + height;
  }

  /** Draw it level with the crosshair at `cursor` (when it is over the price pane). */
  render(ctx: CanvasRenderingContext2D, viewport: ViewportState, theme: Theme, cursor: Point | null): void {
    if (!this.enabled || !cursor) return;
    const { x, y, width, height } = viewport.chartRect;
    if (cursor.y < y || cursor.y > y + height || cursor.x < x || cursor.x > x + width) return;
    const cx = x + width - GAP - SIZE / 2;
    const r = SIZE / 2;
    ctx.fillStyle = theme.background;
    ctx.strokeStyle = theme.axisLabelBackground;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cursor.y, r - 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = theme.text;
    const mobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 700px)').matches === true;
    ctx.lineWidth = mobile ? 1.35 : 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (mobile) {
      // Small outlined bell, centred on the crosshair price marker.
      ctx.moveTo(cx - 3.5, cursor.y + 2.1);
      ctx.lineTo(cx - 2.5, cursor.y + 1.0);
      ctx.lineTo(cx - 2.5, cursor.y - 1.0);
      ctx.quadraticCurveTo(cx - 2.5, cursor.y - 4.0, cx, cursor.y - 4.0);
      ctx.quadraticCurveTo(cx + 2.5, cursor.y - 4.0, cx + 2.5, cursor.y - 1.0);
      ctx.lineTo(cx + 2.5, cursor.y + 1.0);
      ctx.lineTo(cx + 3.5, cursor.y + 2.1);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cursor.y + 3.1, 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(cx - r * 0.45, cursor.y);
      ctx.lineTo(cx + r * 0.45, cursor.y);
      ctx.moveTo(cx, cursor.y - r * 0.45);
      ctx.lineTo(cx, cursor.y + r * 0.45);
      ctx.stroke();
    }
  }
}
