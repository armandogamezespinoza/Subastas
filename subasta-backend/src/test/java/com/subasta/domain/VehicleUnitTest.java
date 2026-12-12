package com.subasta.domain;

import com.subasta.domain.enums.PhotoSlot;
import com.subasta.domain.model.VehicleUnit;
import com.subasta.domain.valueobject.Vin;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class VehicleUnitTest {
  @Test void submissionListsEveryMissingInvoiceAndPhotoSlot() {
    VehicleUnit unit = VehicleUnit.draft(UUID.randomUUID(), new Vin("1HGCM82633A004352"));
    var error = assertThrows(IllegalStateException.class, unit::submit);
    assertTrue(error.getMessage().contains("FACTURA"));
    assertTrue(error.getMessage().contains("FRENTE"));
    assertEquals(15, unit.missingSubmissionRequirements().size());
  }
  @Test void submissionNeedsAllFourteenPhotosAndAnInvoice() {
    VehicleUnit unit = VehicleUnit.draft(UUID.randomUUID(), new Vin("1HGCM82633A004352"));
    unit.attachInvoice("invoice-key");
    for (PhotoSlot slot : PhotoSlot.values()) unit.attachPhoto(slot, "photo-"+slot);
    assertTrue(unit.missingSubmissionRequirements().isEmpty());
    unit.submit();
    assertEquals(VehicleUnit.Status.EN_REVISION, unit.status());
  }
}
