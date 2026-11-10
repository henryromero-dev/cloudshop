import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Page, PageRequest } from '../../core/model/page.model';
import { LibraryImage, LibraryQuery, MediaRepository, UploadedImage } from '../../core/ports/media.repository';
import { ApiClient } from './api-client';

@Injectable()
export class HttpMediaRepository extends MediaRepository {
  private readonly api = inject(ApiClient);

  public uploadImage(file: File): Observable<UploadedImage> {
    return this.api.post<UploadedImage>('/admin/media/images', this.formOf(file));
  }

  public uploadToLibrary(file: File): Observable<UploadedImage> {
    return this.api.post<UploadedImage>('/admin/media/library', this.formOf(file));
  }

  public listLibrary(request: PageRequest, query: LibraryQuery = {}): Observable<Page<LibraryImage>> {
    return this.api.get<Page<LibraryImage>>('/admin/media/library', { params: { ...request, ...query } });
  }

  private formOf(file: File): FormData {
    const body = new FormData();
    body.append('file', file, file.name);
    return body;
  }
}
