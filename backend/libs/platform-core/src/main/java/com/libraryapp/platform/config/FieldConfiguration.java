package com.libraryapp.platform.config;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A tenant's field configuration for one entity (e.g. {@code "student"}). Stored once per (tenant,
 * entity); when absent, the service falls back to seeded defaults. Tenant-scoped (extends {@link
 * TenantAwareDocument}).
 */
@Document("field_configurations")
@CompoundIndex(name = "tenant_entity_uq", def = "{'tenantId': 1, 'entity': 1}", unique = true)
public class FieldConfiguration extends TenantAwareDocument {

  private String entity;
  private List<FieldDefinition> fields = new ArrayList<>();

  public FieldConfiguration() {}

  public FieldConfiguration(String entity, List<FieldDefinition> fields) {
    this.entity = entity;
    this.fields = new ArrayList<>(fields);
  }

  public String getEntity() {
    return entity;
  }

  public void setEntity(String entity) {
    this.entity = entity;
  }

  public List<FieldDefinition> getFields() {
    return fields;
  }

  public void setFields(List<FieldDefinition> fields) {
    this.fields = fields;
  }
}
