import { adminAuth } from "../config/firebaseAdmin.js";

const verifyToken = async (req, res, next) => {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Unauthorized: No token provided "
        })
    }

    const token = authHeader.split(" ")[1]

    try{
        req.user = await adminAuth.verifyIdToken(token)
        next()
    }
    catch(err){
        res.status(401).json({
            message: "Invalid or expired token"
        })
    }
}

export default verifyToken;