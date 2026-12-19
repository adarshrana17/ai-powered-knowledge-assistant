import mongoose, { Schema, Document } from "mongoose";

export interface IDocument extends Document {
    originalName: string;
    mimeType: string;
    size: number;
    totalChunks: number;
    uploadedBy: mongoose.Types.ObjectId;
    status: "processing" | "completed" | "failed";
    createdAt: Date;
    updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
    {
        originalName: {
            type: String,
            required: true,
            trim: true,
        },
        mimeType: {
            type: String,
            required: true,
        },
        size: {
            type: Number,
            required: true,
        },
        totalChunks: {
            type: Number,
            default: 0,
        },
        uploadedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        status: {
            type: String,
            enum: ["processing", "completed", "failed"],
            default: "processing",
        },
    },
    {
        timestamps: true,
    }
);

const DocumentModel = mongoose.model<IDocument>(
    "Document",
    documentSchema
);

export default DocumentModel;