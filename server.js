const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// ==========================================
// 1. KONEKSI MONGODB ATLAS
// ==========================================
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
    console.error("FATAL ERROR: MONGODB_URI tidak ditemukan di Environment Variables!");
} else {
    mongoose.connect(MONGODB_URI)
        .then(() => console.log("✅ Berhasil terhubung ke MongoDB Atlas!"))
        .catch((err) => console.error("❌ Gagal terhubung ke MongoDB Atlas:", err.message));
}

// ==========================================
// 2. SCHEMA & MODEL DATABASE
// ==========================================
const userSchema = new mongoose.Schema({
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    whatsapp: { type: String, default: "" },
    coin: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    role: { type: String, default: "member" },
    pin: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const transactionSchema = new mongoose.Schema({
    userId: { type: String, required: true, index: true },
    type: { type: String, required: true },
    amount: { type: Number, required: true, default: 0 },
    totalIdr: { type: Number, default: 0 },
    detail: { type: String, default: "" },
    trxid: { type: String, default: "" },
    refOriginalTrxId: { type: String, default: "" },
    productCode: { type: String, default: "" },
    phone: { type: String, default: "" },
    status: { type: String, default: "diproses" },
    isRefunded: { type: Boolean, default: false },
    userNote: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});
const Transaction = mongoose.model('Transaction', transactionSchema);

const settingSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    maintGlobal: { type: String, default: "off" },
    maintTopup: { type: String, default: "off" },
    maintPulsaData: { type: String, default: "off" },
    maintEmoney: { type: String, default: "off" },
    maintTransfer: { type: String, default: "off" },
    maintenanceMessage: { type: String, default: "Mohon maaf saat ini sedang dalam update sistem." },
    marqueeText: { type: String, default: "" },
    banners: { type: Array, default: [] },
    updatedAt: { type: Date, default: Date.now }
}, { strict: false });
const Setting = mongoose.model('Setting', settingSchema);

// ==========================================
// 3. ENDPOINT AUTENTIKASI (REGISTER & LOGIN)
// ==========================================
app.post('/api/register', async (req, res) => {
    try {
        const { fullName, email, password, whatsapp } = req.body;
        if (!fullName || !email || !password) {
            return res.status(400).json({ success: false, message: "Nama lengkap, email, dan password wajib diisi." });
        }

        const cleanEmail = email.toLowerCase().trim();
        const existingUser = await User.findOne({ email: cleanEmail });
        if (existingUser) {
            return res.status(400).json({ success: false, message: "Email sudah terdaftar. Silakan masuk." });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({
            fullName: fullName.trim(),
            email: cleanEmail,
            password: hashedPassword,
            whatsapp: whatsapp ? whatsapp.trim() : "",
            coin: 0,
            balance: 0,
            role: "member"
        });

        await newUser.save();

        const userResponse = newUser.toObject();
        delete userResponse.password;
        userResponse.id = newUser._id.toString();

        res.status(201).json({
            success: true,
            message: "Pendaftaran berhasil!",
            user: userResponse
        });
    } catch (err) {
        console.error("Error register:", err);
        res.status(500).json({ success: false, message: "Terjadi kesalahan pada server saat mendaftar." });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, message: "Email dan password wajib diisi." });
        }

        const cleanEmail = email.toLowerCase().trim();
        const user = await User.findOne({ email: cleanEmail });
        if (!user) {
            return res.status(401).json({ success: false, message: "Email tidak ditemukan." });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Password salah." });
        }

        const userResponse = user.toObject();
        delete userResponse.password;
        userResponse.id = user._id.toString();

        res.json({
            success: true,
            message: "Login berhasil!",
            user: userResponse
        });
    } catch (err) {
        console.error("Error login:", err);
        res.status(500).json({ success: false, message: "Terjadi kesalahan pada server saat login." });
    }
});

