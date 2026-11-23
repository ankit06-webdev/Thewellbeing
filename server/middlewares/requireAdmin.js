import { User } from '../models/User.js'

const verifyAdmin = async (req, res, next) => {
    try {
        const id = req.user.uid
        const user = await User.findOne({ firebaseUid: id })

        if (!user || user.role !== 'admin') {
            return res.status(403).json({
                message: "Access denied!! Only Admin can access"
            })
        }
        else {
            next()
        }

    } catch (error) {
        res.status(500).json({
            message: "Server Error"
        })
    }
}

export default verifyAdmin;