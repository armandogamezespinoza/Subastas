package com.subasta.infrastructure.adapter.out.pdf;
import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class PdfBoxWatermarkAdapterTest {
  @Test void stampsCopyTextOnTheInvoicePage() throws Exception {
    byte[] original;try(var doc=new PDDocument();var out=new ByteArrayOutputStream()){doc.addPage(new PDPage());doc.save(out);original=out.toByteArray();}
    byte[] stamped=new PdfBoxWatermarkAdapter().stampCopy(original);
    try(var doc=org.apache.pdfbox.Loader.loadPDF(stamped)){assertTrue(new PDFTextStripper().getText(doc).contains("COPIA"));}
  }
}
