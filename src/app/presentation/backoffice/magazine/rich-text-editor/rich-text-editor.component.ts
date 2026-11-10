import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, viewChild } from '@angular/core';
import { Editor } from '@tiptap/core';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import StarterKit from '@tiptap/starter-kit';
import { TextSessionService } from '../services/text-session.service';

@Component({
  selector: 'cs-rich-text-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: '<div class="rich-text-editor" #host></div>',
  styleUrl: './rich-text-editor.component.scss',
})
export class RichTextEditorComponent {
  private readonly session = inject(TextSessionService);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private editor: Editor | null = null;

  public readonly html = input.required<string>();
  public readonly htmlChange = output<string>();

  constructor() {
    afterNextRender(() => {
      this.editor = new Editor({
        element: this.host().nativeElement,
        extensions: [
          StarterKit.configure({
            code: false,
            codeBlock: false,
            horizontalRule: false,
            heading: { levels: [1, 2, 3] },
            link: { openOnClick: false, autolink: false },
          }),
          TextStyle,
          Color,
        ],
        content: this.html(),
        editorProps: { attributes: { class: 'magazine-page__text' } },
        onUpdate: ({ editor }) => this.htmlChange.emit(editor.getHTML()),
        onTransaction: () => this.session.tick.update((value) => value + 1),
      });
      this.session.editor.set(this.editor);
      this.editor.commands.focus('end');
    });
    inject(DestroyRef).onDestroy(() => {
      this.session.editor.set(null);
      this.editor?.destroy();
    });
  }
}
