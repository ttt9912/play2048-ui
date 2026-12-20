import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Direction } from '../generated/api';
import { SwipeDirective } from './swipe';

@Component({
  imports: [SwipeDirective],
  template: `<div appSwipe (swipe)="swipes.update((s) => [...s, $event])"></div>`,
})
class HostComponent {
  readonly swipes = signal<Direction[]>([]);
}

describe('SwipeDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let el: HTMLElement;

  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    host = fixture.componentInstance;
    el = (fixture.nativeElement as HTMLElement).querySelector('div')!;
  });

  function pointer(type: string, x: number, y: number, init: PointerEventInit = {}): void {
    el.dispatchEvent(
      new PointerEvent(type, {
        clientX: x,
        clientY: y,
        pointerId: 1,
        isPrimary: true,
        bubbles: true,
        ...init,
      }),
    );
  }

  function swipe(dx: number, dy: number): void {
    pointer('pointerdown', 100, 100);
    pointer('pointerup', 100 + dx, 100 + dy);
  }

  it('disables browser touch scrolling on the host', () => {
    expect(el.style.touchAction).toBe('none');
  });

  it.each([
    [60, 5, Direction.Right],
    [-60, 5, Direction.Left],
    [5, 60, Direction.Down],
    [5, -60, Direction.Up],
    [60, -30, Direction.Right],
    [-25, 50, Direction.Down],
  ])('emits the dominant direction for a swipe of (%i, %i)', (dx, dy, direction) => {
    swipe(dx, dy);

    expect(host.swipes()).toEqual([direction]);
  });

  it.each([
    [60, 60],
    [-50, 40],
    [36, -60],
  ])('ignores a swipe of (%i, %i) that is too diagonal', (dx, dy) => {
    swipe(dx, dy);

    expect(host.swipes()).toEqual([]);
  });

  it('ignores short movements such as taps', () => {
    swipe(10, -12);

    expect(host.swipes()).toEqual([]);
  });

  it('ignores a cancelled gesture', () => {
    pointer('pointerdown', 100, 100);
    pointer('pointercancel', 100, 100);
    pointer('pointerup', 200, 100);

    expect(host.swipes()).toEqual([]);
  });

  it('ignores secondary pointers', () => {
    pointer('pointerdown', 100, 100, { pointerId: 2, isPrimary: false });
    pointer('pointerup', 200, 100, { pointerId: 2, isPrimary: false });

    expect(host.swipes()).toEqual([]);
  });

  describe('visual state', () => {
    function state(): Record<string, string | null> {
      fixture.detectChanges();
      return {
        x: el.style.getPropertyValue('--swipe-x'),
        y: el.style.getPropertyValue('--swipe-y'),
        swiping: String(el.classList.contains('swiping')),
        swipe: el.getAttribute('data-swipe'),
        phase: el.getAttribute('data-swipe-state'),
      };
    }

    it('is idle by default', () => {
      expect(state()).toEqual({ x: '0px', y: '0px', swiping: 'false', swipe: null, phase: null });
    });

    it('follows the drag along the dominant axis without a direction while too short', () => {
      pointer('pointerdown', 100, 100);
      pointer('pointermove', 80, 104);

      expect(state()).toEqual({ x: '-5px', y: '0px', swiping: 'true', swipe: null, phase: null });
    });

    it('previews the direction once the drag is long enough, capping the follow offset', () => {
      pointer('pointerdown', 100, 100);
      pointer('pointermove', 110, 200);

      expect(state()).toEqual({
        x: '0px',
        y: '14px',
        swiping: 'true',
        swipe: 'down',
        phase: 'preview',
      });
    });

    it('springs back and briefly marks the swipe as done on release', () => {
      vi.useFakeTimers();
      pointer('pointerdown', 100, 100);
      pointer('pointermove', 40, 100);
      pointer('pointerup', 40, 100);

      expect(state()).toEqual({
        x: '0px',
        y: '0px',
        swiping: 'false',
        swipe: 'left',
        phase: 'done',
      });

      vi.advanceTimersByTime(300);
      expect(state()).toEqual({ x: '0px', y: '0px', swiping: 'false', swipe: null, phase: null });
    });

    it('shows no direction while the drag is too diagonal', () => {
      pointer('pointerdown', 100, 100);
      pointer('pointermove', 160, 150);

      expect(state()).toMatchObject({ swiping: 'true', swipe: null, phase: null });
    });

    it('clears everything when the gesture is cancelled', () => {
      pointer('pointerdown', 100, 100);
      pointer('pointermove', 100, 30);
      pointer('pointercancel', 100, 30);

      expect(state()).toEqual({ x: '0px', y: '0px', swiping: 'false', swipe: null, phase: null });
    });
  });
});
