import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";

import { chunkText } from "./chunking.service.js";
import { storeChunks } from "./vectorStore.service.js";

interface ProcessDocumentOptions {
    buffer: Buffer;
    mimeType: string;
    originalName: string;
    documentId: string;
}

export async function processDocument({
    buffer,
    mimeType,
    originalName,
    documentId,
}: ProcessDocumentOptions) {
    let extractedText = "";

    // Extract text from PDF
    if (mimeType === "application/pdf") {
        const parser = new PDFParse({
            data: new Uint8Array(buffer),
        });

        try {
            const pdfData = await parser.getText();
            extractedText = pdfData.text;
        } finally {
            await parser.destroy();
        }
    }

    // Extract text from DOCX
    else if (
        mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
        const result = await mammoth.extractRawText({ buffer });
        extractedText = result.value;
    }

    // Extract text from TXT
    else if (mimeType === "text/plain") {
        extractedText = buffer.toString("utf-8");
    }

    else {
        throw new Error("Unsupported document format");
    }

    // Validate extracted text
    extractedText = extractedText.trim();

    if (!extractedText) {
        throw new Error("No readable text found in the document");
    }

    // Split extracted text into chunks
    const chunks = chunkText(extractedText, {
        chunkSize: 120,
        overlap: 20,
    });

    if (chunks.length === 0) {
        throw new Error("Unable to generate document chunks");
    }

    // Generate embeddings and store chunks in ChromaDB
    const storageResult = await storeChunks(
        chunks,
        originalName,
        documentId
    );

    return {
        originalName,
        totalChunks: storageResult.totalChunks,
        message: "Document processed successfully",
    };
}