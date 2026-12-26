import mongoose from "mongoose";

const serviceCategorySchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    slug: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        unique: true
    },
    description: {
        type: String,
        required: true,
    },
    durationMinutes: {
        type: Number,
        required: true,
        default: 50
    },
    priceINR: {
        type: Number,
        required: true,
        min: 1,
    },

    allowedModes: {
        type: [String],
        enum: ["online", "offline"],
        default: ["online", "offline"],
    },
    customQuestionnaire: [{
        questionText: {
            type: String,
            required: true,
        },
        isRequired: {
            type: Boolean,
            default: true
        }
    }],

    isActive: {
        type: Boolean,
        default: true
    },
}, { timestamps: true })

export const ServiceCategory = mongoose.model("ServiceCategory", serviceCategorySchema)