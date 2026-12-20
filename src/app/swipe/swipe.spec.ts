import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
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
  let host: HostComponent;
  let el: HTMLElement;

  beforeEach(() => {
    const fixture = TestBed.createComponent(HostComponent);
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
    [50, -40, Direction.Right],
    [-30, 45, Direction.Down],
  ])('emits the dominant direction for a swipe of (%i, %i)', (dx, dy, direction) => {
    swipe(dx, dy);

    expect(host.swipes()).toEqual([direction]);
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
});
