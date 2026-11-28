package com.lifnory.shared.storage;

import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.*;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Production-ready S3-compatible adapter for MinIO, AWS S3, and Cloudflare R2.
 * Issues pre-signed upload/download URLs directly to clients, bypassing backend bandwidth bottlenecks.
 */
@Service
public class S3ObjectStorage implements ObjectStorage {

    private static final Logger log = LoggerFactory.getLogger(S3ObjectStorage.class);

    private final S3Client s3Client;
    private final S3Presigner defaultPresigner;
    private final String bucketName;
    private final long defaultPresignedExpirySeconds;
    private final String internalEndpoint;
    private final String configuredPublicEndpoint;
    private final String region;
    private final String accessKey;
    private final String secretKey;
    private final boolean pathStyleAccess;
    private final ConcurrentHashMap<URI, S3Presigner> presignerCache = new ConcurrentHashMap<>();

    public S3ObjectStorage(
            S3Client s3Client,
            S3Presigner s3Presigner,
            @Value("${storage.s3.bucket:lifnory-vault-private}") String bucketName,
            @Value("${storage.s3.presigned-expiry-seconds:900}") long defaultPresignedExpirySeconds,
            @Value("${storage.s3.endpoint:http://127.0.0.1:9000}") String internalEndpoint,
            @Value("${storage.s3.public-endpoint:}") String configuredPublicEndpoint,
            @Value("${storage.s3.region:us-east-1}") String region,
            @Value("${storage.s3.access-key:lifnory_app}") String accessKey,
            @Value("${storage.s3.secret-key:ManojRaj@1}") String secretKey,
            @Value("${storage.s3.path-style-access:true}") boolean pathStyleAccess
    ) {
        this.s3Client = s3Client;
        this.defaultPresigner = s3Presigner;
        this.bucketName = bucketName != null ? bucketName.trim() : "";
        this.defaultPresignedExpirySeconds = defaultPresignedExpirySeconds;
        this.internalEndpoint = internalEndpoint != null ? internalEndpoint.trim() : "";
        this.configuredPublicEndpoint = configuredPublicEndpoint != null ? configuredPublicEndpoint.trim() : "";
        this.region = region != null ? region.trim() : "us-east-1";
        this.accessKey = accessKey != null ? accessKey.trim() : "";
        this.secretKey = secretKey != null ? secretKey.trim() : "";
        this.pathStyleAccess = pathStyleAccess;
    }

    @PreDestroy
    public void cleanup() {
        presignerCache.values().forEach(S3Presigner::close);
        presignerCache.clear();
    }

    private S3Presigner resolvePresigner(URI publicEndpointOverride) {
        // Explicit non-local configured public endpoint takes precedence (e.g., production S3 / R2 / CDN)
        if (configuredPublicEndpoint != null
                && !configuredPublicEndpoint.isBlank()
                && !isLocalEndpoint(configuredPublicEndpoint)) {
            URI customUri = S3ObjectStorageConfig.resolveCustomEndpointOverride(configuredPublicEndpoint);
            if (customUri == null) {
                return defaultPresigner;
            }
            return presignerCache.computeIfAbsent(customUri, this::buildPresigner);
        }

        // In local dev (localhost/127.0.0.1 MinIO), sign against the caller's reachable LAN IP/host
        if (publicEndpointOverride != null && isLocalEndpoint(internalEndpoint)) {
            return presignerCache.computeIfAbsent(publicEndpointOverride, this::buildPresigner);
        }

        return defaultPresigner;
    }

    private boolean isLocalEndpoint(String endpoint) {
        return endpoint != null && (endpoint.contains("127.0.0.1") || endpoint.contains("localhost"));
    }

    private S3Presigner buildPresigner(URI endpointUri) {
        log.info("Creating cached S3Presigner for client-reachable endpoint: {}", endpointUri);
        return S3Presigner.builder()
                .endpointOverride(endpointUri)
                .region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(pathStyleAccess)
                        .build())
                .build();
    }

    @Override
    public UploadAuthorization createUploadAuthorization(String objectKey, String contentType, long contentLength) {
        return createUploadAuthorization(objectKey, contentType, contentLength, null);
    }

    @Override
    public UploadAuthorization createUploadAuthorization(
            String objectKey,
            String contentType,
            long contentLength,
            URI publicEndpointOverride
    ) {
        Duration duration = Duration.ofSeconds(defaultPresignedExpirySeconds);
        Instant expiresAt = Instant.now().plus(duration);

        PutObjectRequest.Builder putRequestBuilder = PutObjectRequest.builder()
                .bucket(bucketName)
                .key(objectKey);

        if (contentType != null && !contentType.isBlank()) {
            putRequestBuilder.contentType(contentType.trim());
        }

        PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                .signatureDuration(duration)
                .putObjectRequest(putRequestBuilder.build())
                .build();

        PresignedPutObjectRequest presigned = resolvePresigner(publicEndpointOverride)
                .presignPutObject(presignRequest);

        Map<String, String> headers = new java.util.TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        presigned.httpRequest().headers().forEach((name, values) -> {
            if (!"host".equalsIgnoreCase(name) && values != null && !values.isEmpty()) {
                headers.put(name, String.join(",", values));
            }
        });
        if (!headers.containsKey("Content-Type") && contentType != null && !contentType.isBlank()) {
            headers.put("Content-Type", contentType.trim());
        }

        log.info("Presigned PUT URL issued for bucket='{}', host='{}', key='{}', signedHeaders={}",
                bucketName, presigned.url().getHost(), objectKey, presigned.signedHeaders().keySet());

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
        return createDownloadAuthorization(objectKey, validity, null);
    }

    @Override
    public DownloadAuthorization createDownloadAuthorization(
            String objectKey,
            Duration validity,
            URI publicEndpointOverride
    ) {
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

        PresignedGetObjectRequest presigned = resolvePresigner(publicEndpointOverride)
                .presignGetObject(presignRequest);

        log.debug("Generated pre-signed download URL {} for object key: {} (expires: {})",
                presigned.url(), objectKey, expiresAt);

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
