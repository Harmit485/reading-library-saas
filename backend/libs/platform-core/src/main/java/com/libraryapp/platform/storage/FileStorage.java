package com.libraryapp.platform.storage;

/**
 * Port for object storage (photos, ID scans, bill images). The implementation ({@code
 * S3FileStorage} in service-core) targets any S3-compatible backend — MinIO in dev, Cloudflare R2
 * in prod. Callers store the returned key and stream bytes back through the app, so no public
 * bucket or presigned URLs are needed.
 */
public interface FileStorage {

  void upload(String key, byte[] content, String contentType);

  byte[] download(String key);

  boolean exists(String key);

  /** Remove an object. No-op if the key does not exist. */
  void delete(String key);
}
