
import { Router } from "express";
import { generateRagAnswer } from "../services/rag.service.js";
import Conversation from "../model/conversation.model.js";
import { authenticate } from "../middleware/auth.middleware.js";
import mongoose from "mongoose";

const router = Router();

// GET all conversations belonging to logged-in user
router.get("/conversations", authenticate, async (req, res) => {
    try {
        const userId = req.userId;

        if (!userId || !mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }
        const conversations = await Conversation.find({ userId })
            .select("title updatedAt messages")
            .sort({ updatedAt: -1 })
            .limit(20)
            .lean();

        const formattedConversations = conversations.map((conversation) => ({
            _id: conversation._id,
            title: conversation.title,
            updatedAt: conversation.updatedAt,
            messageCount: conversation.messages.length,
        }));

        return res.status(200).json({
            success: true,
            conversations: formattedConversations,
        });
    } catch (error) {
        console.error("Fetch Conversations Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch conversations",
        });
    }
});

// POST ask a question
router.post("/ask", authenticate, async (req, res) => {
    try {
        const userId = req.userId;

        if (!userId || !mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const { question, conversationId } = req.body ?? {};

        if (typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                success: false,
                message: "Question is required",
            });
        }

        if (
            conversationId !== undefined &&
            conversationId !== null &&
            (typeof conversationId !== "string" ||
                !mongoose.isValidObjectId(conversationId))
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        let conversation;

        if (conversationId) {
            // Verify conversation ownership before calling Gemini
            conversation = await Conversation.findOne({
                _id: conversationId,
                userId,
            });

            if (!conversation) {
                return res.status(404).json({
                    success: false,
                    message: "Conversation not found",
                });
            }

            const result = await generateRagAnswer(question.trim());

            conversation.messages.push({
                role: "user",
                content: question.trim(),
            });

            conversation.messages.push({
                role: "assistant",
                content: result.answer,
                sources: result.sources,
            });

            await conversation.save();

            return res.status(200).json({
                success: true,
                answer: result.answer,
                sources: result.sources,
                conversationId: conversation._id,
            });

        } else {
            // Generate answer for a new conversation
            const result = await generateRagAnswer(question.trim());

            conversation = await Conversation.create({
                userId,
                title: question.trim().slice(0, 50),
                messages: [
                    {
                        role: "user",
                        content: question.trim(),
                    },
                    {
                        role: "assistant",
                        content: result.answer,
                        sources: result.sources,
                    },
                ],
            });

            return res.status(200).json({
                success: true,
                answer: result.answer,
                sources: result.sources,
                conversationId: conversation._id,
            });
        }

    } catch (error) {
        console.error("RAG API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to answer your question at the moment",
        });
    }
});

// GET a specific conversation belonging to logged-in user
router.get("/conversations/:id", authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;

        if (!userId || !mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await Conversation.findOne({
            _id: id,
            userId,
        }).lean();

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        return res.status(200).json({
            success: true,
            conversation,
        });

    } catch (error) {
        console.error("Fetch Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch conversation",
        });
    }
});

// DELETE a specific conversation belonging to logged-in user
router.delete("/conversations/:id", authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;

        if (!userId || !mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await Conversation.findOneAndDelete({
            _id: id,
            userId,
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Conversation deleted successfully",
        });

    } catch (error) {
        console.error("Delete Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete conversation",
        });
    }
});

export default router;