// ==========================================
// 4. ENDPOINT USER (PROFIL & SALDO REAL-TIME)
// ==========================================
app.get('/api/users/:id', async (req, res) => {
    try {
        const param = req.params.id;
        let user = null;
        if (mongoose.Types.ObjectId.isValid(param)) {
            user = await User.findById(param).select('-password');
        }
        if (!user) {
            user = await User.findOne({ email: param.toLowerCase() }).select('-password');
        }
        if (!user) {
            return res.status(404).json({ success: false, message: "Pengguna tidak ditemukan." });
        }

        const userObj = user.toObject();
        userObj.id = user._id.toString();
        res.json({ success: true, data: userObj });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.put('/api/users/:id', async (req, res) => {
    try {
        const param = req.params.id;
        const { fullName, whatsapp, coin, balance, pin } = req.body;

        const updateData = {};
        if (fullName !== undefined) updateData.fullName = fullName.trim();
        if (whatsapp !== undefined) updateData.whatsapp = whatsapp.trim();
        if (pin !== undefined) updateData.pin = pin;
        if (coin !== undefined) {
            updateData.coin = Number(coin);
            updateData.balance = Number(coin);
        } else if (balance !== undefined) {
            updateData.balance = Number(balance);
            updateData.coin = Number(balance);
        }

        let updatedUser = null;
        if (mongoose.Types.ObjectId.isValid(param)) {
            updatedUser = await User.findByIdAndUpdate(param, { $set: updateData }, { new: true }).select('-password');
        }
        if (!updatedUser) {
            updatedUser = await User.findOneAndUpdate({ email: param.toLowerCase() }, { $set: updateData }, { new: true }).select('-password');
        }

        if (!updatedUser) {
            return res.status(404).json({ success: false, message: "Pengguna tidak ditemukan." });
        }

        const userObj = updatedUser.toObject();
        userObj.id = updatedUser._id.toString();
        res.json({ success: true, data: userObj });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ==========================================
// 5. ENDPOINT TRANSAKSI & REFUND OTOMATIS
// ==========================================
app.get('/api/transactions', async (req, res) => {
    try {
        const { userId } = req.query;
        const filter = userId ? { userId: String(userId) } : {};
        const txs = await Transaction.find(filter).sort({ createdAt: -1 });
        const formatted = txs.map(t => {
            const obj = t.toObject();
            obj.id = t._id.toString();
            return obj;
        });
        res.json({ success: true, data: formatted });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/transactions', async (req, res) => {
    try {
        const payload = req.body;
        if (!payload.userId || !payload.type) {
            return res.status(400).json({ success: false, message: "userId dan type wajib diisi." });
        }

        const newTx = new Transaction({
            ...payload,
            createdAt: payload.createdAt ? new Date(payload.createdAt) : new Date(),
            updatedAt: new Date()
        });
        await newTx.save();

        const obj = newTx.toObject();
        obj.id = newTx._id.toString();
        res.status(201).json({ success: true, data: obj });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.put('/api/transactions/:id', async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "ID transaksi tidak valid." });
        }

        const updateFields = { ...req.body, updatedAt: new Date() };
        const updatedTx = await Transaction.findByIdAndUpdate(id, { $set: updateFields }, { new: true });

        if (!updatedTx) {
            return res.status(404).json({ success: false, message: "Transaksi tidak ditemukan." });
        }

        const obj = updatedTx.toObject();
        obj.id = updatedTx._id.toString();
        res.json({ success: true, data: obj });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/transactions/:id/refund', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId, reason, amount } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, error: "ID transaksi tidak valid." });
        }

        const tx = await Transaction.findById(id);
        if (!tx) {
            return res.status(404).json({ success: false, error: "Dokumen transaksi tidak ditemukan." });
        }

        if (tx.status === "refund" || tx.status === "selesai" || tx.isRefunded === true) {
            return res.json({ success: true, alreadyRefunded: true });
        }

        const refundAmount = Number(amount || tx.totalIdr || tx.amount || 0);
        if (refundAmount <= 0) {
            return res.status(400).json({ success: false, error: "Nominal refund tidak valid." });
        }

        const targetUserId = userId || tx.userId;
        let user = null;
        if (mongoose.Types.ObjectId.isValid(targetUserId)) {
            user = await User.findById(targetUserId);
        }
        if (!user) {
            user = await User.findOne({ email: String(targetUserId).toLowerCase() });
        }
        if (!user) {
            return res.status(404).json({ success: false, error: "Pengguna tidak ditemukan." });
        }

        const currentBal = Number(user.coin !== undefined ? user.coin : (user.balance || 0));
        const newBalance = currentBal + refundAmount;
        user.coin = newBalance;
        user.balance = newBalance;
        await user.save();

        tx.status = "gagal";
        tx.type = (tx.type || "Transaksi").replace("(Diproses)", "(Gagal - Direfund)");
        tx.detail = `${reason || "Transaksi gagal"} | Dana Rp ${refundAmount.toLocaleString("id-ID")} telah direfund otomatis.`;
        tx.isRefunded = true;
        tx.updatedAt = new Date();
        await tx.save();

        await Transaction.create({
            userId: String(targetUserId),
            type: "Refund Transaksi",
            amount: refundAmount,
            totalIdr: refundAmount,
            detail: `Pengembalian Dana (Refund) untuk ${tx.type} (${tx.phone || "-"}) - ${reason || ""}`,
            trxid: "RFD-" + (tx.trxid || Date.now()),
            refOriginalTrxId: tx.trxid || "",
            status: "refund",
            createdAt: new Date()
        });

        res.json({ success: true, alreadyRefunded: false, newBalance, refundedAmount: refundAmount });
    } catch (err) {
        console.error("Error refund:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==========================================
// 6. ENDPOINT PENGATURAN GLOBAL (MAINTENANCE, MARQUEE, BANNER)
// ==========================================
app.get('/api/settings/global', async (req, res) => {
    try {
        let setting = await Setting.findOne({ key: "global" });
        if (!setting) {
            setting = await Setting.create({ key: "global" });
        }
        res.json({ success: true, data: setting });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.put('/api/settings/global', async (req, res) => {
    try {
        const setting = await Setting.findOneAndUpdate(
            { key: "global" },
            { $set: { ...req.body, updatedAt: new Date() } },
            { new: true, upsert: true }
        );
        res.json({ success: true, data: setting });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ==========================================
// 7. PROXY KE SERVER PULSA / OKECONNECT (ROOT /)
// ==========================================
app.all('/', async (req, res, next) => {
    if (!req.query || Object.keys(req.query).length === 0) {
        return next();
    }

    try {
        const queryString = new URLSearchParams(req.query).toString();
        const targetUrl = `https://h2h.okeconnect.com/trx?${queryString}`;

        const response = await fetch(targetUrl, {
            method: 'GET',
            headers: { 'Accept': 'text/plain' }
        });
        const text = await response.text();
        res.status(response.status).send(text);
    } catch (err) {
        console.error("Proxy error:", err.message);
        res.status(500).send("GAGAL PROXY: " + err.message);
    }
});

// ==========================================
// 8. JALANKAN SERVER
// ==========================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server KuWallet berjalan di port ${PORT}`);
});
