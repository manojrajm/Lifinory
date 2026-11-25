package com.lifnory.identity.domain;

/**
 * Represents the account lifecycle status of a Lifnory user.
 */
public enum UserStatus {
    /** Registered but has not yet confirmed their email address */
    PENDING_VERIFICATION,

    /** Fully verified and active vault owner */
    ACTIVE,

    /** Temporarily locked due to security anomalies or failed login attempts */
    LOCKED,

    /** Permanently disabled by platform administrator or user request */
    DISABLED
}
