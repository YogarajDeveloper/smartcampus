package com.smartcampus.backend.service;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.smartcampus.backend.dto.Views.ReportTable;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFFont;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

/** Renders a {@link ReportTable} as Excel (.xlsx) or PDF. */
@Service
public class ExportService {

    public byte[] toXlsx(ReportTable t) {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Report");
            XSSFFont bold = wb.createFont();
            bold.setBold(true);
            CellStyle titleStyle = wb.createCellStyle();
            titleStyle.setFont(bold);
            CellStyle header = wb.createCellStyle();
            header.setFont(bold);
            header.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            header.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            Row r0 = sheet.createRow(0);
            r0.createCell(0).setCellValue(t.title());
            r0.getCell(0).setCellStyle(titleStyle);
            sheet.createRow(1).createCell(0).setCellValue(t.subtitle());
            Row h = sheet.createRow(3);
            for (int i = 0; i < t.headers().size(); i++) {
                h.createCell(i).setCellValue(t.headers().get(i));
                h.getCell(i).setCellStyle(header);
            }
            int rowIdx = 4;
            for (List<Object> row : t.rows()) {
                Row r = sheet.createRow(rowIdx++);
                for (int i = 0; i < row.size(); i++) {
                    Object v = row.get(i);
                    if (v instanceof Number n) r.createCell(i).setCellValue(n.doubleValue());
                    else r.createCell(i).setCellValue(v == null ? "" : v.toString());
                }
            }
            for (int i = 0; i < t.headers().size(); i++) sheet.autoSizeColumn(i);
            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Could not build Excel file", e);
        }
    }

    public byte[] toPdf(ReportTable t) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4.rotate(), 30, 30, 30, 30);
        PdfWriter.getInstance(doc, out);
        doc.open();
        doc.add(new Paragraph(t.title(), FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14)));
        doc.add(new Paragraph(t.subtitle(), FontFactory.getFont(FontFactory.HELVETICA, 9, Color.GRAY)));
        doc.add(new Paragraph(" "));
        PdfPTable table = new PdfPTable(t.headers().size());
        table.setWidthPercentage(100);
        Font hf = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9);
        Font cf = FontFactory.getFont(FontFactory.HELVETICA, 9);
        for (String hdr : t.headers()) {
            PdfPCell c = new PdfPCell(new Phrase(hdr, hf));
            c.setBackgroundColor(new Color(230, 230, 230));
            c.setPadding(4);
            table.addCell(c);
        }
        for (List<Object> row : t.rows()) {
            for (Object v : row) {
                PdfPCell c = new PdfPCell(new Phrase(v == null ? "" : v.toString(), cf));
                c.setPadding(4);
                if (v instanceof Number) c.setHorizontalAlignment(Element.ALIGN_RIGHT);
                if ("SHORTAGE".equals(v)) c.setBackgroundColor(new Color(253, 226, 226));
                table.addCell(c);
            }
        }
        doc.add(table);
        doc.close();
        return out.toByteArray();
    }
}
