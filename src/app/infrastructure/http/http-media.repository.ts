import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { MediaRepository, UploadedImage } from '../../core/ports/media.repository';
import { ApiClient } from './api-client';

@Injectable()
export class HttpMediaRepository extends MediaRepository {
  private readonly api = inject(ApiClient);

  public uploadImage(file: File): Observable<UploadedImage> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.api.post<UploadedImage>('/admin/media/images', body);
  }
}
