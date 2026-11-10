import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslocoPipe } from '@jsverse/transloco';
import { MagazineEditorStore } from '../../../../application/state/magazine-editor.store';
import { zIndexOf } from '../../../../core/model/magazine-layout';
import {
  ElementType,
  PageElement,
  SHAPE_KINDS,
  ShapeKind,
  elementLabel,
  newImageElement,
  newShapeElement,
  newTextElement,
} from '../../../../core/model/magazine.model';
import { MediaLibraryService } from '../../../shared/services/media-library.service';
import { SHAPE_ICONS } from '../utils/shape-icons';

interface LayerRow {
  element: PageElement;
  level: number;
  label: string;
  icon: string;
  selected: boolean;
}

const ICONS: Record<ElementType, string> = { text: 'title', image: 'image', shape: 'category' };

@Component({
  selector: 'cs-editor-layers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [DragDropModule, MatButtonModule, MatIconModule, MatTooltipModule, TranslocoPipe],
  templateUrl: './editor-layers.component.html',
  styleUrl: './editor-layers.component.scss',
})
export class EditorLayersComponent {
  protected readonly store = inject(MagazineEditorStore);
  private readonly library = inject(MediaLibraryService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly shapeKinds = SHAPE_KINDS;
  protected readonly shapeIcons = SHAPE_ICONS;

  protected readonly rows = computed<LayerRow[]>(() => {
    const selected = new Set(this.store.selection());
    return this.store
      .doc()
      .elements.map((element, index) => ({
        element,
        level: zIndexOf(index),
        label: elementLabel(element),
        icon: element.type === 'shape' ? SHAPE_ICONS[element.shape] : ICONS[element.type],
        selected: selected.has(element.id),
      }))
      .reverse();
  });

  protected addText(): void {
    this.store.add(newTextElement());
  }

  protected addShape(kind: ShapeKind): void {
    this.store.add(newShapeElement(kind));
  }

  protected chooseImage(): void {
    this.library
      .pick()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((url) => this.addImage(url));
  }

  private addImage(url: string): void {
    const ratio = this.store.doc().ratio;
    const picture = new Image();
    picture.onload = () => this.store.add(newImageElement(url, picture.naturalWidth / picture.naturalHeight, ratio));
    picture.onerror = () => this.store.add(newImageElement(url, 1, ratio));
    picture.src = url;
  }

  protected select(event: MouseEvent, element: PageElement): void {
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      this.store.toggleSelection(element.id);
    } else {
      this.store.select([element.id]);
    }
  }

  protected toggle(key: 'hidden' | 'locked', element: PageElement): void {
    this.store.patchElement(element.id, { [key]: !element[key] });
  }

  protected drop(event: CdkDragDrop<LayerRow[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    const total = this.rows().length;
    const moved = this.rows()[event.previousIndex];
    this.store.moveElementToIndex(moved.element.id, total - 1 - event.currentIndex);
  }
}
