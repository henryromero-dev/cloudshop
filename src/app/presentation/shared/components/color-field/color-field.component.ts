import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

const HEX = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

@Component({
  selector: 'cs-color-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatFormFieldModule, MatInputModule],
  templateUrl: './color-field.component.html',
  styleUrl: './color-field.component.scss',
})
export class ColorFieldComponent {
  public readonly label = input.required<string>();
  public readonly value = input.required<string>();
  public readonly valueChange = output<string>();

  protected readonly swatch = computed(() => {
    const value = this.value();
    if (/^#[0-9a-fA-F]{6}/.test(value)) {
      return value.slice(0, 7);
    }
    const short = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])/.exec(value);
    return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : '#000000';
  });

  protected commitText(event: Event): void {
    const element = event.target as HTMLInputElement;
    const text = element.value.trim();
    if (HEX.test(text)) {
      this.valueChange.emit(text);
    } else {
      element.value = this.value();
    }
  }

  protected commitSwatch(event: Event): void {
    this.valueChange.emit((event.target as HTMLInputElement).value);
  }
}
