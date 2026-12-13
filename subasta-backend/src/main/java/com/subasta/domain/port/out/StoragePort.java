package com.subasta.domain.port.out;

import com.subasta.domain.valueobject.Sha256Hash;
import java.util.UUID;

public interface StoragePort {
  StoredDocument store(UUID ownerId, String originalFilename, byte[] content, String expectedMediaType);
  byte[] read(String storageKey);
  StoredContent readContent(String storageKey);
  void delete(String storageKey);
  record StoredDocument(String key, String detectedMediaType, Sha256Hash sha256, long size) {}
  record StoredContent(String mediaType, byte[] content) {}
}
