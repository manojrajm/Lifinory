package com.lifnory.vault.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "vault_categories")
@Getter
@Setter
@NoArgsConstructor
public class VaultCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @Column(name = "vault_id", nullable = false)
    private UUID vaultId;

    @Column(name = "name", nullable = false, length = 80)
    private String name;

    @Column(name = "slug", nullable = false, length = 90)
    private String slug;

    @Column(name = "icon_key", length = 60)
    private String iconKey;

    @Column(name = "is_system", nullable = false)
    private boolean isSystem;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public VaultCategory(UUID vaultId, String name, String slug, String iconKey, boolean isSystem) {
        this.vaultId = vaultId;
        this.name = name;
        this.slug = slug;
        this.iconKey = iconKey;
        this.isSystem = isSystem;
        this.createdAt = Instant.now();
    }
}
