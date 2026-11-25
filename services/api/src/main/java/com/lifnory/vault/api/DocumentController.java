package com.lifnory.vault.api;

import com.lifnory.shared.security.UserPrincipal;
import com.lifnory.shared.storage.DownloadAuthorization;
import com.lifnory.vault.application.DocumentService;
import com.lifnory.vault.dto.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/documents")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    /**
     * 1. Initiates an upload session and generates a pre-signed S3 PUT URL.
     */
    @PostMapping("/upload-sessions")
    public ResponseEntity<InitiateUploadResponse> initiateUpload(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody InitiateUploadRequest request
    ) {
        InitiateUploadResponse response = documentService.initiateUpload(
                principal.userId(),
                principal.vaultId(),
                request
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
            @PathVariable UUID documentId
    ) {
        DownloadAuthorization auth = documentService.getDownloadAuthorization(
                principal.userId(),
                principal.vaultId(),
                documentId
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
}
