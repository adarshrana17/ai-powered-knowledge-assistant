import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { authenticate, requireAdmin } from "../middleware/auth.middleware.js";
import DocumentModel from "../model/document.model.js";
import { processDocument } from "../services/documentProcessing.service.js";
import { deleteDocumentChunks } from "../services/vectorStore.service.js";

const router = Router();

// Configure Multer
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
    },
    fileFilter: (_req, file, callback) => {
        const allowedMimeTypes = [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "text/plain",
        ];

        if (allowedMimeTypes.includes(file.mimetype)) {
            callback(null, true);
        } else {
            callback(new Error("Only PDF, DOCX, and TXT files are allowed"));
        }
    },
});

// POST: Upload a company document
router.post(
    "/upload",
    authenticate,
    requireAdmin,
    upload.single("document"),
    async (req, res) => {
        const userId = req.userId;

        if (!userId || !mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        let documentRecord;

        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please upload a document",
                });
            }

            // Create document record in MongoDB
            documentRecord = await DocumentModel.create({
                originalName: req.file.originalname,
                mimeType: req.file.mimetype,
                size: req.file.size,
                uploadedBy: new mongoose.Types.ObjectId(userId),
                status: "processing",
            });

            try {
                // Extract text, generate chunks and store embeddings
                const result = await processDocument({
                    buffer: req.file.buffer,
                    mimeType: req.file.mimetype,
                    originalName: req.file.originalname,
                    documentId: documentRecord._id.toString(),
                });

                // Update document status
                documentRecord.status = "completed";
                documentRecord.totalChunks = result.totalChunks;

                await documentRecord.save();

                return res.status(201).json({
                    success: true,
                    message: "Document uploaded and processed successfully",
                    document: {
                        id: documentRecord._id,
                        originalName: documentRecord.originalName,
                        totalChunks: documentRecord.totalChunks,
                        status: documentRecord.status,
                    },
                });
            } catch (processingError) {
                documentRecord.status = "failed";
                await documentRecord.save();

                throw processingError;
            }
        } catch (error) {
            console.error("Document Upload Error:", error);

            return res.status(500).json({
                success: false,
                message: "Unable to upload and process document",
            });
        }
    }
);

// GET: Fetch all uploaded company documents (Admin only)
router.get("/", authenticate, requireAdmin, async (_req, res) => {
    try {
        const documents = await DocumentModel.find()
            .populate("uploadedBy", "name email")
            .sort({ createdAt: -1 })
            .select("originalName mimeType size totalChunks status uploadedBy createdAt updatedAt")
            .lean();

        return res.status(200).json({
            success: true,
            totalDocuments: documents.length,
            documents,
        });
    } catch (error) {
        console.error("Fetch Documents Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch documents",
        });
    }
});

// DELETE: Delete a company document (Admin only)
router.delete("/:id", authenticate, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;

        // Validate document ID
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID",
            });
        }

        // Find document in MongoDB
        const document = await DocumentModel.findById(id);

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found",
            });
        }

        // Delete document chunks from ChromaDB first
        await deleteDocumentChunks(document._id.toString());

        // Delete document record from MongoDB
        await DocumentModel.findByIdAndDelete(id);

        return res.status(200).json({
            success: true,
            message: "Document and its associated chunks deleted successfully",
        });
    } catch (error) {
        console.error("Delete Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete document",
        });
    }
});

// PUT: Replace an existing company document (Admin only)
router.put(
    "/:id",
    authenticate,
    requireAdmin,
    upload.single("document"),
    async (req, res) => {
        try {
            const { id } = req.params;
            const userId = req.userId;

            // Validate document ID
            if (!mongoose.isValidObjectId(id)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid document ID",
                });
            }

            if (!userId || !mongoose.isValidObjectId(userId)) {
                return res.status(401).json({
                    success: false,
                    message: "Unauthorized",
                });
            }

            // Check whether a new file was provided
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please upload a replacement document",
                });
            }

            // Find existing document
            const document = await DocumentModel.findById(id);

            if (!document) {
                return res.status(404).json({
                    success: false,
                    message: "Document not found",
                });
            }

            // Remove old document chunks from ChromaDB
            await deleteDocumentChunks(document._id.toString());

            // Mark document as processing
            document.status = "processing";
            document.totalChunks = 0;
            await document.save();

            try {
                // Process the replacement document
                const result = await processDocument({
                    buffer: req.file.buffer,
                    mimeType: req.file.mimetype,
                    originalName: req.file.originalname,
                    documentId: document._id.toString(),
                });

                // Update existing MongoDB document record
                document.originalName = req.file.originalname;
                document.mimeType = req.file.mimetype;
                document.size = req.file.size;
                document.totalChunks = result.totalChunks;
                document.status = "completed";

                await document.save();

                return res.status(200).json({
                    success: true,
                    message: "Document replaced and processed successfully",
                    document: {
                        id: document._id,
                        originalName: document.originalName,
                        mimeType: document.mimeType,
                        size: document.size,
                        totalChunks: document.totalChunks,
                        status: document.status,
                    },
                });
            } catch (processingError) {
                document.status = "failed";
                document.totalChunks = 0;
                await document.save();

                throw processingError;
            }
        } catch (error) {
            console.error("Replace Document Error:", error);

            return res.status(500).json({
                success: false,
                message: "Unable to replace document",
            });
        }
    }
);

export default router;