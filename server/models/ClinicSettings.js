import mongoose from "mongoose";

const clinicSettingsSchema = new mongoose.Schema({
    clinicName: {
        type: String,
        required: true,
        trim: true
    },
    clinicAddress: {
        fullAddress: {
            type: String,
            required: true,
            trim: true
        },
        city: {
            type: String,
            required: true,
            trim: true
        },
        landmark: {
            type: String,
            trim: true
        },
        googleMapsUrl: {
            type: String,
            trim: true
        },
    },
    weeklySchedule: [{
        dayOfWeek: {
            type: Number,
            required: true,
            min: 0,
            max: 6
        },
        isWorkingDay:{
            type: Boolean,
            default: true
        },
        slots: [{
            startTime: {
                type: String,
                required: true
            },
            endTime: {
                type: String,
                required: true
            },
        }]
    }],
    blockedDates: [{
        date: {
            type: Date,
            required: true
        },
        reason: {
            type: String,
            trim: true
        }
    }]
},{ timestamps: true })

export const ClinicSettings = mongoose.model("ClinicSettings", clinicSettingsSchema)