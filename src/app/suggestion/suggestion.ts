import { Component, input, linkedSignal, model } from '@angular/core';
import { Direction } from '../generated/api';

export type SuggestionState =
  { kind: 'loading' } | { kind: 'ready'; direction: Direction } | { kind: 'unavailable' };

interface Label {
  arrow: string;
  label: string;
}

const LABELS: Readonly<Record<Direction, Label>> = {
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
    <p class="text" aria-live="polite" [attr.aria-busy]="state().kind === 'loading'">
      @if (visible()) {
        @if (direction(); as d) {
          Suggested move: <span class="arrow" aria-hidden="true">{{ d.arrow }}</span><strong>{{
            d.label
          }}</strong>
        } @else if (state().kind === 'loading') {
          Thinking…
        } @else {
          No suggestion available.
        }
      }
    </p>
  `,
  styles: `
    /* Fixed sizes keep the layout still while suggestions change (e.g. during "Complete"). */
    :host {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 0.25rem 1rem;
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
      width: 13rem;
      margin: 0;
      white-space: nowrap;
    }
    .arrow,
    strong {
      display: inline-block;
      font-weight: 700;
      color: #3255a4;
    }
    .arrow {
      width: 1.5em;
      text-align: center;
    }
  `,
})
export class SuggestionComponent {
  readonly state = input.required<SuggestionState>();
  readonly visible = model(false);

  /**
   * The suggestion to show. While the next one loads, the previous one stays, so the text does
   * not flash "Thinking…" after every move; "Thinking…" only shows when there is none yet.
   */
  protected readonly direction = linkedSignal<SuggestionState, Label | undefined>({
    source: this.state,
    computation: (state, previous) => {
      switch (state.kind) {
        case 'ready':
          return LABELS[state.direction];
        case 'loading':
          return previous?.value;
        case 'unavailable':
          return undefined;
      }
    },
  });
}
