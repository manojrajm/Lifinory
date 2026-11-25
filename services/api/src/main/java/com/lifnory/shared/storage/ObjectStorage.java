package com.lifnory.shared.storage;

import java.time.Duration;

/**
 * Storage agnostic interface for managing private object storage binaries.
 * Decouples business logic from specific cloud providers (MinIO, AWS S3, Cloudflare R2).
 */
public interface ObjectStorage {

    /**
     * Creates a short-lived pre-signed PUT URL for direct client-to-storage upload.
     */
    UploadAuthorization createUploadAuthorization(String objectKey, String contentType, long contentLength);

    /**
     * Inspects stored object metadata and existence without downloading the payload.
     */
    StoredObjectHead head(String objectKey);

    /**
     * Generates a short-lived pre-signed GET URL for secure document viewing/downloading.
     */
    DownloadAuthorization createDownloadAuthorization(String objectKey, Duration validity);

    /**
     * Deletes an object from storage.
     */
    void delete(String objectKey);

    /**
     * Checks if an object exists in storage.
     */
    boolean exists(String objectKey);
}
