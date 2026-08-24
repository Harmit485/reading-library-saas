package com.libraryapp.platform.tenant;

import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.core.MongoOperations;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.repository.query.MongoEntityInformation;
import org.springframework.data.mongodb.repository.support.SimpleMongoRepository;

/**
 * Global Spring Data base repository, wired via {@code @EnableMongoRepositories(repositoryBaseClass
 * = ...)} in {@link MongoRepositoryConfig}. It scopes every CRUD operation to the current tenant
 * <em>for documents that extend {@link TenantAwareDocument}</em>, and falls through to default
 * behaviour for global documents (e.g. Tenant, User, which the identity/bootstrap layer manages
 * outside tenant scope).
 *
 * <p>Because it is unbounded ({@code <T, ID>}) and branches on {@code instanceof} rather than a
 * generic bound, a single base class serves both tenant-scoped and global repositories — no
 * per-package configuration.
 *
 * <p>Reads add {@code tenantId = currentTenant} to the filter; saves stamp the tenant when absent
 * and reject cross-tenant writes.
 */
public class TenantAwareMongoRepositoryImpl<T, ID> extends SimpleMongoRepository<T, ID> {

  private final MongoEntityInformation<T, ID> entityInformation;
  private final MongoOperations mongoOperations;

  public TenantAwareMongoRepositoryImpl(
      MongoEntityInformation<T, ID> entityInformation, MongoOperations mongoOperations) {
    super(entityInformation, mongoOperations);
    this.entityInformation = entityInformation;
    this.mongoOperations = mongoOperations;
  }

  private boolean tenantScoped() {
    return TenantAwareDocument.class.isAssignableFrom(entityInformation.getJavaType());
  }

  private Criteria tenantCriteria() {
    return Criteria.where("tenantId").is(TenantContext.require());
  }

  private String collection() {
    return entityInformation.getCollectionName();
  }

  private Class<T> type() {
    return entityInformation.getJavaType();
  }

  @Override
  public <S extends T> S save(S entity) {
    stampOrValidateTenant(entity);
    return super.save(entity);
  }

  /**
   * {@code SimpleMongoRepository.saveAll} calls {@code MongoOperations.insertAll} directly rather
   * than delegating to the (overridable) {@link #save}, so without this override a batch save of
   * tenant-scoped documents would silently skip tenant stamping entirely — every document would be
   * inserted with no {@code tenantId}, invisible to every tenant-scoped read in this class.
   */
  @Override
  public <S extends T> List<S> saveAll(Iterable<S> entities) {
    entities.forEach(this::stampOrValidateTenant);
    return super.saveAll(entities);
  }

  private void stampOrValidateTenant(Object entity) {
    if (entity instanceof TenantAwareDocument doc) {
      String tenant = TenantContext.require();
      if (doc.getTenantId() == null) {
        doc.setTenantId(tenant);
      } else if (!doc.getTenantId().equals(tenant)) {
        throw new IllegalStateException("Cross-tenant write blocked");
      }
    }
  }

  @Override
  public Optional<T> findById(ID id) {
    if (!tenantScoped()) {
      return super.findById(id);
    }
    Query query = new Query(Criteria.where("_id").is(id).andOperator(tenantCriteria()));
    return Optional.ofNullable(mongoOperations.findOne(query, type(), collection()));
  }

  @Override
  public boolean existsById(ID id) {
    if (!tenantScoped()) {
      return super.existsById(id);
    }
    Query query = new Query(Criteria.where("_id").is(id).andOperator(tenantCriteria()));
    return mongoOperations.exists(query, type(), collection());
  }

  @Override
  public List<T> findAll() {
    if (!tenantScoped()) {
      return super.findAll();
    }
    return mongoOperations.find(new Query(tenantCriteria()), type(), collection());
  }

  @Override
  public long count() {
    if (!tenantScoped()) {
      return super.count();
    }
    return mongoOperations.count(new Query(tenantCriteria()), collection());
  }

  @Override
  public void deleteById(ID id) {
    if (!tenantScoped()) {
      super.deleteById(id);
      return;
    }
    Query query = new Query(Criteria.where("_id").is(id).andOperator(tenantCriteria()));
    mongoOperations.remove(query, type(), collection());
  }
}
