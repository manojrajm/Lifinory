package com.lifnory.shared.storage;

import java.net.URL;
import java.time.Instant;

/**
 * Short-lived signed authorization contract enabling authorized, private downloads from object storage.
 */
public record DownloadAuthorization(
    String objectKey,
    URL downloadUrl,
    Instant expiresAt
) {}
