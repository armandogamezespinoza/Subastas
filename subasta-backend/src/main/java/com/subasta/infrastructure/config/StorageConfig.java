package com.subasta.infrastructure.config;

import com.subasta.infrastructure.adapter.out.storage.TikaStorageAdapter;
import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import com.subasta.domain.port.out.PdfWatermarkPort;
import com.subasta.infrastructure.adapter.out.pdf.PdfBoxWatermarkAdapter;

@Configuration
public class StorageConfig {
  @Bean PdfWatermarkPort pdfWatermarkPort(){return new PdfBoxWatermarkAdapter();}
  @Bean TikaStorageAdapter storageAdapter(@Value("${app.upload-dir:./uploads}") String uploadDir) {
    return new TikaStorageAdapter(Path.of(uploadDir));
  }
}
