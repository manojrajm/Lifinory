package com.lifnory.vault.api;

import com.lifnory.shared.security.UserPrincipal;
import com.lifnory.shared.storage.DownloadAuthorization;
import com.lifnory.vault.application.DocumentService;
import com.lifnory.vault.dto.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/documents")
public class DocumentController {

    private final DocumentService documentService;
    private final int storagePort;

    public DocumentController(
            DocumentService documentService,
            @Value("${storage.s3.endpoint:http://127.0.0.1:9000}") String storageEndpoint
    ) {
        this.documentService = documentService;
        int parsedPort = 9000;
        try {
            int p = URI.create(storageEndpoint).getPort();
            if (p > 0) parsedPort = p;
        } catch (Exception ignored) {}
        this.storagePort = parsedPort;
    }

    private URI resolveClientStorageEndpoint(HttpServletRequest httpRequest) {
        if (httpRequest == null) return null;
        String host = httpRequest.getServerName();
        if (host == null || host.isBlank()) return null;
        return URI.create(String.format("http://%s:%d", host, storagePort));
    }

    /**
     * 1. Initiates an upload session and generates a pre-signed S3 PUT URL.
     */
    @PostMapping("/upload-sessions")
    public ResponseEntity<InitiateUploadResponse> initiateUpload(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody InitiateUploadRequest request,
            HttpServletRequest httpRequest
    ) {
        InitiateUploadResponse response = documentService.initiateUpload(
                principal.userId(),
                principal.vaultId(),
                request,
                resolveClientStorageEndpoint(httpRequest)
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * 2. Verifies object arrival in S3 and activates the document.
     */
    @PostMapping("/{documentId}/complete")
    public ResponseEntity<DocumentResponse> completeUpload(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID documentId,
            @RequestBody(required = false) CompleteUploadRequest request
    ) {
        DocumentResponse response = documentService.completeUpload(
                principal.userId(),
                principal.vaultId(),
                documentId,
                request
        );
        return ResponseEntity.ok(response);
    }

    /**
     * 3. Generates a short-lived pre-signed download URL for a verified document.
     */
    @GetMapping("/{documentId}/download-url")
    public ResponseEntity<DownloadAuthorization> getDownloadUrl(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID documentId,
            HttpServletRequest httpRequest
    ) {
        DownloadAuthorization auth = documentService.getDownloadAuthorization(
                principal.userId(),
                principal.vaultId(),
                documentId,
                resolveClientStorageEndpoint(httpRequest)
        );
        return ResponseEntity.ok(auth);
    }

    /**
     * 4. Retrieves document details and active version metadata.
     */
    @GetMapping("/{documentId}")
    public ResponseEntity<DocumentResponse> getDocument(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID documentId
    ) {
        DocumentResponse response = documentService.getDocument(
                principal.userId(),
                principal.vaultId(),
                documentId
        );
        return ResponseEntity.ok(response);
    }

    /**
     * 5. Lists vault documents (with optional category filtering).
     */
    @GetMapping
    public ResponseEntity<List<DocumentSummaryResponse>> listDocuments(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID categoryId
    ) {
        List<DocumentSummaryResponse> list = documentService.listDocuments(
                principal.userId(),
                principal.vaultId(),
                categoryId
        );
        return ResponseEntity.ok(list);
    }

    /**
     * 6. Deletes a document from the vault and cleans up its S3/MinIO object.
     */
    @DeleteMapping("/{documentId}")
    public ResponseEntity<Void> deleteDocument(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID documentId
    ) {
        documentService.deleteDocument(principal.userId(), principal.vaultId(), documentId);
        return ResponseEntity.noContent().build();
    }
}
