import api from "../services/api"
import { auth } from "../config/firebase"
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

    const handlerBookSession = async (catId) => {
        try {

            if (!auth.currentUser) {
                return alert("Please login first")
            }

            const token = await auth.currentUser.getIdToken()
            const res = await api.post('/bookings/initiate', {
                "category": catId,
                "sessionMode": "online",
                "bookingDate": "2026-12-16 ",
                "slotTime": {
                    "startTime": "10:00",
                    "endTime": "10:50"
                },
                "intakeResponses": [
                    {
                        "questionText": "How long have you been experiencing these symptoms?",
                        "answer": "Around 3 months"
                    }
                ]
            }, {
                headers: { "Authorization": `Bearer ${token}` }
            })

            console.log(res.data)

            var options = {
                "key": res.data.keyId, 
                "amount": res.data.data.payment.amountINR * 100, 
                "currency": "INR",
                "name": "TheWellBeing", 
                // "description": "Test Transaction",
                // "image": "https://example.com/your_logo",
                "order_id": res.data.razorpayOrderId, 
                "handler": async function (rzpResponse) {
                    try {
                        const verifyRes = await api.post('/payment/verify', rzpResponse, { headers: { Authorization: `Bearer ${token}` } })
                        console.log(verifyRes.data)
                        alert("Booking Confirmed!")
                    } catch (error) {
                        console.error(error)
                    }
                },
                // "callback_url": "https://eneqd3r9zrjok.x.pipedream.net/",
                "prefill": { //We recommend using the prefill parameter to auto-fill customer's contact information especially their phone number
                    "name": auth.currentUser.displayName || "", 
                    "email": auth.currentUser.email || "",
                    "contact": auth.currentUser.phoneNumber || "" 
                },
                "notes": {
                    "address": "Razorpay Corporate Office"
                },
                "theme": {
                    "color": "#3399cc"
                }
            };

            const rzp1 = new Razorpay(options);
            rzp1.open()

        } catch (error) {
            console.error(error)
        }


    }

    if (loading) {
        return (<p>Loading services...</p>)
    }
    if (error) {
        return (<p>{error}</p>)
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

                            <button className="border-2" onClick={() => handlerBookSession(cat._id)}>Book Session</button>
                        </div>)
                    })
                }
            </div>
        </>
    )
}

export default Services;