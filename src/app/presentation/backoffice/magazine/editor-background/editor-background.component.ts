import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { MagazineEditorStore } from '../../../../application/state/magazine-editor.store';
import {
  BackgroundType,
  GradientStop,
  ImageBackground,
  ImageFit,
  PageBackground,
} from '../../../../core/model/magazine.model';
import { ColorFieldComponent } from '../../../shared/components/color-field/color-field.component';
import { ImageUploadComponent } from '../../../shared/components/image-upload/image-upload.component';
import { readNumber } from '../../../shared/utils/number-input';

const MAX_STOPS = 6;
const MIN_STOPS = 2;

@Component({
  selector: 'cs-editor-background',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    ColorFieldComponent,
    ImageUploadComponent,
  ],
  templateUrl: './editor-background.component.html',
  styleUrl: './editor-background.component.scss',
})
export class EditorBackgroundComponent {
  private readonly store = inject(MagazineEditorStore);

  protected readonly types: readonly BackgroundType[] = ['color', 'gradient', 'image'];
  protected readonly fits: readonly ImageFit[] = ['cover', 'contain'];
  protected readonly background = computed(() => this.store.doc().background);
  protected readonly selected = linkedSignal<BackgroundType>(() => this.background().type);
  protected readonly picture = computed(() => {
    const background = this.background();
    return background.type === 'image' ? background : null;
  });
  protected readonly canAddStop = computed(() => {
    const background = this.background();
    return background.type === 'gradient' && background.stops.length < MAX_STOPS;
  });
  protected readonly canRemoveStop = computed(() => {
    const background = this.background();
    return background.type === 'gradient' && background.stops.length > MIN_STOPS;
  });

  protected setType(type: BackgroundType): void {
    this.selected.set(type);
    const current = this.background();
    if (current.type === type || type === 'image') {
      return;
    }
    const base = this.mainColor(current);
    this.store.setBackground(
      type === 'color'
        ? { type: 'color', color: base }
        : { type: 'gradient', angle: 180, stops: [{ color: base, at: 0 }, { color: '#111114', at: 100 }] },
    );
  }

  protected setColor(color: string): void {
    const current = this.background();
    if (current.type === 'color' || current.type === 'image') {
      this.store.setBackground({ ...current, color });
    }
  }

  protected setAngle(event: Event): void {
    const angle = readNumber(event, 0, 360);
    const current = this.background();
    if (angle !== null && current.type === 'gradient') {
      this.store.setBackground({ ...current, angle });
    }
  }

  protected setStop(index: number, patch: Partial<GradientStop>): void {
    const current = this.background();
    if (current.type === 'gradient') {
      const stops = current.stops.map((stop, position) => (position === index ? { ...stop, ...patch } : stop));
      this.store.setBackground({ ...current, stops });
    }
  }

  protected setStopPosition(index: number, event: Event): void {
    const at = readNumber(event, 0, 100);
    if (at !== null) {
      this.setStop(index, { at });
    }
  }

  protected addStop(): void {
    const current = this.background();
    if (current.type === 'gradient' && current.stops.length < MAX_STOPS) {
      const last = current.stops[current.stops.length - 1];
      this.store.setBackground({ ...current, stops: [...current.stops, { color: last.color, at: 100 }] });
    }
  }

  protected removeStop(index: number): void {
    const current = this.background();
    if (current.type === 'gradient' && current.stops.length > MIN_STOPS) {
      this.store.setBackground({ ...current, stops: current.stops.filter((_, position) => position !== index) });
    }
  }

  protected setImage(url: string): void {
    const current = this.background();
    this.store.setBackground(
      current.type === 'image'
        ? { ...current, url }
        : { type: 'image', url, fit: 'cover', x: 50, y: 50, color: this.mainColor(current), opacity: 1 },
    );
  }

  protected removeImage(): void {
    const current = this.background();
    if (current.type === 'image') {
      this.store.setBackground({ type: 'color', color: current.color });
    }
    this.selected.set('color');
  }

  protected setFit(fit: ImageFit): void {
    const current = this.background();
    if (current.type === 'image') {
      this.store.setBackground({ ...current, fit });
    }
  }

  protected setNumber(key: 'x' | 'y' | 'opacity', event: Event, min: number, max: number): void {
    const value = readNumber(event, min, max);
    const current = this.background();
    if (value !== null && current.type === 'image') {
      this.store.setBackground({ ...current, [key]: value } as ImageBackground);
    }
  }

  private mainColor(background: PageBackground): string {
    if (background.type === 'gradient') {
      return background.stops[0]?.color ?? '#ffffff';
    }
    return background.color;
  }
}
