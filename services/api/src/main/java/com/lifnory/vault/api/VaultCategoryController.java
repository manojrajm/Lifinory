package com.lifnory.vault.api;

import com.lifnory.shared.security.UserPrincipal;
import com.lifnory.vault.application.DocumentService;
import com.lifnory.vault.dto.VaultCategoryResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/vault")
public class VaultCategoryController {

    private final DocumentService documentService;

    public VaultCategoryController(DocumentService documentService) {
        this.documentService = documentService;
    }

    /**
     * Retrieves all categories (system and custom) organized in the user's vault.
     */
    @GetMapping("/categories")
    public ResponseEntity<List<VaultCategoryResponse>> listCategories(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<VaultCategoryResponse> list = documentService.listCategories(principal.vaultId());
        return ResponseEntity.ok(list);
    }
}
