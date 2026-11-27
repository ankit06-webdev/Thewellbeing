import { ServiceCategory } from "../models/ServiceCategory.js";

const getCategories = async (req, res) => {
    try {
        const categories = await ServiceCategory.find({ isActive: true }).sort({ createdAt: 1 }).lean().select('-__v')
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
        if (!title || !slug || !description || !priceINR) {
            return res.status(400).json({
                message: "Title, slug, description, and price are required"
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
        const updatedCategory = await ServiceCategory.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true })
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


export { getCategories, createCategories, updateCategory, deleteCategory }