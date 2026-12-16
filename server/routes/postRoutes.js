import { publishedPosts, getPostBySlug, getAllPostsAdmin, createPost, updatePost, deletePost } from '../controllers/postController.js'
import express from 'express'
import verifyAdmin from '../middlewares/requireAdmin.js'
import verifyToken from '../middlewares/verifyToken.js'

const router = express.Router()

router.get("/", publishedPosts)
router.get("/admin/all", verifyToken, verifyAdmin, getAllPostsAdmin)
router.post("/", verifyToken, verifyAdmin, createPost)

router.get("/:slug", getPostBySlug)             
router.put("/:id", verifyToken, verifyAdmin, updatePost)
router.delete("/:id", verifyToken, verifyAdmin, deletePost)

export default router;              