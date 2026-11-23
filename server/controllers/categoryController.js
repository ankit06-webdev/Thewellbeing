import { ServiceCategory } from "../models/ServiceCategory.js";

const getCategories = async (req, res) => {
    try {
        const categories = await ServiceCategory.find({ isActive: true }).sort({createdAt: 1}).lean().select('-__v')
        res.status(200).json({
            success:  true,
            count: categories.length,
            data: categories
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ 
            message: "Failed to get categories" ,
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


export default {getCategories, createCategories}