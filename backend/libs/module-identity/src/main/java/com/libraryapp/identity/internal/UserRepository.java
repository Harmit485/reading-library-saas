package com.libraryapp.identity.internal;

import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

/** Global repository for users (see {@link User} for why it is not tenant-scoped). */
public interface UserRepository extends MongoRepository<User, String> {

  Optional<User> findByEmail(String email);

  boolean existsByEmail(String email);

  boolean existsByAuthoritiesContaining(String authority);
}
