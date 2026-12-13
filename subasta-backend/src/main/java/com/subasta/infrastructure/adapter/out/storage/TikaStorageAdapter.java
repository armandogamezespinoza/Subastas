package com.subasta.infrastructure.adapter.out.storage;

import com.subasta.domain.port.out.StoragePort;
import com.subasta.domain.valueobject.Sha256Hash;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.apache.tika.Tika;

public class TikaStorageAdapter implements StoragePort {
  private static final long MAX_BYTES = 20L * 1024 * 1024;
  private final Path root;
  private final Tika tika = new Tika();

  public TikaStorageAdapter(Path root) {
    this.root = root.toAbsolutePath().normalize();
    try { Files.createDirectories(this.root); }
    catch (IOException e) { throw new IllegalStateException("No fue posible preparar el almacenamiento documental", e); }
  }

  @Override public StoredDocument store(UUID ownerId, String originalFilename, byte[] content, String expectedMediaType) {
    if (ownerId == null || content == null || content.length == 0 || content.length > MAX_BYTES)
      throw new IllegalArgumentException("El archivo está vacío o excede el tamaño permitido");
    if (originalFilename == null || originalFilename.isBlank() || originalFilename.contains("/")
        || originalFilename.contains("\\") || originalFilename.contains(".."))
      throw new IllegalArgumentException("El nombre del archivo no es válido");
    try {
      String detected = tika.detect(content);
      boolean valid = "image/*".equals(expectedMediaType) ? detected.startsWith("image/") : detected.equals(expectedMediaType);
      if (!valid) throw new IllegalArgumentException("El contenido del archivo no coincide con el tipo permitido");
      String key = ownerId + "/" + UUID.randomUUID() + extension(detected);
      Path destination = resolve(key);
      Files.createDirectories(destination.getParent());
      Files.write(destination, content);
      return new StoredDocument(key, detected, Sha256Hash.of(content), content.length);
    } catch (IOException e) { throw new IllegalStateException("No fue posible guardar el archivo", e); }
  }

  @Override public byte[] read(String storageKey) {
    try { return Files.readAllBytes(resolve(storageKey)); }
    catch (IOException e) { throw new IllegalStateException("No fue posible leer el archivo", e); }
  }
  @Override public StoredContent readContent(String storageKey) {
    byte[] content=read(storageKey);
    return new StoredContent(tika.detect(content),content);
  }
  @Override public void delete(String storageKey) {
    try { Files.deleteIfExists(resolve(storageKey)); }
    catch (IOException e) { throw new IllegalStateException("No fue posible eliminar el archivo", e); }
  }
  private Path resolve(String key) {
    if (key == null || key.isBlank()) throw new IllegalArgumentException("La clave de almacenamiento es obligatoria");
    Path path = root.resolve(key).normalize();
    if (!path.startsWith(root)) throw new IllegalArgumentException("La clave de almacenamiento no es válida");
    return path;
  }
  private static String extension(String mediaType) {
    return switch (mediaType) {
      case "application/pdf" -> ".pdf";
      case "image/jpeg" -> ".jpg";
      case "image/png" -> ".png";
      case "image/webp" -> ".webp";
      default -> ".bin";
    };
  }
}
