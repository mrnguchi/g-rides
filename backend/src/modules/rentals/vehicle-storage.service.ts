import { Injectable } from '@nestjs/common';
import { LicenceStorageService } from '../licences/licence-storage.service';

/** Documents and pre-verification photos are authenticated Cloudinary assets. */
@Injectable()
export class VehicleStorageService {
  constructor(private readonly documents: LicenceStorageService) {}

  prepare(buffer: Buffer, photo: boolean) {
    // Inspect bytes, not the client filename or MIME header.
    const pdf = buffer.subarray(0, 5).toString() === '%PDF-';
    return this.documents.prepare(buffer, !photo && pdf, 'Vehicle document');
  }
  upload(publicId: string, buffer: Buffer) { return this.documents.upload(publicId, buffer); }
  accessUrl(publicId: string) { return this.documents.accessUrl(publicId); }
}
