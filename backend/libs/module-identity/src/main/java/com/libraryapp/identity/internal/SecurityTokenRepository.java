package com.libraryapp.identity.internal;

import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

/** Global repository for security tokens (see {@link SecurityToken}). */
public interface SecurityTokenRepository extends MongoRepository<SecurityToken, String> {

  Optional<SecurityToken> findByTokenHash(String tokenHash);

  /** Invalidate any earlier unused tokens of the same purpose before issuing a fresh one. */
  void deleteByUserIdAndPurpose(String userId, SecurityToken.Purpose purpose);
}
