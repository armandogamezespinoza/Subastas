package com.subasta.infrastructure.adapter.out.pdf;
import com.subasta.domain.port.out.PdfWatermarkPort;
import java.io.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.util.Matrix;
public class PdfBoxWatermarkAdapter implements PdfWatermarkPort {
  public byte[] stampCopy(byte[] pdf){try(var doc=Loader.loadPDF(pdf);var out=new ByteArrayOutputStream()){
    var font=new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
    for(PDPage page:doc.getPages())try(var stream=new PDPageContentStream(doc,page,PDPageContentStream.AppendMode.APPEND,true,true)){
      var box=page.getMediaBox();stream.setNonStrokingColor(.7f,0f,0f);stream.beginText();stream.setFont(font,54);stream.setTextMatrix(Matrix.getRotateInstance(Math.toRadians(35),box.getWidth()*.18f,box.getHeight()*.48f));stream.showText("COPIA");stream.endText();
    }
    doc.save(out);return out.toByteArray();
  }catch(IOException e){throw new IllegalArgumentException("La factura no es un PDF válido",e);}}
}
