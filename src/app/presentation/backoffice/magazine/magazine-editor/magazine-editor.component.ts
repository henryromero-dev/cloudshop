import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../../application/safe-resource';
import { MagazineEditorStore } from '../../../../application/state/magazine-editor.store';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { EditorLayersComponent } from '../editor-layers/editor-layers.component';
import { EditorPropertiesComponent } from '../editor-properties/editor-properties.component';
import { EditorStageComponent } from '../editor-stage/editor-stage.component';
import { EditorPreviewService } from '../services/editor-preview.service';
import { TextSessionService } from '../services/text-session.service';

const NUDGE = 0.2;
const NUDGE_LARGE = 2;
const TYPING = 'input, textarea, select, [contenteditable="true"]';

const STATUS_BADGE: Record<string, string> = {
  saved: 'badge--success',
  saving: '',
  dirty: 'badge--warning',
  error: 'badge--danger',
};

@Component({
  selector: 'cs-magazine-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatTooltipModule,
    RouterLink,
    TranslocoPipe,
    LoadingOverlayComponent,
    EditorLayersComponent,
    EditorPropertiesComponent,
    EditorStageComponent,
  ],
  providers: [MagazineEditorStore, TextSessionService, EditorPreviewService],
  host: { '(window:keydown)': 'onKeydown($event)' },
  templateUrl: './magazine-editor.component.html',
  styleUrl: './magazine-editor.component.scss',
})
export class MagazineEditorComponent {
  protected readonly store = inject(MagazineEditorStore);
  private readonly session = inject(TextSessionService);
  protected readonly preview = inject(EditorPreviewService);

  public readonly id = input.required<string>();

  private readonly loaded = safeResource({
    params: () => this.id(),
    stream: ({ params }) => this.store.load(params),
  });
  protected readonly isLoading = this.loaded.isLoading;
  protected readonly isReady = computed(() => this.store.pageId() !== null);
  protected readonly statusBadge = computed(() => STATUS_BADGE[this.store.status()]);

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.target as HTMLElement | null)?.closest(TYPING)) {
      return;
    }
    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();

    if (modifier && key === 'z') {
      event.preventDefault();
      event.shiftKey ? this.store.redo() : this.store.undo();
    } else if (modifier && key === 'y') {
      event.preventDefault();
      this.store.redo();
    } else if (modifier && key === 's') {
      event.preventDefault();
      this.store.saveNow();
    } else if (modifier && key === 'd') {
      event.preventDefault();
      this.store.duplicateSelected();
    } else if (modifier && key === 'a') {
      event.preventDefault();
      this.store.selectAll();
    } else if (key === 'delete' || key === 'backspace') {
      event.preventDefault();
      this.store.removeSelected();
    } else if (key === 'escape') {
      this.session.stop();
      this.store.clearSelection();
    } else if (key.startsWith('arrow')) {
      this.nudge(event, key);
    }
  }

  private nudge(event: KeyboardEvent, key: string): void {
    if (this.store.selection().length === 0) {
      return;
    }
    event.preventDefault();
    const step = event.shiftKey ? NUDGE_LARGE : NUDGE;
    const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
    const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
    this.store.updateSelected((element) =>
      element.locked ? element : { ...element, x: Math.round((element.x + dx) * 100) / 100, y: Math.round((element.y + dy) * 100) / 100 },
    );
  }
}
