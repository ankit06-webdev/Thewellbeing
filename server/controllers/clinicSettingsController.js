import { ClinicSettings } from "../models/ClinicSettings.js"

const getClinicSettings = async (req, res) => {
    try {
        const settings = await ClinicSettings.findOne().lean().select('-__v')
        if (!settings) {
            return res.status(404).json({
                success: false,
                message: "Clinic settings not configured yet"
            })
        }
        res.status(200).json({
            success: true,
            data: settings
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Server Error"
        })
    }
}
const updateClinicSettings = async (req, res) => {
    try {
        const updatedSettings = await ClinicSettings.findOneAndUpdate({}, req.body, { returnDocument: 'after', upsert: true, runValidators: true })
        
        res.status(200).json({
            success: true,
            data: updatedSettings,
            message: "Clinic settings updated successfully"
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Server Error"
        })
    }
}

export { getClinicSettings, updateClinicSettings}