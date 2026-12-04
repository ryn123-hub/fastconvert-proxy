require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// Koneksi ke MongoDB Atlas
const MONGODB_URI = process.env.MONGODB_URI;

mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log("Berhasil terhubung ke MongoDB Atlas"))
.catch(err => console.error("Koneksi MongoDB gagal:", err));

// Skema User untuk MongoDB
const userSchema = new mongoose.Schema({
    userId: { type: String, unique: true },
    fullName: String,
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    coin: { type: Number, default: 0 },
    pin: String,
    role: { type: String, default: "user" }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Endpoint Pendaftaran Akun Baru
app.post('/api/register', async (req, res) => {
    try {
        const { fullName, email, password, pin } = req.body;

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ success: false, error: "Email sudah terdaftar." });
        }

        const newUser = new User({
            userId: "USR-" + Date.now(),
            fullName,
            email,
            password,
            pin,
            coin: 0,
            role: "user"
        });

        await newUser.save();
        res.json({ success: true, message: "Registrasi berhasil." });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Endpoint Login Pengguna
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email, password });
        if (!user) {
            return res.status(401).json({ success: false, error: "Email atau password salah." });
        }

        res.json({
            success: true,
            data: {
                userId: user.userId,
                fullName: user.fullName,
                email: user.email,
                coin: user.coin,
                role: user.role
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Jalankan Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server berjalan di port ${PORT}`);
});

