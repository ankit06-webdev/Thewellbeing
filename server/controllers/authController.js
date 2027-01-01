import { User } from "../models/User.js";

const loginUser = async (req, res) => {
    const { uid, email, name, phone_number } = req.user

    try {
        let user = await User.findOne({ firebaseUid: uid })

        if (!user) {
            const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
            const userEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
            const role = adminEmail && userEmail === adminEmail ? "admin" : "client"
            user = await User.create({
                firebaseUid: uid,
                email: email,
                fullName: name,
                phone: phone_number,
                role: role
            });
        }
        res.status(200).json(user)
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Failed to login user" })
    }
}

export default loginUser