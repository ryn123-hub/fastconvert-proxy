require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// Mengambil string koneksi dari file .env
const MONGODB_URI = "mongodb+srv://appgitub_db_user:appgitub_db_user@cluster0.aixh1t6.mongodb.net/kuwallet?retryWrites=true&w=majority";

mongoose.connect(MONGODB_URI)
.then(() => {
    console.log("Berhasil terhubung ke MongoDB Atlas");
}).catch(err => {
    console.error("Koneksi MongoDB gagal:", err);
});

// Skema Pengguna (User)
const userSchema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    whatsapp: String,
    coin: { type: Number, default: 0 },
    pin: String,
    transactionPin: String
}, { timestamps: true });
const User = mongoose.model('User', userSchema);

// Skema Voucher
const voucherSchema = new mongoose.Schema({
    code: { type: String, required: true, unique: true },
    discountAmount: { type: Number, required: true },
    active: { type: Boolean, default: true },
    maxQuota: { type: Number, default: 100 },
    usedCount: { type: Number, default: 0 },
    targetProductCode: String
}, { timestamps: true });
const Voucher = mongoose.model('Voucher', voucherSchema);

// Skema Transaksi
const transactionSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    trxId: { type: String, required: true, unique: true },
    produk: String,
    tujuan: String,
    harga: Number,
    status: { type: String, default: "selesai" },
    detail: String,
    voucherCode: String
}, { timestamps: true });
const Transaction = mongoose.model('Transaction', transactionSchema);

// --- ENDPOINTS API ---

// 1. Ambil data profil / saldo user
app.get('/api/user/:userId', async (req, res) => {
    try {
        const user = await User.findOne({ userId: req.params.userId });
        if (!user) {
            return res.status(404).json({ success: false, error: "Pengguna tidak ditemukan" });
        }
        res.json({ success: true, data: user });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 2. Cek Voucher
app.get('/api/vouchers/:code', async (req, res) => {
    try {
        const code = req.params.code.toUpperCase();
        const voucher = await Voucher.findOne({ code: code });
        if (!voucher) {
            return res.status(404).json({ success: false, error: "Voucher tidak ditemukan" });
        }
        res.json({ success: true, data: voucher });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 3. Proses Transaksi & Potong Saldo
app.post('/api/transaksi', async (req, res) => {
    try {
        const { userId, trxId, produk, tujuan, harga, pin, voucherCode } = req.body;

        const user = await User.findOne({ userId: userId });
        if (!user) {
            return res.status(404).json({ success: false, error: "Pengguna tidak ditemukan" });
        }

        const expectedPin = String(user.pin || user.transactionPin || "").trim();
        if (expectedPin && String(pin) !== expectedPin) {
            return res.status(400).json({ success: false, error: "PIN transaksi salah." });
        }

        if (user.coin < harga) {
            return res.status(400).json({ success: false, error: "Saldo tidak mencukupi." });
        }

        // Kurangi saldo
        user.coin -= harga;
        await user.save();

        // Catat transaksi
        const newTrx = new Transaction({
            userId,
            trxId,
            produk,
            tujuan,
            harga,
            status: "selesai",
            detail: "Berhasil diproses",
            voucherCode
        });
        await newTrx.save();

        if (voucherCode) {
            await Voucher.findOneAndUpdate({ code: voucherCode }, { $inc: { usedCount: 1 } });
        }

        res.json({ success: true, newBalance: user.coin, message: "Transaksi berhasil." });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server berjalan di port ${PORT}`);
});

