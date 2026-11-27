import api from "../services/api"
import { useState, useEffect } from "react"

const Services = () => {
    const [categories, setCategories] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const response = await api.get('/categories')
                setCategories(response.data.data)
            } catch (error) {
                setError("Failed to load services")
            } finally {
                setLoading(false)
            }
        }
        fetchCategories()
    }, [])
    if (loading) {
        return (<p>Loading services...</p>)
    }
    if (error) {
        return (<p>error</p>)
    }
    if (categories.length === 0) {
        return (<p>No services available right now.</p>)
    }
    return (
        <>
            <div>All Services</div>
            <div>
                {
                    categories.map((cat) => {
                        return (<div key={cat._id}>
                            {cat.title}, {cat.description}, {cat.durationMinutes}, {cat.priceINR}

                            <button>Book Session</button>
                        </div>)
                    })
                }
            </div>
        </>
    )
}

export default Services;