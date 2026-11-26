package com.lifnory.identity.dto;

public record MfaSetupResponse(
    String secret,
    String otpAuthUri,
    String issuer,
    String accountEmail
) {}
