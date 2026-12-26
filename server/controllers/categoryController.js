import { ServiceCategory } from "../models/ServiceCategory.js";

const getCategories = async (req, res) => {
    try {
        const categories = await ServiceCategory.find({ isActive: true, priceINR: { $gt: 0 } }).sort({ createdAt: 1 }).lean().select('-__v')
        res.status(200).json({
            success: true,
            count: categories.length,
            data: categories
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Failed to get categories",
            success: false
        })
    }

}
const getCategoriesAdmin = async (req, res) => {
    try {
        const categories = await ServiceCategory.find({}).sort({ isActive: -1, createdAt: 1 }).select('-__v').lean()
        res.status(200).json({
            success: true,
            count: categories.length,
            data: categories
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Failed to get categories",
            success: false
        })
    }

}

const createCategories = async (req, res) => {
    const { title, slug, description, durationMinutes, priceINR, allowedModes, customQuestionnaire, isActive } = req.body

    try {
        if (!title || !slug || !description || priceINR === undefined || priceINR === null || priceINR === '') {
            return res.status(400).json({
                message: "Title, slug, description, and price are required"
            })
        }

        if (Number.isNaN(Number(priceINR)) || Number(priceINR) <= 0) {
            return res.status(400).json({
                message: "Price must be a valid amount greater than 0"
            })
        }

        const category = await ServiceCategory.create({
            title,
            slug,
            description,
            durationMinutes,
            priceINR,
            allowedModes,
            customQuestionnaire,
            isActive
        })

        res.status(201).json(category)
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: "Category slug already exists" })
        }
        console.error(error)
        res.status(500).json({ message: "Failed to create service category" })
    }
}

const updateCategory = async (req, res) => {

    try {
        const allowedFields = [
            'title',
            'slug',
            'description',
            'durationMinutes',
            'priceINR',
            'allowedModes',
            'customQuestionnaire',
            'isActive',
        ]
        const updatePayload = {}
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updatePayload[field] = req.body[field]
            }
        }

        if (Object.keys(updatePayload).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid category fields provided to update"
            })
        }

        if (
            updatePayload.priceINR !== undefined &&
            (Number.isNaN(Number(updatePayload.priceINR)) || Number(updatePayload.priceINR) <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Price must be a valid amount greater than 0"
            })
        }

        const updatedCategory = await ServiceCategory.findByIdAndUpdate(
            req.params.id,
            updatePayload,
            { returnDocument: 'after', runValidators: true }
        )
        if (!updatedCategory) {

            return res.status(404).json({
                success: false,
                message: "Category not found"
            })
        }
        res.status(200).json({
            success: true,
            data: updatedCategory,
            message: "category updated successfully "
        })
    } catch (error) {

        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: "Duplicate slug"
            })
        }
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Update fail try again !!!"
        })
    }
}

const deleteCategory = async (req, res) => {

    try {
        const deletedCategory = await ServiceCategory.findByIdAndUpdate(req.params.id, {isActive: false}, { returnDocument: 'after', runValidators: true })
        
        if (!deletedCategory) {

            return res.status(404).json({
                success: false,
                message: "Category not found"
            })
        }
        res.status(200).json({
            success: true,
            data: deletedCategory,
            message: "category deactivated successfully "
        })
    } catch (error) {

        console.error(error)
        res.status(500).json({
            success: false,
            message: "failed to delete try again !!!"
        })
    }
}


export { getCategories, getCategoriesAdmin, createCategories, updateCategory, deleteCategory }