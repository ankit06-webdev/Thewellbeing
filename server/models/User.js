import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    firebaseUid: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    email: {
        type: String,
        trim: true,
        lowercase: true
    },
    fullName: {
        type: String,
        required: true,
        trim: true,
        default: 'Client'
    },
    phone: {
        type: String,
        trim: true
    },
    role: {
        type: String,
        enum: ['client', 'admin'], default: 'client'
    },
    whatsappOptIn: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
})

export const User = mongoose.model('User', userSchema);