import express from 'express'
import { configDotenv } from 'dotenv'
import connectDB from './config/db.js'
const app = express()

configDotenv()
connectDB();

app.get("/",(req, res)=>{
    res.send("<h1> Hello </h1>")
})

app.listen(process.env.PORT, (req, res)=>{
    console.log(`app listening on PORT ${process.env.PORT}`)
})