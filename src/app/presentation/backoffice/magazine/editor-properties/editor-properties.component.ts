import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslocoPipe } from '@jsverse/transloco';
import { MagazineEditorStore } from '../../../../application/state/magazine-editor.store';
import { AlignEdge, zIndexOf } from '../../../../core/model/magazine-layout';
import {
  ANIMATION_TYPES,
  AnimationType,
  DEFAULT_ANIMATION,
  ImageFit,
  MAGAZINE_FONTS,
  PAGE_RATIOS,
  SHAPE_KINDS,
  ShapeKind,
  TextAlign,
} from '../../../../core/model/magazine.model';
import { ColorFieldComponent } from '../../../shared/components/color-field/color-field.component';
import { ImageUploadComponent } from '../../../shared/components/image-upload/image-upload.component';
import { readNumber } from '../../../shared/utils/number-input';
import { SHAPE_ICONS } from '../utils/shape-icons';
import { EditorBackgroundComponent } from '../editor-background/editor-background.component';
import { EditorPreviewService } from '../services/editor-preview.service';
import { TextSessionService } from '../services/text-session.service';
import { TextToolbarComponent } from '../text-toolbar/text-toolbar.component';

type NumericKey = 'x' | 'y' | 'w' | 'h' | 'rotation' | 'opacity';

interface NumericField {
  key: NumericKey;
  label?: string;
  labelKey?: string;
  min: number;
  max: number;
  step: number;
}

const TRANSPARENT = '#00000000';
const round = (value: number): number => Math.round(value * 100) / 100;

@Component({
  selector: 'cs-editor-properties',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTooltipModule,
    TranslocoPipe,
    ColorFieldComponent,
    ImageUploadComponent,
    EditorBackgroundComponent,
    TextToolbarComponent,
  ],
  templateUrl: './editor-properties.component.html',
  styleUrl: './editor-properties.component.scss',
})
export class EditorPropertiesComponent {
  protected readonly store = inject(MagazineEditorStore);
  private readonly session = inject(TextSessionService);
  protected readonly preview = inject(EditorPreviewService);

  protected readonly fonts = MAGAZINE_FONTS;
  protected readonly ratios = PAGE_RATIOS;
  protected readonly aligns: readonly TextAlign[] = ['left', 'center', 'right', 'justify'];
  protected readonly alignIcons: Record<TextAlign, string> = {
    left: 'format_align_left',
    center: 'format_align_center',
    right: 'format_align_right',
    justify: 'format_align_justify',
  };
  protected readonly fits: readonly ImageFit[] = ['cover', 'contain'];
  protected readonly shapes: readonly ShapeKind[] = SHAPE_KINDS;
  protected readonly shapeIcons = SHAPE_ICONS;
  protected readonly frameFields: readonly NumericField[] = [
    { key: 'x', label: 'X %', min: -100, max: 200, step: 0.5 },
    { key: 'y', label: 'Y %', min: -100, max: 200, step: 0.5 },
    { key: 'w', label: 'W %', min: 0.1, max: 300, step: 0.5 },
    { key: 'h', label: 'H %', min: 0.1, max: 300, step: 0.5 },
    { key: 'rotation', labelKey: 'backoffice.magazine.rotation', min: -360, max: 360, step: 1 },
    { key: 'opacity', labelKey: 'backoffice.magazine.opacity', min: 0, max: 1, step: 0.05 },
  ];
  protected readonly alignEdges: readonly { edge: AlignEdge; icon: string }[] = [
    { edge: 'left', icon: 'align_horizontal_left' },
    { edge: 'hcenter', icon: 'align_horizontal_center' },
    { edge: 'right', icon: 'align_horizontal_right' },
    { edge: 'top', icon: 'align_vertical_top' },
    { edge: 'vcenter', icon: 'align_vertical_center' },
    { edge: 'bottom', icon: 'align_vertical_bottom' },
  ];

  protected readonly animationTypes = ANIMATION_TYPES;
  protected readonly transparentColor = TRANSPARENT;
  protected readonly showSource = signal(false);
  protected readonly selected = this.store.selectedElements;
  protected readonly single = computed(() => (this.selected().length === 1 ? this.selected()[0] : null));
  protected readonly frame = computed(() => {
    const element = this.single();
    return element
      ? {
          x: round(element.x),
          y: round(element.y),
          w: round(element.w),
          h: round(element.h),
          rotation: round(element.rotation),
          opacity: round(element.opacity),
        }
      : null;
  });
  protected readonly level = computed(() => {
    const element = this.single();
    return element ? zIndexOf(this.store.doc().elements.findIndex((candidate) => candidate.id === element.id)) : 0;
  });
  protected readonly levels = computed(() => this.store.doc().elements.length);
  protected readonly allLocked = computed(() => this.selected().every((element) => element.locked));
  protected readonly allHidden = computed(() => this.selected().every((element) => element.hidden));
  protected readonly ratio = computed(() => this.store.doc().ratio);
  protected readonly animation = computed(() => this.selected()[0]?.animation ?? DEFAULT_ANIMATION);

  protected setAnimationType(type: AnimationType): void {
    this.store.setAnimationOfSelected({ type });
  }

  protected setAnimationNumber(key: 'duration' | 'delay', event: Event, min: number, max: number): void {
    const value = readNumber(event, min, max);
    if (value !== null) {
      this.store.setAnimationOfSelected({ [key]: value });
    }
  }

  protected patch(key: string, value: string | number | boolean): void {
    this.store.patchSelected({ [key]: value });
  }

  protected patchNumber(key: string, event: Event, min: number, max: number): void {
    const value = readNumber(event, min, max);
    if (value !== null) {
      this.patch(key, value);
    }
  }

  protected setTitle(event: Event): void {
    const title = (event.target as HTMLInputElement).value.trim();
    if (title) {
      this.store.setTitle(title);
    }
  }

  protected patchText(key: string, event: Event): void {
    this.patch(key, (event.target as HTMLInputElement).value);
  }

  protected setText(event: Event): void {
    const element = this.single();
    if (element) {
      this.store.patchElement(element.id, { html: (event.target as HTMLTextAreaElement).value });
    }
  }

  protected stopEditing(): void {
    this.session.stop();
  }

  protected setRatio(value: number): void {
    this.store.setRatio(value);
  }

  protected toggleFill(element: { fill: string }, transparent: boolean): void {
    this.patch('fill', transparent ? TRANSPARENT : element.fill === TRANSPARENT ? '#e6177e' : element.fill);
  }
}
