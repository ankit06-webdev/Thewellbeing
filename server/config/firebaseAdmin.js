import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth"
import { configDotenv } from 'dotenv'

configDotenv()

const app = getApps().length === 0 ? initializeApp({
    credential: cert({projectId: process.env.PROJECT_ID,  clientEmail: process.env.CLIENT_EMAIL, privateKey: process.env.PRIVATE_KEY?.replaceAll("\\n","\n")})
}) : getApps()[0]



const adminAuth = getAuth(app)

export {adminAuth};