package com.subasta.infrastructure.adapter.out.storage;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import java.nio.file.Path;
import static org.junit.jupiter.api.Assertions.*;

class TikaStorageAdapterTest {
  @TempDir Path tempDir;
  @Test void storesValidPdfWithOpaqueKeyAndSha256() {
    var storage = new TikaStorageAdapter(tempDir);
    byte[] pdf = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
    var stored = storage.store(java.util.UUID.randomUUID(), "invoice.pdf", pdf, "application/pdf");
    assertEquals("application/pdf", stored.detectedMediaType());
    assertEquals(64, stored.sha256().value().length());
    assertNotEquals("invoice.pdf", stored.key());
    assertArrayEquals(pdf, storage.read(stored.key()));
  }
  @Test void rejectsMimeSpoofingAndPathTraversalNames() {
    var storage = new TikaStorageAdapter(tempDir);
    assertThrows(IllegalArgumentException.class, () -> storage.store(java.util.UUID.randomUUID(), "invoice.pdf", "not a pdf".getBytes(), "application/pdf"));
    assertThrows(IllegalArgumentException.class, () -> storage.store(java.util.UUID.randomUUID(), "../../secret.pdf", "%PDF-1.4".getBytes(), "application/pdf"));
  }
}
