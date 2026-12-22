import express from 'express'
import verifyToken from "../middlewares/verifyToken.js";
import verifyAdmin from "../middlewares/requireAdmin.js"
import { getCategories, getCategoriesAdmin, createCategories, updateCategory, deleteCategory } from "../controllers/categoryController.js"

const router = express.Router()

router.get("/", getCategories)
router.get("/admin/all", verifyToken, verifyAdmin, getCategoriesAdmin)
router.post("/", verifyToken, verifyAdmin, createCategories)
router.put("/:id", verifyToken, verifyAdmin, updateCategory)
router.delete("/:id", verifyToken, verifyAdmin, deleteCategory)



export default router;