import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    firebaseUid: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true, default: 'Client'},
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    role: { type: String, enum: ['client', 'admin'], default: 'client' },
    whatsappOptIn: { type: Boolean, default: true }
}, {
    timestamps: true
})

export const User = mongoose.model('User', userSchema);