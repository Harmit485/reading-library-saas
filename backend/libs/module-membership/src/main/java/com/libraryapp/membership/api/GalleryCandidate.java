package com.libraryapp.membership.api;

/** A member who declared a target exam — a candidate for the success gallery. */
public record GalleryCandidate(String memberId, String fullName, String targetExam) {}
