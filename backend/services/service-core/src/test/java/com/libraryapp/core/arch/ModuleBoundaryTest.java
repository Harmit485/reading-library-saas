package com.libraryapp.core.arch;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

/**
 * Architectural guardrails, checked from service-core because every domain module is on its
 * classpath here. These are the enforced form of the boundaries in ARCHITECTURE.md — the build
 * fails if a module reaches into another module's {@code internal} package.
 *
 * <p>More rules are added as real types land (e.g. every repository must extend the tenant-aware
 * base).
 */
class ModuleBoundaryTest {

  private static final JavaClasses APP =
      new ClassFileImporter()
          .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
          .importPackages("com.libraryapp");

  /** A module's {@code internal} package is private to that module. */
  @Test
  void modulesDoNotReachIntoEachOthersInternals() {
    noClasses()
        .that()
        .resideOutsideOfPackage("com.libraryapp.identity..")
        .and()
        .resideOutsideOfPackage("com.libraryapp.library..")
        .and()
        .resideOutsideOfPackage("com.libraryapp.membership..")
        .and()
        .resideOutsideOfPackage("com.libraryapp.operations..")
        .and()
        .resideOutsideOfPackage("com.libraryapp.billing..")
        .and()
        .resideOutsideOfPackage("com.libraryapp.expenses..")
        .and()
        .resideOutsideOfPackage("com.libraryapp.marketing..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(
            "com.libraryapp.identity.internal..",
            "com.libraryapp.library.internal..",
            "com.libraryapp.membership.internal..",
            "com.libraryapp.operations.internal..",
            "com.libraryapp.billing.internal..",
            "com.libraryapp.expenses.internal..",
            "com.libraryapp.marketing.internal..")
        .because("cross-module access must go through the module's api package")
        .allowEmptyShould(true)
        .check(APP);
  }
}
