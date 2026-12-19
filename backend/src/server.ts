import "dotenv/config";
import express from "express";
import { GoogleGenAI, Type } from "@google/genai";
import aiRoutes from "./routes/ai.routes.js";
import authRoutes from "./routes/auth.routes.js";
import documentRoutes from "./routes/document.routes.js";
import { connectDB } from "./config/db.js";
import cors from "cors";


const app = express();
const PORT = 5000;

app.use(express.json());
// CORS configuration
app.use(
    cors({
        origin: "http://localhost:5173",
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);
app.use("/api/ai", aiRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);

// Check API key
const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in your .env file");
}

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey });

// Use the exact model ID that worked in your existing project.
const GEMINI_MODEL = "gemini-3.5-flash-lite";

if (!GEMINI_MODEL) {
    throw new Error("GEMINI_MODEL is missing in your .env file");
}

// Define the expected response structure
const resumeAnalysisSchema = {
    type: Type.OBJECT,
    properties: {
        atsScore: {
            type: Type.NUMBER,
            description: "Resume ATS score between 0 and 100",
        },
        summary: {
            type: Type.STRING,
            description: "Overall summary of the resume",
        },
        strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Strong points of the resume",
        },
        weaknesses: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Areas where the resume needs improvement",
        },
        suggestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Actionable suggestions to improve the resume",
        },
    },
    required: [
        "atsScore",
        "summary",
        "strengths",
        "weaknesses",
        "suggestions",
    ],
};


// Resume Analyzer API
app.post("/api/ai/analyze", async (req, res) => {
    try {
        const { resume } = req.body;

        // Validate user input
        if (
            typeof resume !== "string" ||
            !resume.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Resume content is required",
            });
        }

        // Send request to Gemini
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,

            contents: `
        Analyze the following resume professionally.

        Evaluate:
        1. ATS compatibility
        2. Technical skills
        3. Work experience
        4. Projects
        5. Resume strengths
        6. Areas requiring improvement

        Provide practical and honest suggestions.

        Resume:
        ${resume}
      `,

            config: {
                systemInstruction: `
          You are a professional resume reviewer
          and ATS optimization expert.

          Analyze resumes based only on the
          information provided.

          Do not invent skills, experience,
          qualifications, or achievements.

          Provide a realistic ATS score between
          0 and 100.

          Return your analysis using the
          required JSON structure.
        `,

                temperature: 0.2,
                maxOutputTokens: 2000,

                // Request JSON response
                responseMimeType: "application/json",

                // Define the expected JSON structure
                responseSchema: resumeAnalysisSchema,
            },
        });

        // Get AI response
        const responseText = response.text;

        if (!responseText) {
            throw new Error("Gemini returned an empty response");
        }

        // Convert JSON string into JavaScript object
        const analysis: unknown = JSON.parse(responseText);

        // Send structured response to frontend
        return res.status(200).json({
            success: true,
            analysis,
        });

    } catch (error) {
        console.error("Gemini API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to analyze resume at the moment",
        });
    }
});

async function startServer() {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
}

startServer();
