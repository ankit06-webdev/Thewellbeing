import { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../config/firebase'
import api from '../services/api'


const AuthContext = createContext()

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null)
    const [dbUser, setDbUser] = useState(null)
    const [authLoading, setAuthLoading] = useState(true)

    useEffect(() => {

        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                setUser(firebaseUser)
                try {
                    const res = await api.post('/auth/login')
                    setDbUser(res.data.user)
                } catch (error) {
                    console.error(error)
                    setDbUser(null)
                } finally {
                    setAuthLoading(false)
                }
            }
            else {
                setUser(null)
                setDbUser(null)
                setAuthLoading(false)
            }
        })

        return () => {
            unsubscribe()
        }
    }, [])

    const logout = async () => {
        try {
            await signOut(auth)
            setUser(null)
            setDbUser(null)

        } catch (error) {
            console.error(error)
        }
    }


    return (
        <AuthContext.Provider value={{ user, dbUser, authLoading, logout }}>
            {children}
        </AuthContext.Provider >
    )
}

export const useAuth = () => useContext(AuthContext);