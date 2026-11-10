import { Injectable, signal } from '@angular/core';
import type { Editor } from '@tiptap/core';

@Injectable()
export class TextSessionService {
  public readonly editingId = signal<string | null>(null);
  public readonly editor = signal<Editor | null>(null);
  public readonly tick = signal(0);

  public start(id: string): void {
    this.editingId.set(id);
  }

  public stop(): void {
    this.editingId.set(null);
    this.editor.set(null);
  }
}
