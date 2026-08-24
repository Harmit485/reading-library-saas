package com.libraryapp.identity.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.libraryapp.platform.security.Roles;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

/**
 * {@link Roles} duplicates {@link Role}'s constants as plain {@code String}s so
 * {@code @PreAuthorize} SpEL expressions in modules that cannot depend on module-identity's {@code
 * internal} package still get a compile-time-checked reference (via {@code T(...)}) instead of a
 * bare string literal. This test is what keeps the two declarations honest — a drift here would
 * otherwise only surface as a silent authorization bug.
 */
class RoleConstantsSyncTest {

  @Test
  void rolesConstantsMatchRoleEnumExactly() throws IllegalAccessException {
    Set<String> roleNames =
        Arrays.stream(Role.values()).map(Enum::name).collect(Collectors.toSet());

    Set<String> constantValues = new java.util.HashSet<>();
    for (Field field : Roles.class.getDeclaredFields()) {
      if (Modifier.isStatic(field.getModifiers()) && field.getType() == String.class) {
        constantValues.add((String) field.get(null));
      }
    }

    assertThat(constantValues).isEqualTo(roleNames);
  }
}
