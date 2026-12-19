
import { ChromaClient } from "chromadb";
import { randomUUID } from "crypto";
import { generateEmbedding, generateQueryEmbedding } from "./embedding.service.js";

const chroma = new ChromaClient({
    host: "localhost",
    port: 8000,
    ssl: false,
});

const COLLECTION_NAME = "company-knowledge";

export async function storeChunks(
    chunks: string[],
    source: string,
    documentId?: string
) {
    if (chunks.length === 0) {
        throw new Error("No chunks provided for storage");
    }

    const collection = await chroma.getOrCreateCollection({
        name: COLLECTION_NAME,
    });

    const embeddings = await Promise.all(
        chunks.map((chunk) => generateEmbedding(chunk))
    );

    const ids = chunks.map(() => randomUUID());

    const metadatas = chunks.map((_, index) => ({
        source,
        chunkIndex: index,
        ...(documentId ? { documentId } : {}),
    }));

    await collection.add({
        ids,
        embeddings,
        documents: chunks,
        metadatas,
    });

    return {
        message: "Chunks stored successfully",
        totalChunks: chunks.length,
    };
}


export async function searchChunks(
    query: string,
    topK: number = 3
) {
    // Get our existing collection
    const collection = await chroma.getCollection({
        name: COLLECTION_NAME,
    });

    // Convert the user's question into an embedding
    const queryEmbedding = await generateQueryEmbedding(query);

    // Search for the most similar document vectors
    const results = await collection.query({
        queryEmbeddings: [queryEmbedding],
        nResults: topK,
        include: ["documents", "metadatas", "distances"],
    });

    // Prepare readable search results
    const documents = results.documents?.[0] ?? [];
    const metadatas = results.metadatas?.[0] ?? [];
    const distances = results.distances?.[0] ?? [];

    return documents.map((document, index) => ({
        document,
        metadata: metadatas[index],
        distance: distances[index],
    }));
}

// Delete all chunks belonging to a specific document
export async function deleteDocumentChunks(documentId: string) {
    if (!documentId) {
        throw new Error("Document ID is required");
    }

    const collection = await chroma.getCollection({
        name: COLLECTION_NAME,
    });

    await collection.delete({
        where: {
            documentId: documentId,
        },
    });

    return {
        message: "Document chunks deleted successfully",
    };
}
