package com.lifnory.shared.storage;

import java.time.Instant;

/**
 * Metadata snapshot for an object stored in S3/MinIO.
 */
public record StoredObjectHead(
    String objectKey,
    long contentLength,
    String contentType,
    String eTag,
    Instant lastModified
) {}
