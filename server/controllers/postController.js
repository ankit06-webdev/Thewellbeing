import { Post } from "../models/Post.js";

const ALLOWED_POST_STATUSES = ['draft', 'published'];

const isValidHttpUrl = (value) =>
    typeof value === 'string' && /^https?:\/\//i.test(value.trim());

const publishedPosts = async (req, res) => {
    try {
        const { categoryTag } = req.query
        const filter = { status: 'published' }
        if (categoryTag !== undefined) {
            if (typeof categoryTag !== 'string') {
                return res.status(400).json({
                    success: false,
                    message: "Invalid categoryTag filter"
                })
            }
            const cleanTag = categoryTag.trim()
            if (cleanTag) {
                filter.categoryTag = cleanTag
            }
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
        if (status !== undefined) {
            if (typeof status !== 'string' || !ALLOWED_POST_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status filter"
                })
            }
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

        const cleanCoverUrl = typeof coverImageUrl === 'string' ? coverImageUrl.trim() : ''
        if (cleanCoverUrl && !isValidHttpUrl(cleanCoverUrl)) {
            return res.status(400).json({
                success: false,
                message: "Cover image URL must start with http:// or https://"
            })
        }

        const finalStatus = status === undefined ? 'draft' : status
        if (typeof finalStatus !== 'string' || !ALLOWED_POST_STATUSES.includes(finalStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post status"
            })
        }

        const newPost = await Post.create({
            title,
            slug,
            excerpt,
            content,
            coverImageUrl: cleanCoverUrl,
            categoryTag,
            status: finalStatus,
            publishedAt: finalStatus === 'published' ? new Date() : null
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

        const updatePayload = {}
        if (title !== undefined) updatePayload.title = title
        if (slug !== undefined) updatePayload.slug = slug
        if (excerpt !== undefined) updatePayload.excerpt = excerpt
        if (content !== undefined) updatePayload.content = content
        if (categoryTag !== undefined) updatePayload.categoryTag = categoryTag

        if (coverImageUrl !== undefined) {
            const cleanCoverUrl = typeof coverImageUrl === 'string' ? coverImageUrl.trim() : ''
            if (cleanCoverUrl && !isValidHttpUrl(cleanCoverUrl)) {
                return res.status(400).json({
                    success: false,
                    message: "Cover image URL must start with http:// or https://"
                })
            }
            updatePayload.coverImageUrl = cleanCoverUrl
        }

        if (status !== undefined) {
            if (typeof status !== 'string' || !ALLOWED_POST_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid post status"
                })
            }
            updatePayload.status = status
            if (status === 'published' && !existingPost.publishedAt) {
                updatePayload.publishedAt = new Date()
            }
        }

        if (Object.keys(updatePayload).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided to update"
            })
        }

        const updatedPost = await Post.findByIdAndUpdate(
            id,
            updatePayload,
            { returnDocument: 'after', runValidators: true }
        )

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