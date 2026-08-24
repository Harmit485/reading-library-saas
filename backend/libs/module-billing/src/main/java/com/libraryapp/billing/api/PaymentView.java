package com.libraryapp.billing.api;

import java.math.BigDecimal;

/** Read-only payment projection exposed to other modules (DPDP export). */
public record PaymentView(
    String receiptNumber, BigDecimal amount, String mode, String type, String recordedFor) {}
