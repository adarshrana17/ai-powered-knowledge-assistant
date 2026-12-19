import mongoose, { Schema, Document } from "mongoose";

interface ISource {
    source: string;
    chunkIndex: number;
}

interface IMessage {
    role: "user" | "assistant";
    content: string;
    sources?: ISource[];
}

export interface IConversation extends Document {
    title: string;
    messages: IMessage[];
    userId: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const sourceSchema = new Schema<ISource>(
    {
        source: {
            type: String,
            required: true,
        },
        chunkIndex: {
            type: Number,
            required: true,
        },
    },
    { _id: false }
);

const messageSchema = new Schema<IMessage>(
    {
        role: {
            type: String,
            enum: ["user", "assistant"],
            required: true,
        },
        content: {
            type: String,
            required: true,
        },
        sources: {
            type: [sourceSchema],
            default: [],
        },
    },
    { _id: true }
);

const conversationSchema = new Schema<IConversation>(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        messages: {
            type: [messageSchema],
            default: [],
        },
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

const Conversation = mongoose.model<IConversation>(
    "Conversation",
    conversationSchema
);

export default Conversation;