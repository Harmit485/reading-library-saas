package com.libraryapp.library.api;

import java.math.BigDecimal;

public record PlanView(
    String id,
    String name,
    String roomId,
    String shiftId,
    String allocationMode,
    int durationDays,
    BigDecimal price,
    BigDecimal joiningFee,
    BigDecimal securityDeposit,
    boolean securityDepositRefundable) {}
