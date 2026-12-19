
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
const rawEmbeddingModel = process.env.GEMINI_EMBEDDING_MODEL;

if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
}

if (!rawEmbeddingModel) {
    throw new Error("GEMINI_EMBEDDING_MODEL is missing");
}

const embeddingModel: string = rawEmbeddingModel;

const ai = new GoogleGenAI({ apiKey });

export async function generateEmbedding(text: string) {
    const response = await ai.models.embedContent({
        model: embeddingModel,

        // Prepare document text for retrieval
        contents: `title: none | text: ${text}`,
    });

    const embedding = response.embeddings?.[0]?.values;

    if (!embedding || embedding.length === 0) {
        throw new Error("Failed to generate embedding");
    }

    return embedding;
}


export async function generateQueryEmbedding(query: string) {
    const response = await ai.models.embedContent({
        model: embeddingModel,
        contents: `task: search result | query: ${query}`,
    });

    const embedding = response.embeddings?.[0]?.values;

    if (!embedding || embedding.length === 0) {
        throw new Error("Failed to generate query embedding");
    }

    return embedding;
}

