import { Post } from "../models/Post.js";

const publishedPosts = async (req, res) => {
    try {
        const { categoryTag } = req.query
        const filter = { status: 'published' }
        if (categoryTag) {
            filter.categoryTag = categoryTag
        }

        const posts = await Post.find(filter).select('-content').sort('-publishedAt')

        res.status(200).json({
            success: true,
            data: posts
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Error in Fetching Posts"
        })
    }
}

const getPostBySlug = async (req, res) => {
    try {
        const { slug } = req.params
        const filter = { status: 'published', slug: slug }
        const post = await Post.findOne(filter)

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post Not Found"
            })
        }

        res.status(200).json({
            success: true,
            data: post
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Error in Fetching Posts"
        })
    }
}

const getAllPostsAdmin = async (req, res) => {
    try {
        const { status } = req.query
        const filter = {}
        if (status) {
            filter.status = status
        }

        const posts = await Post.find(filter).sort('-createdAt')

        res.status(200).json({
            success: true,
            data: posts
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Error in Fetching Posts"
        })
    }
}

const createPost = async (req, res) => {
    try {
        const { title, slug, excerpt, content, coverImageUrl, categoryTag, status } = req.body

        if (!title || !slug) {
            return res.status(400).json({
                message: "Title and slug are required"
            })
        }

        const newPost = await Post.create({
            title,
            slug,
            excerpt,
            content,
            coverImageUrl,
            categoryTag,
            status,
            publishedAt: status === 'published' ? new Date() : null
        })

        res.status(201).json({
            success: true,
            data: newPost,
            message: 'new post created successfully'
        })

    } catch (error) {
        console.error(error)
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Slug already exists"
            })
        }
        res.status(500).json({
            message: 'post not created'
        })
    }
}

const updatePost = async (req, res) => {
    try {
        const { title, slug, excerpt, content, coverImageUrl, categoryTag, status } = req.body

        const { id } = req.params

        const existingPost = await Post.findById(id)
        if (!existingPost) {
            return res.status(404).json({
                message: "Post not found"
            })
        }
        const updatedPost = await Post.findByIdAndUpdate(id, {
            title,
            slug,
            excerpt,
            content,
            coverImageUrl,
            categoryTag,
            status,
            publishedAt: status === 'published' && !existingPost.publishedAt ? new Date() : existingPost.publishedAt
        }, { returnDocument: 'after', runValidators: true })

        if (!updatedPost) {
            return res.status(404).json({
                success: false,
                message: "Invalid id"
            })
        }

        res.status(200).json({
            success: true,
            data: updatedPost,
            message: 'post updated successfully'
        })

    } catch (error) {
        console.error(error)
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Slug already exists"
            })
        }
        res.status(500).json({
            message: "Error updating post"
        })
    }
}


const deletePost = async (req, res) => {
    try {
        const { id } = req.params

        if (!id) {
            return res.status(404).json({
                message: "Post not found"
            })
        }

        const deletedPost = await Post.findByIdAndDelete(id)

        if (!deletedPost) {
            return res.status(404).json({
                message: "Post not found"
            })
        }

        res.status(200).json({
            success: true,
            data: deletedPost,
            message: "Post Deleted successfully"
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Error Deleting post"
        })
    }

}
export { publishedPosts, getPostBySlug, getAllPostsAdmin, createPost, updatePost,  deletePost}  