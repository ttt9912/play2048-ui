import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Direction } from '../generated/api';
import { SuggestionComponent, SuggestionState } from './suggestion';

describe('SuggestionComponent', () => {
  let fixture: ComponentFixture<SuggestionComponent>;

  async function render(state: SuggestionState, visible: boolean): Promise<string> {
    fixture = TestBed.createComponent(SuggestionComponent);
    fixture.componentRef.setInput('state', state);
    fixture.componentRef.setInput('visible', visible);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector('.text')?.textContent ?? '';
  }

  it('shows nothing while the control is off', async () => {
    expect((await render({ kind: 'ready', direction: Direction.Left }, false)).trim()).toBe('');
  });

  it('shows the suggested direction while the control is on', async () => {
    const text = await render({ kind: 'ready', direction: Direction.Left }, true);
    expect(text).toContain('Suggested move');
    expect(text).toContain('Left');
  });

  it('shows loading and unavailable states', async () => {
    expect(await render({ kind: 'loading' }, true)).toContain('Thinking');
    expect(await render({ kind: 'unavailable' }, true)).toContain('No suggestion available');
  });

  it('keeps the previous suggestion while the next one loads', async () => {
    await render({ kind: 'ready', direction: Direction.Left }, true);

    fixture.componentRef.setInput('state', { kind: 'loading' });
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).querySelector('.text')!;
    expect(text.textContent).toContain('Left');
    expect(text.textContent).not.toContain('Thinking');
    expect(text.getAttribute('aria-busy')).toBe('true');
  });

  it('drops the previous suggestion once none is available', async () => {
    await render({ kind: 'ready', direction: Direction.Left }, true);

    fixture.componentRef.setInput('state', { kind: 'loading' });
    fixture.componentRef.setInput('state', { kind: 'unavailable' });
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('.text')?.textContent).toContain(
      'No suggestion available',
    );
  });

  it('updates the visible model when the checkbox is toggled', async () => {
    await render({ kind: 'loading' }, false);
    const checkbox = (fixture.nativeElement as HTMLElement).querySelector('input')!;

    checkbox.click();

    expect(fixture.componentInstance.visible()).toBe(true);
  });
});
