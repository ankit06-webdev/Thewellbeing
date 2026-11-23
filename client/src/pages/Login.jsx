import { signInWithPopup } from "firebase/auth";
import { auth, provider } from "../config/firebase";
import api from "../services/api";

const Login = () => {

    const handlelGoogleLoginBtn = async () => {
        try {
            const result = await signInWithPopup(auth, provider);

            const token = await result.user.getIdToken()

            const response = await api.post("/auth/login", {}, {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            })

            console.log(response.data)

        } catch (error) {
            console.log(error)
        }
    }

    return (
        <>
            <button onClick={handlelGoogleLoginBtn}>Continue with Google</button>
        </>
    )
}

export default Login;