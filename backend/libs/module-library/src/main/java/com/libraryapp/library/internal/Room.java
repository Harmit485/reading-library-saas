package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A physical room. Holds its gender/allocation policy and a layout grid whose cells are SEAT /
 * AISLE / BLOCKED; {@code Seat} documents are generated from the SEAT cells.
 */
@Document("rooms")
public class Room extends TenantAwareDocument {

  private String name;
  private GenderPolicy genderPolicy = GenderPolicy.ANY;
  private boolean ac;
  private AllocationMode allocationMode = AllocationMode.DEDICATED;
  private int rows;
  private int cols;

  /** Row-major grid; {@code layout.get(r).get(c)} is the cell at (r, c). */
  private List<List<CellType>> layout = new ArrayList<>();

  private List<String> amenities = new ArrayList<>();

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public GenderPolicy getGenderPolicy() {
    return genderPolicy;
  }

  public void setGenderPolicy(GenderPolicy genderPolicy) {
    this.genderPolicy = genderPolicy;
  }

  public boolean isAc() {
    return ac;
  }

  public void setAc(boolean ac) {
    this.ac = ac;
  }

  public AllocationMode getAllocationMode() {
    return allocationMode;
  }

  public void setAllocationMode(AllocationMode allocationMode) {
    this.allocationMode = allocationMode;
  }

  public int getRows() {
    return rows;
  }

  public void setRows(int rows) {
    this.rows = rows;
  }

  public int getCols() {
    return cols;
  }

  public void setCols(int cols) {
    this.cols = cols;
  }

  public List<List<CellType>> getLayout() {
    return layout;
  }

  public void setLayout(List<List<CellType>> layout) {
    this.layout = layout;
  }

  public List<String> getAmenities() {
    return amenities;
  }

  public void setAmenities(List<String> amenities) {
    this.amenities = amenities;
  }
}
