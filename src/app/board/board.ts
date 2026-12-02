import { Component, input } from '@angular/core';
import { Game } from '../generated/api';

/** Presentational 4×4 board. Renders the rows it is given; no API access. */
@Component({
  selector: 'app-board',
  template: `
    <div class="board" role="grid" aria-label="Game board" aria-readonly="true">
      @for (row of board(); track $index; let r = $index) {
        <div class="row" role="row">
          @for (cell of row; track $index; let c = $index) {
            <div
              class="cell"
              role="gridcell"
              [attr.data-value]="cell"
              [class.tile]="cell !== null"
              [class.long]="cell !== null && cell >= 1000"
              [attr.aria-label]="'Row ' + (r + 1) + ', column ' + (c + 1) + ': ' + (cell ?? 'empty')"
            >
              {{ cell }}
            </div>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './board.scss',
})
export class BoardComponent {
  readonly board = input.required<Game['board']>();
}
