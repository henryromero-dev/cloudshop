import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslocoService } from '@jsverse/transloco';

const DURATION_MS = 4000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly transloco = inject(TranslocoService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  public success(messageKey: string): void {
    this.open(messageKey);
  }

  public error(messageKey: string): void {
    this.open(messageKey);
  }

  private open(messageKey: string): void {
    // Messages are for people looking at a screen; there is none while the server draws a page.
    if (!this.isBrowser) {
      return;
    }
    this.snackBar.open(
      this.transloco.translate(messageKey),
      this.transloco.translate('common.close'),
      {
        duration: DURATION_MS,
        horizontalPosition: 'center',
        verticalPosition: 'top',
        panelClass: 'notification-panel',
      },
    );
  }
}
