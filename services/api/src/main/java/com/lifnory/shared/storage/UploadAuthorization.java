package com.lifnory.shared.storage;

import java.net.URL;
import java.time.Instant;
import java.util.Map;

/**
 * Short-lived signed authorization contract enabling direct, private uploads to object storage.
 */
public record UploadAuthorization(
    String objectKey,
    URL uploadUrl,
    String httpMethod,
    Map<String, String> requiredHeaders,
    Instant expiresAt
) {}
