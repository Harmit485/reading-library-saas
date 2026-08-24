package com.libraryapp.identity;

import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * module-identity is a library module with no {@code @SpringBootApplication} class of its own (only
 * deployable services like service-core have one). Slice tests such as {@code @WebMvcTest} search
 * upward from the test's package for a {@code @SpringBootConfiguration} to bootstrap from, and rely
 * on its {@code @ComponentScan} to find controllers below it — a bare
 * {@code @SpringBootConfiguration} scans nothing, so this needs the full annotation.
 */
@SpringBootApplication
class TestSpringBootConfiguration {}
