import mongoose from "mongoose";

const postSchema = mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    slug: {
        type: String,
        unique: true,
        required: true,
        lowercase: true,
        trim: true
    },
    excerpt: {
        type: String,
        maxLength: 250,
        trim: true
    },
    content: {
        type: String,
        trim: true
    },
    coverImageUrl: {
        type: String,
    },
    categoryTag: {
        type: String,
    },
    status: {
        type: String,
        enum: ['draft', 'published'],
        default: 'draft'
    },
    publishedAt: {
        type: Date,
        default: null
    },
}, { timestamps: true })

export const Post = mongoose.model('Post',postSchema)