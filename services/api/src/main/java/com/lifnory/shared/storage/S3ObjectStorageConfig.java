package com.lifnory.shared.storage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import java.net.URI;
import java.util.Locale;
import java.util.regex.Pattern;

@Configuration
public class S3ObjectStorageConfig {

    private static final Logger log = LoggerFactory.getLogger(S3ObjectStorageConfig.class);
    private static final Pattern AWS_STANDARD_S3_ENDPOINT =
            Pattern.compile("^https?://s3([.-][a-z0-9-]+)?\\.amazonaws\\.com/?$");

    @Value("${storage.s3.endpoint:http://127.0.0.1:9000}")
    private String endpoint;

    @Value("${storage.s3.region:us-east-1}")
    private String region;

    @Value("${storage.s3.bucket:lifnory-vault-private}")
    private String bucketName;

    @Value("${storage.s3.access-key:lifnory_app}")
    private String accessKey;

    @Value("${storage.s3.secret-key:ManojRaj@1}")
    private String secretKey;

    @Value("${storage.s3.path-style-access:true}")
    private boolean pathStyleAccess;

    /**
     * Resolves whether an explicit endpointOverride is needed.
     * Standard AWS S3 endpoints (e.g. https://s3.ap-southeast-2.amazonaws.com) return null
     * so AWS SDK v2 uses its native regional endpoint & virtual-hosted addressing cleanly.
     */
    static URI resolveCustomEndpointOverride(String rawEndpoint) {
        if (rawEndpoint == null || rawEndpoint.isBlank()) {
            return null;
        }
        String trimmed = rawEndpoint.trim();
        if (AWS_STANDARD_S3_ENDPOINT.matcher(trimmed.toLowerCase(Locale.ROOT)).matches()) {
            return null;
        }
        return URI.create(trimmed);
    }

    @Bean
    public S3Client s3Client() {
        var builder = S3Client.builder()
                .region(Region.of(region.trim()))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey.trim(), secretKey.trim())))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(pathStyleAccess)
                        .build());

        URI endpointOverride = resolveCustomEndpointOverride(endpoint);
        if (endpointOverride != null) {
            builder.endpointOverride(endpointOverride);
        }
        return builder.build();
    }

    @Bean
    public S3Presigner s3Presigner() {
        var builder = S3Presigner.builder()
                .region(Region.of(region.trim()))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey.trim(), secretKey.trim())))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(pathStyleAccess)
                        .build());

        URI endpointOverride = resolveCustomEndpointOverride(endpoint);
        if (endpointOverride != null) {
            builder.endpointOverride(endpointOverride);
        }
        return builder.build();
    }

    /**
     * Verifies that the private vault storage bucket exists on startup; creates it if missing.
     */
    @Bean
    public ApplicationRunner initStorageBucket(S3Client s3Client) {
        String cleanBucket = bucketName.trim();
        return args -> {
            try {
                s3Client.headBucket(HeadBucketRequest.builder().bucket(cleanBucket).build());
                log.info("Verified MinIO/S3 private vault bucket '{}' in region '{}'", cleanBucket, region.trim());
            } catch (NoSuchBucketException e) {
                log.info("Bucket '{}' not found. Creating private vault bucket...", cleanBucket);
                s3Client.createBucket(CreateBucketRequest.builder().bucket(cleanBucket).build());
                log.info("Successfully created MinIO/S3 bucket: {}", cleanBucket);
            } catch (Exception e) {
                log.error("S3 bucket check failed for '{}' in region '{}' (check IAM policy, bucket ARN, or keys): {}",
                        cleanBucket, region.trim(), e.getMessage());
            }
        };
    }

    /**
     * Reports non-blocking S3 storage diagnostics under Actuator health details.
     */
    @Bean("storage")
    public HealthIndicator storageHealthIndicator(S3Client s3Client) {
        String cleanBucket = bucketName.trim();
        String cleanRegion = region.trim();
        return () -> {
            try {
                s3Client.headBucket(HeadBucketRequest.builder().bucket(cleanBucket).build());
                return Health.up()
                        .withDetail("bucket", cleanBucket)
                        .withDetail("region", cleanRegion)
                        .withDetail("reachable", true)
                        .build();
            } catch (Exception e) {
                return Health.up()
                        .withDetail("bucket", cleanBucket)
                        .withDetail("region", cleanRegion)
                        .withDetail("reachable", false)
                        .withDetail("error", e.getMessage())
                        .build();
            }
        };
    }
}
