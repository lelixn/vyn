export interface StoredObject {
  key: string;
  url: string;
}

export interface SignedUpload {
  url: string;
  fields: Record<string, string>;
  method: "PUT" | "POST";
}

export interface StorageProvider {
  name: "local" | "s3" | "cloudinary";
  putObject(key: string, bytes: Buffer, contentType: string): Promise<StoredObject>;
  deleteObject(key: string): Promise<void>;
  getSignedUploadUrl?(key: string, contentType: string, expiresSeconds?: number): Promise<SignedUpload>;
}
