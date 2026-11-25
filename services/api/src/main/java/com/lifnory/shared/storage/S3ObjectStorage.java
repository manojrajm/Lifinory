package com.lifnory.shared.storage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * Production-ready S3-compatible adapter for MinIO, AWS S3, and Cloudflare R2.
 * Issues pre-signed upload/download URLs directly to clients, bypassing backend bandwidth bottlenecks.
 */
@Service
public class S3ObjectStorage implements ObjectStorage {

    private static final Logger log = LoggerFactory.getLogger(S3ObjectStorage.class);

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final String bucketName;
    private final long defaultPresignedExpirySeconds;

    public S3ObjectStorage(
            S3Client s3Client,
            S3Presigner s3Presigner,
            @Value("${storage.s3.bucket:lifnory-vault-private}") String bucketName,
            @Value("${storage.s3.presigned-expiry-seconds:900}") long defaultPresignedExpirySeconds
    ) {
        this.s3Client = s3Client;
        this.s3Presigner = s3Presigner;
        this.bucketName = bucketName;
        this.defaultPresignedExpirySeconds = defaultPresignedExpirySeconds;
    }

    @Override
    public UploadAuthorization createUploadAuthorization(String objectKey, String contentType, long contentLength) {
        Duration duration = Duration.ofSeconds(defaultPresignedExpirySeconds);
        Instant expiresAt = Instant.now().plus(duration);

        PutObjectRequest.Builder putRequestBuilder = PutObjectRequest.builder()
                .bucket(bucketName)
                .key(objectKey);

        if (contentType != null && !contentType.isBlank()) {
            putRequestBuilder.contentType(contentType);
        }

        PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                .signatureDuration(duration)
                .putObjectRequest(putRequestBuilder.build())
                .build();

        PresignedPutObjectRequest presigned = s3Presigner.presignPutObject(presignRequest);

        Map<String, String> headers = new HashMap<>();
        if (contentType != null && !contentType.isBlank()) {
            headers.put("Content-Type", contentType);
        }

        log.debug("Generated pre-signed upload URL for object key: {} (expires: {})", objectKey, expiresAt);

        return new UploadAuthorization(
                objectKey,
                presigned.url(),
                "PUT",
                headers,
                expiresAt
        );
    }

    @Override
    public StoredObjectHead head(String objectKey) {
        try {
            HeadObjectResponse response = s3Client.headObject(HeadObjectRequest.builder()
                    .bucket(bucketName)
                    .key(objectKey)
                    .build());

            return new StoredObjectHead(
                    objectKey,
                    response.contentLength(),
                    response.contentType(),
                    response.eTag(),
                    response.lastModified()
            );
        } catch (NoSuchKeyException e) {
            return null;
        } catch (Exception e) {
            log.error("Failed to head object: {}", objectKey, e);
            throw new RuntimeException("Storage head request failed for object: " + objectKey, e);
        }
    }

    @Override
    public DownloadAuthorization createDownloadAuthorization(String objectKey, Duration validity) {
        Duration duration = validity != null ? validity : Duration.ofSeconds(defaultPresignedExpirySeconds);
        Instant expiresAt = Instant.now().plus(duration);

        GetObjectRequest getRequest = GetObjectRequest.builder()
                .bucket(bucketName)
                .key(objectKey)
                .build();

        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(duration)
                .getObjectRequest(getRequest)
                .build();

        PresignedGetObjectRequest presigned = s3Presigner.presignGetObject(presignRequest);

        log.debug("Generated pre-signed download URL for object key: {} (expires: {})", objectKey, expiresAt);

        return new DownloadAuthorization(
                objectKey,
                presigned.url(),
                expiresAt
        );
    }

    @Override
    public void delete(String objectKey) {
        try {
            s3Client.deleteObject(DeleteObjectRequest.builder()
                    .bucket(bucketName)
                    .key(objectKey)
                    .build());
            log.info("Deleted storage object: {}", objectKey);
        } catch (Exception e) {
            log.error("Failed to delete storage object: {}", objectKey, e);
            throw new RuntimeException("Could not delete object: " + objectKey, e);
        }
    }

    @Override
    public boolean exists(String objectKey) {
        return head(objectKey) != null;
    }
}
