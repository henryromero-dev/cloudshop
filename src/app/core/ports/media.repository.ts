import { Observable } from 'rxjs';

export interface UploadedImage {
  /** Public url of the stored image, ready to be saved on a category, product or variant. */
  url: string;
}

export abstract class MediaRepository {
  /** Sends the picture to the server, which stores it on its own disk. */
  abstract uploadImage(file: File): Observable<UploadedImage>;
}
