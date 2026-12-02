import { Component, computed, input, model } from '@angular/core';
import { Direction } from '../generated/api';

export type SuggestionState =
  | { kind: 'loading' }
  | { kind: 'ready'; direction: Direction }
  | { kind: 'unavailable' };

const LABELS: Readonly<Record<Direction, { arrow: string; label: string }>> = {
  LEFT: { arrow: '←', label: 'Left' },
  RIGHT: { arrow: '→', label: 'Right' },
  UP: { arrow: '↑', label: 'Up' },
  DOWN: { arrow: '↓', label: 'Down' },
};

/** Presentational suggestion toggle + display. No API access. */
@Component({
  selector: 'app-suggestion',
  template: `
    <label class="toggle">
      <input #toggle type="checkbox" [checked]="visible()" (change)="visible.set(toggle.checked)" />
      Show suggestion
    </label>
    <p class="text" aria-live="polite">
      @if (visible()) {
        @if (direction(); as d) {
          Suggested move: <span class="arrow" aria-hidden="true">{{ d.arrow }}</span>
          <strong>{{ d.label }}</strong>
        } @else if (state().kind === 'loading') {
          Thinking…
        } @else {
          No suggestion available.
        }
      }
    </p>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 1rem;
      min-height: 2rem;
    }
    .toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      cursor: pointer;
    }
    .toggle input {
      width: 1.125rem;
      height: 1.125rem;
      margin: 0;
      accent-color: #3255a4;
    }
    .text {
      margin: 0;
    }
    .arrow,
    strong {
      font-weight: 700;
      color: #3255a4;
    }
  `,
})
export class SuggestionComponent {
  readonly state = input.required<SuggestionState>();
  readonly visible = model(false);

  protected readonly direction = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? LABELS[state.direction] : undefined;
  });
}
