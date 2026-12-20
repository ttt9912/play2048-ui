import { Directive, output } from '@angular/core';
import { Direction } from '../generated/api';

/** Minimum travel in CSS pixels before a gesture counts as a swipe. */
const MIN_DISTANCE = 30;

/**
 * Detects swipe gestures (touch, pen or mouse drag) on the host element and
 * emits the swipe direction. The host gets `touch-action: none` so the browser
 * does not scroll or zoom while the user swipes on it.
 */
@Directive({
  selector: '[appSwipe]',
  host: {
    '[style.touch-action]': '"none"',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'reset()',
  },
})
export class SwipeDirective {
  readonly swipe = output<Direction>();

  private start?: { id: number; x: number; y: number };

  protected onPointerDown(event: PointerEvent): void {
    if (!event.isPrimary) {
      return;
    }
    this.start = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  protected onPointerUp(event: PointerEvent): void {
    const start = this.start;
    if (!start || start.id !== event.pointerId) {
      return;
    }
    this.reset();

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < MIN_DISTANCE) {
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      this.swipe.emit(dx > 0 ? Direction.Right : Direction.Left);
    } else {
      this.swipe.emit(dy > 0 ? Direction.Down : Direction.Up);
    }
  }

  protected reset(): void {
    this.start = undefined;
  }
}
