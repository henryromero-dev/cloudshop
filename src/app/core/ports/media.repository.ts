import { Observable } from 'rxjs';
import { Page, PageRequest } from '../model/page.model';

export interface UploadedImage {
  /** Public url of the stored image, ready to be saved on a category, product or variant. */
  url: string;
}

export interface LibraryImage {
  url: string;
  /** Readable version of the name the file had when it was uploaded; `null` when it had none. */
  name: string | null;
  bytes: number;
  uploadedAt: string;
}

export interface LibraryQuery {
  /** Part of the name. */
  q?: string;
  /** Instants (ISO 8601) that bound the upload date, both included. */
  from?: string;
  to?: string;
}

export abstract class MediaRepository {
  /** Sends the picture to the server, which stores it on its own disk for the shop. */
  abstract uploadImage(file: File): Observable<UploadedImage>;
  /** Sends the picture to the library: bigger, named after the file and kept to be used again. */
  abstract uploadToLibrary(file: File): Observable<UploadedImage>;
  /** The pictures of the library, newest first. */
  abstract listLibrary(request: PageRequest, query?: LibraryQuery): Observable<Page<LibraryImage>>;
}
