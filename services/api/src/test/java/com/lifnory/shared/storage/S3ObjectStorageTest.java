package com.lifnory.shared.storage;

import org.junit.jupiter.api.Test;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.Status;
import org.springframework.test.util.ReflectionTestUtils;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketResponse;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.net.URI;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class S3ObjectStorageTest {

    @Test
    void standardAwsS3EndpointsDoNotUseCustomOverride() {
        assertNull(S3ObjectStorageConfig.resolveCustomEndpointOverride(null));
        assertNull(S3ObjectStorageConfig.resolveCustomEndpointOverride("  "));
        assertNull(S3ObjectStorageConfig.resolveCustomEndpointOverride("https://s3.ap-southeast-2.amazonaws.com"));
        assertNull(S3ObjectStorageConfig.resolveCustomEndpointOverride("https://s3.amazonaws.com/"));

        assertEquals(
                URI.create("http://127.0.0.1:9000"),
                S3ObjectStorageConfig.resolveCustomEndpointOverride(" http://127.0.0.1:9000 ")
        );
        assertEquals(
                URI.create("https://acct123.r2.cloudflarestorage.com"),
                S3ObjectStorageConfig.resolveCustomEndpointOverride("https://acct123.r2.cloudflarestorage.com")
        );
    }

    @Test
    void awsVirtualHostedPresignUsesNativeRegionalHostAndIncludesContentTypeHeader() {
        S3ObjectStorageConfig config = new S3ObjectStorageConfig();
        ReflectionTestUtils.setField(config, "endpoint", "https://s3.ap-southeast-2.amazonaws.com");
        ReflectionTestUtils.setField(config, "region", "ap-southeast-2");
        ReflectionTestUtils.setField(config, "bucketName", "lifinory-2026-908670680847-ap-southeast-2-an");
        ReflectionTestUtils.setField(config, "accessKey", "AKIAIOSFODNN7EXAMPLE");
        ReflectionTestUtils.setField(config, "secretKey", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY");
        ReflectionTestUtils.setField(config, "pathStyleAccess", false);

        try (var presigner = config.s3Presigner()) {
            S3ObjectStorage storage = new S3ObjectStorage(
                    mock(S3Client.class),
                    presigner,
                    "lifinory-2026-908670680847-ap-southeast-2-an",
                    900L,
                    "https://s3.ap-southeast-2.amazonaws.com",
                    "https://s3.ap-southeast-2.amazonaws.com",
                    "ap-southeast-2",
                    "AKIAIOSFODNN7EXAMPLE",
                    "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
                    false
            );

            ObjectStorage.UploadAuthorization auth = storage.createUploadAuthorization(
                    "vaults/v1/doc.pdf",
                    "application/pdf",
                    1024L,
                    URI.create("http://lifnory-mr.duckdns.org:9000")
            );

            assertEquals(
                    "lifinory-2026-908670680847-ap-southeast-2-an.s3.ap-southeast-2.amazonaws.com",
                    auth.uploadUrl().getHost()
            );
            assertEquals("PUT", auth.httpMethod());
            assertEquals("application/pdf", auth.requiredHeaders().get("Content-Type"));
            assertFalse(auth.requiredHeaders().containsKey("Host"));
            assertTrue(auth.uploadUrl().getQuery().contains("X-Amz-SignedHeaders=content-type%3Bhost")
                    || auth.uploadUrl().getQuery().contains("X-Amz-SignedHeaders=content-type;host"));
        }
    }

    @Test
    void localMinioUsesCallerLanEndpointOverrideWhenConfiguredLocal() {
        S3ObjectStorageConfig config = new S3ObjectStorageConfig();
        ReflectionTestUtils.setField(config, "endpoint", "http://127.0.0.1:9000");
        ReflectionTestUtils.setField(config, "region", "us-east-1");
        ReflectionTestUtils.setField(config, "bucketName", "lifnory-vault-private");
        ReflectionTestUtils.setField(config, "accessKey", "lifnory_app");
        ReflectionTestUtils.setField(config, "secretKey", "ManojRaj@1");
        ReflectionTestUtils.setField(config, "pathStyleAccess", true);

        try (var presigner = config.s3Presigner()) {
            S3ObjectStorage storage = new S3ObjectStorage(
                    mock(S3Client.class),
                    presigner,
                    "lifnory-vault-private",
                    900L,
                    "http://127.0.0.1:9000",
                    "",
                    "us-east-1",
                    "lifnory_app",
                    "ManojRaj@1",
                    true
            );

            ObjectStorage.UploadAuthorization auth = storage.createUploadAuthorization(
                    "avatars/u1/pic.jpg",
                    "image/jpeg",
                    512L,
                    URI.create("http://192.168.1.8:9000")
            );

            assertEquals("192.168.1.8", auth.uploadUrl().getHost());
            assertEquals(9000, auth.uploadUrl().getPort());
            assertTrue(auth.uploadUrl().getPath().startsWith("/lifnory-vault-private/avatars/u1/pic.jpg"));
            storage.cleanup();
        }
    }

    @Test
    void storageHealthIndicatorReportsReachableStatusWithoutBlockingAppHealth() {
        S3ObjectStorageConfig config = new S3ObjectStorageConfig();
        ReflectionTestUtils.setField(config, "bucketName", "test-bucket");
        ReflectionTestUtils.setField(config, "region", "ap-southeast-2");

        S3Client okClient = mock(S3Client.class);
        when(okClient.headBucket(any(HeadBucketRequest.class))).thenReturn(HeadBucketResponse.builder().build());
        Health okHealth = config.storageHealthIndicator(okClient).health();
        assertEquals(Status.UP, okHealth.getStatus());
        assertEquals(true, okHealth.getDetails().get("reachable"));

        S3Client deniedClient = mock(S3Client.class);
        when(deniedClient.headBucket(any(HeadBucketRequest.class)))
                .thenThrow(S3Exception.builder().statusCode(403).message("Access Denied").build());
        Health errHealth = config.storageHealthIndicator(deniedClient).health();
        assertEquals(Status.UP, errHealth.getStatus());
        assertEquals(false, errHealth.getDetails().get("reachable"));
        assertTrue(String.valueOf(errHealth.getDetails().get("error")).contains("Access Denied"));
    }
}
