import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { ColorFieldComponent } from '../../../shared/components/color-field/color-field.component';
import { TextSessionService } from '../services/text-session.service';

@Component({
  selector: 'cs-text-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslocoPipe, ColorFieldComponent],
  templateUrl: './text-toolbar.component.html',
  styleUrl: './text-toolbar.component.scss',
})
export class TextToolbarComponent {
  private readonly session = inject(TextSessionService);

  protected readonly ready = computed(() => this.session.editor() !== null);
  protected readonly showLink = signal(false);
  protected readonly linkUrl = signal('');
  protected readonly color = signal('#111114');

  protected readonly active = computed(() => {
    this.session.tick();
    const editor = this.session.editor();
    return {
      bold: editor?.isActive('bold') ?? false,
      italic: editor?.isActive('italic') ?? false,
      underline: editor?.isActive('underline') ?? false,
      strike: editor?.isActive('strike') ?? false,
      h1: editor?.isActive('heading', { level: 1 }) ?? false,
      h2: editor?.isActive('heading', { level: 2 }) ?? false,
      h3: editor?.isActive('heading', { level: 3 }) ?? false,
      bullet: editor?.isActive('bulletList') ?? false,
      ordered: editor?.isActive('orderedList') ?? false,
      quote: editor?.isActive('blockquote') ?? false,
      link: editor?.isActive('link') ?? false,
    };
  });

  protected bold(): void {
    this.session.editor()?.chain().focus().toggleBold().run();
  }

  protected italic(): void {
    this.session.editor()?.chain().focus().toggleItalic().run();
  }

  protected underline(): void {
    this.session.editor()?.chain().focus().toggleUnderline().run();
  }

  protected strike(): void {
    this.session.editor()?.chain().focus().toggleStrike().run();
  }

  protected heading(level: 1 | 2 | 3): void {
    this.session.editor()?.chain().focus().toggleHeading({ level }).run();
  }

  protected bulletList(): void {
    this.session.editor()?.chain().focus().toggleBulletList().run();
  }

  protected orderedList(): void {
    this.session.editor()?.chain().focus().toggleOrderedList().run();
  }

  protected blockquote(): void {
    this.session.editor()?.chain().focus().toggleBlockquote().run();
  }

  protected clearFormat(): void {
    this.session.editor()?.chain().focus().unsetAllMarks().clearNodes().run();
  }

  protected setColor(value: string): void {
    this.color.set(value);
    this.session.editor()?.chain().focus().setColor(value).run();
  }

  protected openLink(): void {
    const current = this.session.editor()?.getAttributes('link')['href'] as string | undefined;
    this.linkUrl.set(current ?? '');
    this.showLink.set(true);
  }

  protected applyLink(): void {
    const raw = this.linkUrl().trim();
    const editor = this.session.editor();
    if (!editor) {
      return;
    }
    if (!raw) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      const href = /^(https?:\/\/|mailto:)/i.test(raw) ? raw : `https://${raw}`;
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    }
    this.showLink.set(false);
  }

  protected removeLink(): void {
    this.session.editor()?.chain().focus().extendMarkRange('link').unsetLink().run();
    this.showLink.set(false);
  }
}
