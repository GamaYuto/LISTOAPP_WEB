import { Request, Response } from 'express';

import ExcelJS from 'exceljs';

import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { discardUpload, publicUploadUrl } from '../middlewares/upload.middleware';
import { normalizeDimensions } from '../lib/quoteDimensions';
import { WindowQuoteStatus } from '../types/enums';

export const createWindowQuote = async (req: Request, res: Response): Promise<void> => {
  try {
    const { fullName, email, phone, serviceCategory, details, dimensions } = req.body;
    const imageUrl = req.file ? publicUploadUrl(env.API_URL, req.file.filename) : null;

    if (!fullName || !email || !phone || !serviceCategory || !details) {
      await discardUpload(req.file);
      res.status(400).json({ message: 'Missing required fields' });
      return;
    }

    const items = normalizeDimensions(dimensions);
    if (!items.ok) {
      await discardUpload(req.file);
      res.status(400).json({ message: items.message });
      return;
    }

    const windowQuote = await prisma.windowQuoteRequest.create({
      data: {
        fullName,
        email,
        phone,
        serviceCategory,
        details,
        dimensions: items.value,
        imageUrl,
      }
    });

    res.status(201).json({ message: 'Window quote saved successfully', windowQuote });
  } catch (error) {
    await discardUpload(req.file);
    console.error('Error in createWindowQuote:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getWindowQuotes = async (_req: Request, res: Response): Promise<void> => {
  try {
    const windowQuotes = await prisma.windowQuoteRequest.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json(windowQuotes);
  } catch (error) {
    console.error('Error in getWindowQuotes:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const exportWindowQuotesExcel = async (_req: Request, res: Response): Promise<void> => {
  try {
    const windowQuotes = await prisma.windowQuoteRequest.findMany({
      orderBy: { createdAt: 'desc' }
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('WindowQuotes');

    sheet.columns = [
      { header: 'ID', key: 'id', width: 38 },
      { header: 'Nombre completo', key: 'fullName', width: 24 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Teléfono', key: 'phone', width: 16 },
      { header: 'Categoría', key: 'serviceCategory', width: 24 },
      { header: 'Detalles', key: 'details', width: 48 },
      { header: 'Medidas', key: 'dimensions', width: 18 },
      { header: 'URL imagen', key: 'imageUrl', width: 36 },
      { header: 'Estado', key: 'status', width: 12 },
      { header: 'Fecha', key: 'createdAt', width: 22 }
    ];

    windowQuotes.forEach(quote => {
      sheet.addRow({
        id: quote.id,
        fullName: quote.fullName,
        email: quote.email,
        phone: quote.phone,
        serviceCategory: quote.serviceCategory,
        details: quote.details,
        dimensions: quote.dimensions || 'N/A',
        imageUrl: quote.imageUrl || 'N/A',
        status: quote.status,
        createdAt: quote.createdAt.toISOString()
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=window-quotes.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Error in exportWindowQuotesExcel:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateWindowQuoteStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status } = req.body;

    if (!(Object.values(WindowQuoteStatus) as string[]).includes(status)) {
      res.status(400).json({ message: 'Invalid status' });
      return;
    }

    const updatedQuote = await prisma.windowQuoteRequest.update({
      where: { id },
      data: { status }
    });

    res.status(200).json({ message: 'Status updated successfully', windowQuote: updatedQuote });
  } catch (error) {
    console.error('Error in updateWindowQuoteStatus:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
