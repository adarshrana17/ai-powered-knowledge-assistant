
import { GoogleGenAI } from "@google/genai";
import { searchChunks } from "./vectorStore.service.js";


const apiKey = process.env.GEMINI_API_KEY;
const model = "gemini-3.5-flash-lite";

if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
}

if (!model) {
    throw new Error("GEMINI_MODEL is missing");
}

const ai = new GoogleGenAI({ apiKey });

export interface RagSource {
    source: string;
    chunkIndex: number;
}

export async function generateRagAnswer(question: string): Promise<{
    answer: string;
    sources: RagSource[];
}> {
    // Step 1: Retrieve relevant chunks from ChromaDB
    const retrievedChunks = await searchChunks(question, 3);

    if (retrievedChunks.length === 0) {
        return {
            answer: "I couldn't find relevant information in the company documents.",
            sources: [],
        };
    }

    // Step 2: Prepare retrieved chunks as context
    const context = retrievedChunks
        .map((item, index) => `Source ${index + 1}: ${item.document}`)
        .join("\n\n");

    // Step 3: Send question and context to Gemini
    const response = await ai.models.generateContent({
        model,
        contents: `Company documents:
${context}

User question:
${question}`,
        config: {
            systemInstruction: `
        You are an AI-powered knowledge assistant.

        Answer the user's question using only the
        information provided in the company documents.

        If the documents do not contain enough information,
        clearly say that you don't have enough information.

        Do not invent facts or make assumptions.
      `,
            temperature: 0.2,
        },
    });

    // Step 4: Return the generated answer
    const answer = response.text;

    if (!answer) {
        throw new Error("Gemini did not generate an answer");
    }

    const sources: RagSource[] = retrievedChunks
        .map((item) => {
            const meta = item.metadata;
            if (
                meta &&
                typeof meta.source === "string" &&
                typeof meta.chunkIndex === "number"
            ) {
                return {
                    source: meta.source,
                    chunkIndex: meta.chunkIndex,
                };
            }
            return null;
        })
        .filter((item): item is RagSource => item !== null);

    return {
        answer,
        sources,
    };
}
